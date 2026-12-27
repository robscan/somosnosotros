"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CampoBuscar } from "@/components/ui/Buscador";
import Cabecera from "@/components/ui/Cabecera";
import { Chip } from "@/components/ui/Chip";
import Hoja from "@/components/ui/Hoja";
import hoja from "@/components/ui/Hoja.module.css";
import HojaFiltros from "@/components/ui/HojaFiltros";
import { IconoAyuda, IconoCaret, IconoEncuadrar, IconoFiltros, IconoOk, IconoPin } from "@/components/ui/Iconos";
import renglon from "@/components/ui/Renglon.module.css";
import { useFiltrosDelServidor } from "@/components/useFiltrosEnUrl";
import ciudadCss from "@/components/Ciudad.module.css";
import { normalizarNombre } from "@/lib/lugares";
import { GALLETA_CIUDAD, hrefLista, NOMBRES_LISTA, opcionesDeLista, puestosDeLista, sinFiltroDe, type Lista, type SeccionPanel } from "@/lib/panel";
import type { CiudadPanel } from "./consultas";

/** Lo que cuenta la hoja de ciudades de cada sección. */
const NOTAS: Record<SeccionPanel, string> = {
  personas: "La ciudad de cada persona es la que más se repite en lo que lleva, publica y marca «Voy».",
  lugares: "Cuenta todos los lugares de cada ciudad, también los ocultos.",
  eventos: "Cuenta los eventos próximos de cada ciudad.",
  artistas: "Cuenta todas las fichas de artista de cada ciudad.",
  "sin-artista": "Cuenta los eventos próximos de cada ciudad, con artista o sin él.",
};

/** Recuerda la ciudad elegida en las cuatro listas mientras la app está abierta: una galleta sin fecha (de sesión); «todas» la borra. */
export function recordarCiudad(slug: string | null) {
  document.cookie = slug ? `${GALLETA_CIUDAD}=${slug}; path=/admin; SameSite=Lax` : `${GALLETA_CIUDAD}=; path=/admin; max-age=0; SameSite=Lax`;
}

type Props = {
  seccion: SeccionPanel;
  lista: Lista;
  /** Cuántas da cada filtro en la ciudad elegida; null si no se sabe (no se pudieron leer, o hay una búsqueda): van sin número. */
  conteos: Record<string, number> | null;
  /** Las ciudades de la hoja, de la que más tiene a la que menos (la elegida va aunque aquí no tenga nada). */
  ciudades: CiudadPanel[];
};

/**
 * La cabecera de las listas de Administración (OL-456): la de Lugares del front (`ui/Cabecera`): el chip de la ciudad, que abre la hoja de
 * ciudades (la de la app, con «Todas las ciudades» arriba y, en Personas, «Sin ciudad» al final), el chip Filtros, que abre `ui/HojaFiltros`
 * con cada filtro y su cuenta, y el filtro puesto con su ✕, igual que en el front (OL-550): un toque lo pone y un toque lo quita. Filtrar no es
 * navegar: todo reemplaza la entrada del historial y vuelve a la primera página.
 */
