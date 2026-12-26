"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { HojaCiudades } from "@/components/Ciudad";
import HojaInstalar from "@/components/HojaInstalar";
import { IconoCalendario, IconoCampana, IconoChevronDerecha, IconoComputadora, IconoOk, IconoPin, IconoTelefono } from "@/components/ui/Iconos";
import Palanca from "@/components/ui/Palanca";
import { useUbicacionFresca } from "@/components/useUbicacionFresca";
import { elegirAvisos, elegirMisAvisos } from "@/app/avisos/acciones";
import { ciudadesDeHoja, ciudadPorNombre, ciudadPorSlug, leerEleccionCiudad, type CiudadConDatos } from "@/lib/ciudad";
import type { MisAvisos, Palancas } from "@/lib/misAvisos";
import { dondeSeActivan, dondeSeRegistra, enEste, type EstadoPush, type Plataforma } from "@/lib/plataforma";
import { medirCliente } from "@/lib/medir";
import { desuscribirPush, detalleNoSoportado, suscribirPush } from "@/lib/pushCliente";
import { useEstadoPush, usePlataforma } from "@/lib/useAvisosTelefono";
import renglon from "@/components/ui/Renglon.module.css";
import ajustes from "@/app/ajustes/ajustes.module.css";
import { borrarSuscripcionPush, guardarSuscripcionPush } from "./acciones";

type Props = {
  /** Lo que la persona quiere recibir; null si no se pudo leer (entonces solo sale «En el teléfono»). */
  elegido: MisAvisos | null;
  ciudades: CiudadConDatos[];
  llavePush: string;
};

/**
 * El subtítulo dice el estado de ESTE teléfono (decisión 5 de docs/rediseno/17), no la marca de la cuenta.
 * "no-soportado" lleva el detalle técnico (OL-131, punto 3 del encargo): sin la llave pública (nuestro) y sin
 * las APIs del navegador (suyo) piden arreglos distintos, y antes se veían igual.
 */
function subtitulo(estado: EstadoPush | null, p: Plataforma | null, llavePush: string): string {
  const aqui = enEste(p);
  switch (estado) {
    case "encendido":
      return `Activados ${aqui}`;
    case "apagado":
      return `Apagados ${aqui}`;
    case "instalar-primero":
      return "Instala la app para recibirlos";
    case "bloqueado":
      return `Bloqueados: se activan ${dondeSeActivan(p)}`;
    case "otra-app":
      return `Este navegador no los recibe: ábrela en ${p?.ios ? "Safari" : "tu navegador"}`;
    case "no-soportado": {
      const detalle = detalleNoSoportado(llavePush);
      return detalle ? `Este navegador no los recibe (${detalle})` : "Este navegador no los recibe";
    }
    default:
      return " ";
  }
}

/** Las palancas, en su orden, con lo que dice cada una (prototipo firmado, bitácora 579, captura 28). «Sugerencia de hoy» llega con su pieza. */
const PALANCAS: { clave: keyof Palancas; Icono: typeof IconoOk; nombre: string; detalle: string }[] = [
  { clave: "mis_planes", Icono: IconoOk, nombre: "Mis planes", detalle: "El día del evento y si algo cambia" },
  { clave: "lo_que_sigo", Icono: IconoCampana, nombre: "Lo que sigo", detalle: "Lo nuevo de tus lugares y artistas" },
  { clave: "mi_fin_de_semana", Icono: IconoCalendario, nombre: "Mi fin de semana", detalle: "Los jueves a las 7 pm, 3 planes" },
];

const sinSuscripcion = () => () => {};

/**
 * Avisos en Ajustes: si llegan a este teléfono y cuáles quiere la persona, cada fila con su interruptor, que guarda al tocar (decisión 7 de
 * docs/rediseno/13; OL-547, prototipo firmado de la bitácora 579, capturas 28 y 29).
 *
 * - **En el teléfono** dice su verdad: encendido solo si este teléfono está dado de alta; en Safari del iPhone abre la hoja de instalar; bloqueado o sin
 *   avisos, el interruptor no se toca y el subtítulo dice por qué (docs/rediseno/17, decisiones 5 y 8).
 * - **Mis planes, Lo que sigo, Mi fin de semana** son de la cuenta y la cola las respeta. Con el teléfono apagado se ven como están, en gris y sin
 *   tocarse: lo elegido se conserva.
 * - **Ciudad** es la de los avisos. Sin elegirla, es la que este teléfono recuerda en la app; se guarda en la cuenta al encender «Mi fin de semana» o al
 *   elegirla aquí. Cambiarla no cambia la que se está viendo en Inicio.
 * - **La nota** de abajo dice cuándo llegan (OL-549): el horario y los topes viven en la base (`avisos_hora_permitida`, `avisos_topes`); si cambian, cambia.
 *
 * El boletín por correo ya no sale aquí (firmado): no existe todavía; lo que cada quien había elegido sigue en `perfiles.avisos_correo`.
 */
