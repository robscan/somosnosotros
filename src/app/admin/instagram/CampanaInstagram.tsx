"use client";

import { useState, useTransition } from "react";
import Boton from "@/components/ui/Boton";
import { Chip } from "@/components/ui/Chip";
import Girando from "@/components/ui/Girando";
import Grupo from "@/components/ui/Grupo";
import Hoja from "@/components/ui/Hoja";
import hoja from "@/components/ui/Hoja.module.css";
import Renglon from "@/components/ui/Renglon";
import renglonCss from "@/components/ui/Renglon.module.css";
import { horaDeReloj } from "@/lib/fechas";
import { moverEnCampana, quitarDeCampana, type HechoCampana } from "./accionesCampana";
import { HORAS_CAMPANA, type CampanaSemana, type RenglonCampana } from "./campanaSemana";
import semanaCss from "./SemanaInstagram.module.css";
import styles from "./CampanaInstagram.module.css";

const NO_SE_PUDO: HechoCampana = { ok: false, mensaje: "No se pudo. Intenta de nuevo en un momento." };
const unir = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/**
 * OL-527 (bitácora 561): el bloque «Campaña «Tu año»» de la pestaña «Semana», debajo de los siete días: el resumen de toda la campaña y un
 * renglón por lugar de la semana elegida (como los días: su portada, «Vie 11 · 12:00 pm · Tu año» y cómo va). Tocar uno abre su hoja con
 * «Quitar» y «Mover» (otro día y otra hora). Sin lugares esa semana, solo el resumen.
 */
export default function CampanaInstagram({ campana, onCambio }: { campana: CampanaSemana; onCambio: () => void }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const elegido = campana.renglones.find((r) => r.id === abierto) ?? null;
  return (
    <>
      <Grupo titulo="Campaña «Tu año»" detalle={campana.renglones.length ? `${campana.renglones.length} esta semana` : "nada esta semana"} aparte>
        <li className={semanaCss.pasado}>{campana.resumen}</li>
        {campana.renglones.map((r) => (
          <Renglon
            key={r.id}
            href={r.href}
            foto={r.imagen}
            cartel
            titulo={r.nombre}
            onClick={(e) => {
              e.preventDefault();
              setAbierto(r.id);
            }}
          >
            <span className={renglonCss.envuelve}>{r.cuando}</span>
            <span className={unir(renglonCss.envuelve, r.estado === "publicado" && semanaCss.hecho, r.estado === "fallido" && semanaCss.falta)}>{r.publicando ? <Girando texto={r.linea} /> : r.linea}</span>
          </Renglon>
        ))}
      </Grupo>
      {elegido && <HojaCampana r={elegido} dias={campana.dias} onCerrar={() => setAbierto(null)} onCambio={onCambio} />}
    </>
  );
}

function HojaCampana({ r, dias, onCerrar, onCambio }: { r: RenglonCampana; dias: CampanaSemana["dias"]; onCerrar: () => void; onCambio: () => void }) {
  const [fecha, setFecha] = useState(dias.some((d) => d.fecha === r.fecha) ? r.fecha : (dias[0]?.fecha ?? ""));
  const [hora, setHora] = useState<string>((HORAS_CAMPANA as readonly string[]).includes(r.hora) ? r.hora : HORAS_CAMPANA[0]);
  const [error, setError] = useState<string | null>(null);
  const [enviando, enviar] = useTransition();
  const [que, setQue] = useState<"quitar" | "mover" | null>(null);
  const cerrada = r.estado === "publicado" || r.publicando;
  const mismo = fecha === r.fecha && hora === r.hora;
  const hacer = (accion: "quitar" | "mover") =>
    enviar(async () => {
      setError(null);
      setQue(accion);
      const h = await (accion === "quitar" ? quitarDeCampana(r.id) : moverEnCampana(r.id, fecha, hora)).catch(() => NO_SE_PUDO);
      if (!h.ok) {
        setQue(null);
        return setError(h.mensaje);
      }
      onCambio();
      onCerrar();
    });
  return (
    <Hoja
      etiqueta={r.nombre}
      titulo={r.nombre}
      onCerrar={() => !enviando && onCerrar()}
      pie={
        cerrada ? undefined : (
          <>
            {r.estado === "programado" && (
              <Boton type="button" variante="secundario" onClick={() => hacer("quitar")} disabled={enviando} aria-busy={(enviando && que === "quitar") || undefined}>
                {enviando && que === "quitar" ? "Quitando…" : "Quitar"}
              </Boton>
            )}
            <Boton type="button" onClick={() => hacer("mover")} disabled={enviando || !fecha || (mismo && r.estado === "programado")} aria-busy={(enviando && que === "mover") || undefined}>
              {enviando && que === "mover" ? "Guardando…" : r.estado === "programado" ? "Mover" : "Volver a programar"}
            </Boton>
          </>
        )
      }
    >
      <p className={hoja.nota}>
        {r.cuando} · {r.linea}
      </p>
      {cerrada ? (
        <p className={hoja.nota}>{r.publicando ? "Se está publicando: ya no se cambia." : "Ya salió en Instagram: ya no se cambia."}</p>
      ) : !dias.length ? (
        <p className={hoja.nota}>La campaña ya terminó: no quedan días para moverlo.</p>
      ) : (
        <>
          <p className={styles.etiqueta}>Día</p>
          <div className={styles.opciones}>
            {dias.map((d) => (
              <Chip key={d.fecha} activo={fecha === d.fecha} onClick={() => setFecha(d.fecha)}>
                {d.texto}
              </Chip>
            ))}
          </div>
          <p className={styles.etiqueta}>Hora</p>
          <div className={styles.opciones}>
            {HORAS_CAMPANA.map((h) => (
              <Chip key={h} activo={hora === h} onClick={() => setHora(h)}>
                {horaDeReloj(h)}
              </Chip>
            ))}
          </div>
          <p className={hoja.nota}>Sale sola a esa hora con su felicitación y su historia. Antes de salir se revisa otra vez que siga cumpliendo la campaña.</p>
        </>
      )}
      {error && (
        <p className="aviso-error" role="alert">
          {error}
        </p>
      )}
    </Hoja>
  );
}
