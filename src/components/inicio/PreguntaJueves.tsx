"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { elegirAvisos, elegirMisAvisos } from "@/app/avisos/acciones";
import { guardarSuscripcionPush } from "@/app/perfil/acciones";
import { marcarAvisosContestados } from "@/lib/avisosPreguntados";
import { medirCliente } from "@/lib/medir";
import { dondeSeActivan, enEste } from "@/lib/plataforma";
import { abrirPregunta, contestarPregunta, preguntaALaVista, reponerPregunta, suscribirsePregunta } from "@/lib/preguntaJueves";
import { disponibilidadPush, suscribirPush } from "@/lib/pushCliente";
import { usePlataforma } from "@/lib/useAvisosTelefono";
import HojaInstalar from "../HojaInstalar";
import Boton from "../ui/Boton";
import BotonIcono from "../ui/BotonIcono";
import { IconoCerrar } from "../ui/Iconos";
import { useCanalDePantalla } from "../useCanalDeListas";
import type { AvisosLista } from "../useSeguirEnLista";
import styles from "./PreguntaJueves.module.css";

type Props = {
  /** El viernes del fin de semana que se está viendo. */
  semana: string;
  /** La ciudad de esos planes (su slug): de ahí serán los de cada jueves. */
  ciudad: string;
  /** Ya tiene un teléfono que recibe avisos: con «Sí» basta. */
  yaRecibe: boolean;
  avisos: AvisosLista;
};

const DE = "pregunta-jueves";

/** Da de alta este teléfono. Va directo del toque: el iPhone solo enseña su permiso así. */
async function darDeAlta(llavePush: string): Promise<"listo" | "bloqueado" | "fallo"> {
  try {
    const alta = await suscribirPush(llavePush);
    if (!alta.ok) return alta.motivo === "bloqueado" ? "bloqueado" : "fallo";
    if (!(await guardarSuscripcionPush(alta.sub))) return "fallo";
    medirCliente("aviso_activado", { canal: "telefono" });
    return "listo";
  } catch {
    return "fallo";
  }
}

/**
 * Al pie de «Tu fin de semana», una sola vez, a quien tiene cuenta y nunca eligió «Mi fin de semana» (OL-548): «¿Te los mando los jueves a las 7 pm?».
 *
 * «Sí» enciende la palanca con la ciudad que se está viendo. Solo dice «Te llegan…» si hay a dónde mandarlos: a quien no tiene un teléfono dado de alta
 * le pide el permiso en ese mismo toque; en un iPhone sin instalar, enseña los pasos y dice lo que falta. Donde no pueden llegar (otro navegador, el
 * permiso ya negado) la pregunta no sale. La ✕ es «No, gracias». Las dos se cambian en Ajustes.
 */
export default function PreguntaJueves({ semana, ciudad, yaRecibe, avisos: { cuenta, llavePush } }: Props) {
  const visible = useSyncExternalStore(suscribirsePregunta, preguntaALaVista, () => false);
  const plataforma = usePlataforma();
  const canal = useCanalDePantalla();
  const [trabajando, setTrabajando] = useState(false);
  const [pasos, setPasos] = useState(false);

  useEffect(() => {
    const aqui = yaRecibe ? null : disponibilidadPush(llavePush);
    abrirPregunta(cuenta, semana, yaRecibe || aqui === "apagado" || aqui === "instalar-primero");
  }, [cuenta, semana, yaRecibe, llavePush]);

  if (!visible) return null;

  const noSePudo = (texto: string, reintentar: () => void) => canal?.avisar({ de: DE, texto, boton: reintentar, etiqueta: "Reintentar", fallo: true });

  /** Guarda con el botón ocupado; sin red es un fallo más. */
  async function guardar(accion: () => Promise<boolean>): Promise<boolean> {
    setTrabajando(true);
    const ok = await accion().catch(() => false);
    setTrabajando(false);
    return ok;
  }
  const encender = () => elegirMisAvisos({ mi_fin_de_semana: true, ciudad });

  /** Quedó guardado: la pregunta se va y el aviso dice qué sigue. */
  function listo(texto: string, boton?: () => void) {
    contestarPregunta(cuenta);
    canal?.avisar({ de: DE, texto, boton });
  }

  async function si() {
    if (!yaRecibe && disponibilidadPush(llavePush) === "instalar-primero") return setPasos(true);
    setTrabajando(true);
    const alta = yaRecibe ? null : await darDeAlta(llavePush);
    if (alta === "fallo") {
      setTrabajando(false);
      return noSePudo(`No pudimos darte de alta ${enEste(plataforma)}`, si);
    }
    if (alta === "listo") marcarAvisosContestados(cuenta);
    if (!(await guardar(encender))) return noSePudo("No se pudo guardar", si);
    if (alta === "bloqueado") return listo(`Quedaron bloqueados. Se activan ${dondeSeActivan(plataforma)}`);
    listo("Te llegan los jueves a las 7 pm", () => deshacer(alta === "listo"));
  }

  /** Como antes de tocar «Sí»: si ese toque dio de alta el teléfono, tampoco se queda recibiendo los demás avisos. */
  async function deshacer(conTelefono: boolean) {
    reponerPregunta(cuenta, semana);
    const quedo = await guardar(async () => (await elegirMisAvisos({ mi_fin_de_semana: false })) && (!conTelefono || (await elegirAvisos({ push: false }))));
    if (!quedo) noSePudo("No se pudo guardar", () => deshacer(conTelefono));
  }

  /** Cerró los pasos para instalarla: quiere avisos (como en `ConsentimientoAvisos`). En la app instalada, el permiso se pide al pie de Novedades (`TelefonoAun`). */
  async function cerrarPasos() {
    setPasos(false);
    if (!(await guardar(async () => (await elegirAvisos({ push: true })) && (await encender())))) return noSePudo("No se pudo guardar", cerrarPasos);
    marcarAvisosContestados(cuenta);
    listo("Falta un paso: instálala y, al abrirla, toca Activar en Novedades");
  }

  function no() {
    contestarPregunta(cuenta);
    // Para que no salga en sus otros aparatos. Si no se pudo guardar, en este ya no sale: no hay nada que decirle.
    elegirMisAvisos({ mi_fin_de_semana: false }).catch(() => {});
  }

  return (
    <div className={styles.pregunta}>
      <p>¿Te los mando los jueves a las 7&nbsp;pm?</p>
      <Boton variante="texto" alto="control" ancho="contenido" onClick={si} disabled={trabajando} aria-busy={trabajando || undefined}>
        Sí
      </Boton>
      <BotonIcono tamano="control" aria-label="No, gracias" onClick={no} disabled={trabajando}>
        <IconoCerrar width={18} height={18} />
      </BotonIcono>
      {pasos && <HojaInstalar onCerrar={cerrarPasos} />}
    </div>
  );
}
