"use client";

import { useEffect, useRef, useState } from "react";
import { IconoCerrar, IconoMas } from "@/components/ui/Iconos";
import { artistaIgual, etiquetaArtista, type ArtistaResumen, type QuienItem } from "@/lib/artistas";
import { SIN_FOTO } from "@/lib/imagen";
import { normalizarNombre } from "@/lib/lugares";
import { clienteNavegador } from "@/lib/supabase/navegador";
import { LIMITES_ARTISTA } from "@/lib/limites";
import ContadorCaracteres from "@/components/ui/ContadorCaracteres";
import Limpiar from "@/components/ui/Limpiar";
import useTecladoSeSueltaAlDesplazar from "@/components/ui/useTecladoSeSueltaAlDesplazar";
import limpiar from "@/components/ui/Limpiar.module.css";
import sug from "@/components/ui/Sugerencia.module.css";
import styles from "./SelectorQuien.module.css";
import renglon from "@/components/ui/Renglon.module.css";
import type { Nombrada } from "@/lib/fichasNombrables";
import { artistasNombrados } from "./nombrados";

type Props = {
  valor: QuienItem[];
  onCambio: (v: QuienItem[]) => void;
  /** Artistas ligados a mi cuenta: salen primero en las sugerencias y se marcan "· tú". */
  mios: ArtistaResumen[];
  /** La ciudad del evento (el contexto): si un artista sugerido es de otra, se dice al lado del nombre
   *  ("el contexto ordena, no limita" — la búsqueda no filtra por ciudad, pero sin decirlo dos "Trío Xochitl"
   *  de ciudades distintas se ven iguales). */
  ciudadContexto?: string | null;
  /** Lo que dice el evento (OL-530): las fichas que nombran su título o su descripción y aún no están aquí se proponen listas para agregar con
   *  un toque. Nada se liga si la persona no las agrega. */
  nombrado?: { titulo: string; descripcion?: string };
};

/** Lo que trae `artistas_con_nombre`: el resumen con su ciudad (la búsqueda no filtra por ciudad, decisión del founder). */
type Encontrado = ArtistaResumen & { ciudad: string };

const MIN_LETRAS = 2;
/** Lo que se espera a que la persona deje de escribir el título o la descripción antes de buscar lo que nombran. */
const ESPERA_NOMBRADOS = 400;

/**
 * Las fichas que nombra el evento (OL-530): `eventos/nombrados.ts` las busca en el servidor (las ~1000 fichas no viajan al teléfono). Se vuelve a
 * preguntar cuando cambia el texto, con su espera; una respuesta vieja que llega tarde no pisa a la nueva.
 */
function useNombrados(titulo: string, descripcion: string, ciudad: string | null): Nombrada[] {
  const clave = `${titulo.trim()}\n${descripcion.trim()}\n${ciudad ?? ""}`;
  const [hallado, setHallado] = useState<{ clave: string; fichas: Nombrada[] }>({ clave: "", fichas: [] });
  const ultima = useRef("");
  useEffect(() => {
    if (!titulo.trim() && !descripcion.trim()) return;
    const t = setTimeout(async () => {
      ultima.current = clave;
      try {
        const fichas = await artistasNombrados(titulo, descripcion, ciudad);
        if (ultima.current === clave) setHallado({ clave, fichas });
      } catch {
        // Sin red o sin servidor: no se propone nada; el campo sigue igual.
      }
    }, ESPERA_NOMBRADOS);
    return () => clearTimeout(t);
  }, [clave, titulo, descripcion, ciudad]);
  // Lo hallado para otro texto (o con el texto vacío) no se enseña.
  return hallado.clave === clave ? hallado.fichas : [];
}

/**
 * Quién se presenta (Artistas, decisión 12): los elegidos como fichas con ✕, un campo que sugiere
 * a partir de dos letras (los míos primero, luego por nombre) y, si no coincide exacto, "Crear a «…»".
 * El artista nuevo no se crea aquí: viaja con el nombre y se crea al publicar (sin huérfanos si se abandona).
 */