export default function CabeceraLista({ seccion, lista, conteos, ciudades }: Props) {
  const router = useRouter();
  const [abierta, setAbierta] = useState<"ciudad" | "filtros" | null>(null);
  const hrefDe = (cambios: Partial<Lista>) => hrefLista(seccion, { q: lista.q, filtro: lista.filtro, ciudad: lista.ciudad, ...cambios });
  const filtros = useFiltrosDelServidor({ valor: lista.filtro, vacio: sinFiltroDe(seccion), puestosDe: (filtro) => puestosDeLista(seccion, filtro), hrefDe: (filtro) => hrefDe({ filtro }) });
  const nombre = lista.ciudad ? (ciudades.find((c) => c.slug === lista.ciudad)?.nombre ?? lista.ciudad) : "Todas las ciudades";
  const [una, varias] = NOMBRES_LISTA[seccion];
  const cerrar = () => setAbierta(null);

  return (
    <>
      <Cabecera
        contexto={
          <>
            <Chip variante="contexto" activo={!!lista.ciudad} icono={<IconoPin width={16} height={16} />} fin={<IconoCaret width={12} height={12} />} onClick={() => setAbierta("ciudad")}>
              {nombre}
            </Chip>
            <Chip variante="contexto" icono={<IconoFiltros width={16} height={16} />} onClick={() => setAbierta("filtros")}>
              Filtros
            </Chip>
          </>
        }
        filtros={filtros}
      />
      {abierta === "ciudad" && (
        <HojaCiudades
          palabras={{ una, varias, nota: NOTAS[seccion] }}
          ciudades={ciudades}
          elegida={lista.ciudad}
          onElegir={(slug) => {
            cerrar();
            recordarCiudad(slug);
            if (slug !== lista.ciudad) router.replace(hrefDe({ ciudad: slug }), { scroll: false });
          }}
          onCerrar={cerrar}
        />
      )}
      {abierta === "filtros" && <HojaFiltros titulo="Filtros" bloques={[{ rotulo: "Filtros", opciones: opcionesDeLista(seccion, filtros.valor, conteos) }]} onElegir={filtros.onCambiar} onCerrar={cerrar} />}
    </>
  );
}

/** La hoja de ciudades de la app (`components/Ciudad.tsx`): un renglón por ciudad con su cuenta y ✓ en la elegida; con más de 8, su campo con ✕. */
export function HojaCiudades({ palabras: { una, varias, nota }, ciudades, elegida, onElegir, onCerrar }: { palabras: { una: string; varias: string; nota: string }; ciudades: CiudadPanel[]; elegida: string | null; onElegir: (slug: string | null) => void; onCerrar: () => void }) {
  const [texto, setTexto] = useState("");
  const titulo = `Ciudades con ${varias}`;
  const buscado = normalizarNombre(texto);
  const filas = ciudades.filter((c) => normalizarNombre(c.nombre).includes(buscado));
  const total = ciudades.reduce((t, c) => t + c.n, 0);
  const cuenta = (n: number) => (n === 1 ? `1 ${una}` : n ? `${n.toLocaleString("es-MX")} ${varias}` : `Sin ${varias} todavía`);
  const fila = (slug: string | null, nombre: string, n: number) => {
    const actual = slug === elegida;
    return (
      <li key={slug ?? "todas"}>
        <button type="button" className={renglon.ajuste} onClick={() => onElegir(slug)} aria-current={actual ? "true" : undefined}>
          {slug === null ? <IconoEncuadrar width={20} height={20} /> : slug === "sin" ? <IconoAyuda width={20} height={20} /> : <IconoPin width={20} height={20} />}
          <b>{nombre}</b>
          <small>{cuenta(n)}</small>
          {actual && <IconoOk />}
        </button>
      </li>
    );
  };
  return (
    <Hoja etiqueta={titulo} titulo={titulo} plano onCerrar={onCerrar}>
      <p className={hoja.nota}>{nota}</p>
      <div className={buscado ? `${ciudadCss.opciones} ${ciudadCss.buscando}` : ciudadCss.opciones}>
        {ciudades.length > 8 && <CampoBuscar valor={texto} onCambiar={setTexto} placeholder="Nombre de la ciudad" ariaLabel="Nombre de la ciudad" />}
        {buscado && !filas.length ? (
          <p className={hoja.nota}>Nada con «{texto.trim()}».</p>
        ) : (
          <ul className={`${renglon.tarjeta} ${ciudadCss.lista}`}>
            {!buscado && fila(null, "Todas las ciudades", total)}
            {filas.map((c) => fila(c.slug, c.nombre, c.n))}
          </ul>
        )}
      </div>
    </Hoja>
  );
}