export default function AvisosPerfil({ elegido, ciudades, llavePush }: Props) {
  const router = useRouter();
  const plataforma = usePlataforma();
  const punto = useUbicacionFresca();
  const [estado, setEstado] = useEstadoPush(llavePush);
  const [mios, setMios] = useState(elegido);
  const [trabajando, setTrabajando] = useState(false);
  const [instalar, setInstalar] = useState(false);
  const [eligiendo, setEligiendo] = useState(false);
  const [nota, setNota] = useState<string | null>(null);
  const tocable = estado === "encendido" || estado === "apagado" || estado === "instalar-primero";
  const enTelefono = useSyncExternalStore(sinSuscripcion, leerEleccionCiudad, () => null);
  const ciudad = mios?.ciudad ? ciudadPorNombre(mios.ciudad, ciudades) : ciudadPorSlug(enTelefono, ciudades);

  async function guardar(cambio: Partial<MisAvisos>, ciudadSlug?: string) {
    if (!mios) return;
    const antes = mios;
    setTrabajando(true);
    setNota(null);
    setMios({ ...mios, ...cambio });
    let ok = false;
    try {
      const palancas: Partial<MisAvisos> = { ...cambio };
      delete palancas.ciudad;
      ok = await elegirMisAvisos({ ...palancas, ...(ciudadSlug ? { ciudad: ciudadSlug } : {}) } as Parameters<typeof elegirMisAvisos>[0]);
    } catch {
      ok = false;
    }
    setTrabajando(false);
    if (ok) return router.refresh();
    setMios(antes);
    setNota("No se pudo guardar. Intenta de nuevo.");
  }
  function cambiarPalanca(clave: keyof Palancas) {
    if (!mios) return;
    const encender = !mios[clave];
    // La semana es de una ciudad: al encenderla queda guardada la que se ve en el renglón.
    if (clave === "mi_fin_de_semana" && encender && !mios.ciudad) return void guardar({ mi_fin_de_semana: true, ciudad: ciudad.nombre }, ciudad.slug);
    void guardar({ [clave]: encender });
  }
  async function cambiarTelefono() {
    if (!tocable) return;
    setNota(null);
    if (estado === "instalar-primero") return setInstalar(true);
    setTrabajando(true);
    try {
      if (estado === "encendido") {
        const id = await desuscribirPush();
        if (id) await borrarSuscripcionPush(id);
        setEstado("apagado");
        router.refresh();
        return;
      }
      const alta = await suscribirPush(llavePush);
      if (!alta.ok) {
        const detalle = alta.detalle ? ` (${alta.detalle})` : "";
        if (alta.motivo === "bloqueado") setEstado("bloqueado");
        else if (alta.motivo === "silenciado") setNota(`Tu navegador no mostró el permiso. Se activa ${dondeSeActivan(plataforma)}.`);
        else if (alta.motivo === "rechazado") setNota(`Tu sistema no dejó registrar el aviso. ${dondeSeRegistra(plataforma)}.${detalle}`);
        else setNota(`No pudimos darte de alta ${enEste(plataforma)}. Intenta de nuevo.${detalle}`);
        return;
      }
      if (await guardarSuscripcionPush(alta.sub)) {
        medirCliente("aviso_activado", { canal: "telefono" });
        setEstado("encendido");
        router.refresh();
      } else setNota("No se pudo guardar. Intenta de nuevo.");
    } catch {
      setNota("No se pudo guardar. Intenta de nuevo.");
    } finally {
      setTrabajando(false);
    }
  }
  async function cerrarInstalar() {
    // Quiere avisos en el teléfono: queda dicho; al abrir la app instalada se ofrece Activar.
    setInstalar(false);
    await elegirAvisos({ push: true });
    setNota("Falta un paso: instálala y, al abrirla, toca Activar.");
  }

  return (
    <>
      <ul className={renglon.tarjeta}>
        <li className={renglon.ajuste}>
          {plataforma?.computadora ? <IconoComputadora width={20} height={20} /> : <IconoTelefono width={20} height={20} />}
          <b>{plataforma?.computadora ? "En esta computadora" : "En el teléfono"}</b>
          <small>{subtitulo(estado, plataforma, llavePush)}</small>
          <Palanca
            encendida={estado === "encendido"}
            aria-label={plataforma?.computadora ? "Avisos en esta computadora" : "Avisos en el teléfono"}
            onClick={cambiarTelefono}
            disabled={trabajando || !tocable}
          />
        </li>
        {mios &&
          PALANCAS.map(({ clave, Icono, nombre, detalle }) => (
            <li key={clave} className={renglon.ajuste}>
              <Icono width={20} height={20} />
              <b>{nombre}</b>
              <small>{detalle}</small>
              <Palanca encendida={mios[clave]} aria-label={nombre} onClick={() => cambiarPalanca(clave)} disabled={trabajando || (estado !== null && estado !== "encendido")} />
            </li>
          ))}
        {mios && (
          <li>
            <button type="button" className={renglon.ajuste} onClick={() => setEligiendo(true)} aria-haspopup="dialog">
              <IconoPin width={20} height={20} />
              <b>Ciudad</b>
              <small>De tus avisos</small>
              <span>
                {ciudad.nombre}
                <IconoChevronDerecha />
              </span>
            </button>
          </li>
        )}
      </ul>
      {nota ? (
        <p className={ajustes.pie} role="status">
          {nota}
        </p>
      ) : (
        mios && (
          <p className={ajustes.pie}>
            {estado === "apagado"
              ? `Apagados ${enEste(plataforma)}: no llega ninguno. Lo que elegiste se conserva para cuando los enciendas.`
              : "Nunca de 9 pm a 9 am. Máximo uno al día, sin contar los de tus planes."}
          </p>
        )
      )}
      {instalar && <HojaInstalar onCerrar={cerrarInstalar} />}
      {eligiendo && (
        <HojaCiudades
          ciudad={ciudad}
          ciudades={ciudadesDeHoja(ciudad, ciudades, "eventos")}
          seccion="eventos"
          punto={punto}
          onCerrar={() => setEligiendo(false)}
          onElegir={(c) => {
            setEligiendo(false);
            if (c.nombre !== mios?.ciudad) void guardar({ ciudad: c.nombre }, c.slug);
          }}
        />
      )}
    </>
  );
}