export default function SelectorQuien({ valor, onCambio, mios, ciudadContexto = null, nombrado }: Props) {
  const [texto, setTexto] = useState("");
  // Las fichas encontradas van bajo el campo: con el teclado abierto, desplazarlas lo esconde (OL-421).
  useTecladoSeSueltaAlDesplazar();
  const [encontrados, setEncontrados] = useState<Encontrado[]>([]);
  const [buscando, setBuscando] = useState(false);
  const ultima = useRef("");

  useEffect(() => {
    const q = texto.trim();
    if (q.length < MIN_LETRAS) return; // lo encontrado antes se ignora en el render mientras el texto sea corto
    const t = setTimeout(async () => {
      const supabase = clienteNavegador();
      if (!supabase) return;
      ultima.current = q;
      setBuscando(true);
      try {
        const { data } = await supabase.rpc("artistas_con_nombre", { p_nombre: q });
        if (ultima.current === q) setEncontrados((data ?? []) as Encontrado[]);
      } finally {
        setBuscando(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [texto]);

  const q = normalizarNombre(texto);
  const elegidosIds = new Set(valor.map((v) => v.id).filter(Boolean));
  const elegidosNombres = new Set(valor.map((v) => normalizarNombre(v.nombre)));
  const miosQueCoinciden = q.length >= MIN_LETRAS ? mios.filter((m) => normalizarNombre(m.nombre).includes(q)) : [];
  const encontradosVigentes = q.length >= MIN_LETRAS ? encontrados.filter((a) => normalizarNombre(a.nombre).includes(q)) : [];
  const sugerencias = [...miosQueCoinciden, ...encontradosVigentes.filter((a) => !miosQueCoinciden.some((m) => m.id === a.id))]
    .filter((a) => !elegidosIds.has(a.id) && !elegidosNombres.has(normalizarNombre(a.nombre)))
    .slice(0, 5);
  const exacto = q.length >= MIN_LETRAS && (artistaIgual(sugerencias, texto) || artistaIgual(mios, texto) || elegidosNombres.has(q));
  const ofrecerCrear = q.length >= MIN_LETRAS && !buscando && !exacto;
  const esMio = (id?: string) => !!id && mios.some((m) => m.id === id);
  // Lo que nombra el evento: solo con el campo vacío (al escribir mandan las encontradas) y sin las que ya están, una vez cada una.
  const nombrados = useNombrados(nombrado?.titulo ?? "", nombrado?.descripcion ?? "", ciudadContexto);
  const propuestos = q.length < MIN_LETRAS ? nombrados.filter((a) => !elegidosIds.has(a.id) && !elegidosNombres.has(normalizarNombre(a.nombre))).slice(0, 5) : [];

  function elegir(a: ArtistaResumen) {
    onCambio([...valor, { id: a.id, nombre: a.nombre }]);
    setTexto("");
  }
  function crear() {
    const nombre = texto.trim().replace(/\s+/g, " ");
    if (!nombre) return;
    onCambio([...valor, { nombre }]);
    setTexto("");
  }
  function quitar(item: QuienItem) {
    onCambio(valor.filter((v) => v !== item));
  }

  return (
    <div className={styles.selector}>
      {valor.length > 0 && (
        <div className={styles.elegidos} role="list" aria-label="Quién se presenta">
          {valor.map((item) => (
            <button key={item.id ?? item.nombre} type="button" role="listitem" className={styles.elegido} onClick={() => quitar(item)} aria-label={`Quitar a ${item.nombre}`}>
              {item.nombre}
              {esMio(item.id) && <small> · tú</small>}
              {!item.id && <small> · nuevo</small>}
              <IconoCerrar width={18} height={18} />
            </button>
          ))}
        </div>
      )}
      <label htmlFor="campo-quien" className={styles.etiqueta}>
        {valor.length ? "Otra persona o grupo" : "Nombre de artista o grupo"}
      </label>
      <span className={limpiar.caja}>
        <input
          id="campo-quien"
          type="text"
          className={styles.campo}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (sugerencias[0] && artistaIgual(sugerencias, texto)) elegir(artistaIgual(sugerencias, texto)!);
              else if (ofrecerCrear) crear();
            }
          }}
          placeholder="Ej. Trío Xochitl"
          maxLength={LIMITES_ARTISTA.nombre}
          autoComplete="off"
          autoCapitalize="words"
          aria-autocomplete="list"
        />
        <Limpiar visible={!!texto} />
        <ContadorCaracteres valor={texto} tope={LIMITES_ARTISTA.nombre} />
      </span>
      {(sugerencias.length > 0 || ofrecerCrear) && (
        <ul className={renglon.tarjeta} role="listbox" aria-label="Fichas de artista encontradas">
          {sugerencias.map((a) => (
            <li key={a.id}>
              <button type="button" role="option" aria-selected={false} className={`${sug.renglon} ${sug.conMini}`} onClick={() => elegir(a)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- URL externa de Storage */}
                <img src={a.foto ?? SIN_FOTO} alt="" className={sug.mini} />
                <b>{a.nombre}</b>
                <small>
                  {etiquetaArtista(a)}
                  {esMio(a.id) ? " · tú" : ""}
                  {"ciudad" in a && ciudadContexto && a.ciudad !== ciudadContexto ? ` · ${a.ciudad}` : ""}
                </small>
              </button>
            </li>
          ))}
          {ofrecerCrear && (
            <li>
              <button type="button" role="option" aria-selected={false} className={`${sug.renglon} ${sug.conMini}`} onClick={crear}>
                <span className={`${sug.mini} ${styles.miniCrear}`} aria-hidden="true">
                  <IconoMas width={16} height={16} />
                </span>
                <b>Crear a «{texto.trim()}»</b>
                <small>solo con el nombre; se completa después</small>
              </button>
            </li>
          )}
        </ul>
      )}
      {propuestos.length > 0 && (
        <ul className={renglon.tarjeta} aria-label="Fichas que nombra el evento">
          {propuestos.map((a) => (
            <li key={a.id}>
              <button type="button" className={`${sug.renglon} ${sug.conMini}`} onClick={() => elegir(a)} aria-label={`Agregar a ${a.nombre}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- URL externa de Storage */}
                <img src={a.foto ?? SIN_FOTO} alt="" className={sug.mini} />
                <b>{a.nombre}</b>
                <small>
                  {a.donde === "titulo" ? "Se nombra en el título" : "Se nombra en la descripción"} · {etiquetaArtista(a)}
                  {ciudadContexto && a.ciudad && a.ciudad !== ciudadContexto ? ` · ${a.ciudad}` : ""}
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {valor.length === 0 && q.length < MIN_LETRAS && !propuestos.length && <p className={styles.nota}>Escribe dos letras y te sugerimos las fichas que ya existen. Si no hay, la creamos con el nombre.</p>}
    </div>
  );
}
