"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import ChipCiudad from "@/components/Ciudad";
import { Chip } from "@/components/ui/Chip";
import { etiquetaDisciplina, hrefArtistas, type ArtistaLista, type FiltroLeido } from "@/lib/artistas";
import { enlaceDeAlta } from "@/lib/armazon";
import { CIUDAD_INICIAL, type Ciudad, type CiudadConArtistas } from "@/lib/ciudad";
import type { Nombres } from "@/lib/filtros";
import { cuantosArtistas, opcionesDeArtistas, porElegirArtistas, puestosDeArtistas, SIN_ELECCION_ARTISTAS, type ArtistasContados, type EleccionArtistas } from "@/lib/filtrosArtistas";
import { agruparPorLetra, idGrupo } from "@/lib/indice";
import { PORTADA_ARTISTAS_VACIA, type PortadaArtistas as Portada } from "@/lib/portadaArtistas";
import { useMemoriaPantalla } from "./MemoriaPantalla";
import PortadaArtistas from "./PortadaArtistas";
import RenglonArtista from "./RenglonArtista";
import { SinResultados } from "./Resultados";
import TiraLetras, { irAlGrupo, useLetraActiva } from "./TiraLetras";
import Cabecera from "./ui/Cabecera";
import { EsqueletoRenglones } from "./ui/Esqueleto";
import Grupo from "./ui/Grupo";
import HojaFiltros from "./ui/HojaFiltros";
import { IconoFiltros } from "./ui/Iconos";
import { useCentinela } from "./useCentinela";
import { useFiltrosDelServidor } from "./useFiltrosEnUrl";
import { useSeguirEnLista, type AvisosLista } from "./useSeguirEnLista";
import Boton from "@/components/ui/Boton";
import comun from "./Lista.module.css";
import styles from "./ListaArtistas.module.css";

const ARTISTAS: Nombres = ["artista", "artistas"];
type Props = {
  artistas: ArtistaLista[];
  /** Cuántos cumplen el filtro (disciplina o detalle), se vean o no (la página trae `n`). */
  total: number;
  /** Cuántos faltan por ver tras los que trae la página. */
  quedan: number;
  totalCiudad: number;
  /** Las de la ciudad y, con una elegida, sus detalles, con cuántos hay de cada una. */
  disciplinas: ArtistasContados["disciplinas"];
  detalles: ArtistasContados["detalles"];
  /** Las letras de la tira, en el orden real de la lista, y en qué posición (0-based) empieza cada una. */
  letras: string[];
  posiciones: Record<string, number>;
  filtro: FiltroLeido;
  conChips: boolean;
  pagina: number;
  conSesion: boolean;
  ciudad: Ciudad;
  ciudades: CiudadConArtistas[];
  /** Los artistas que la persona sigue (la lista los marca y deja seguir al deslizar); null = sin sesión. */
  seguidos?: string[] | null;
  /** Para la pregunta de avisos tras el primer Seguir; null = sin sesión. */
  avisos?: AvisosLista | null;
  /** «Mis artistas» y el letrero de correo enlazado (OL-177): contenido normal de la página, debajo de la
   * cabecera (chips) y antes de la tira de letras y el conteo — nunca antes de `cabecera`, que junto con la
   * Barra de arriba forma la cabecera única y pegajosa de OL-087 (`docs/rediseno/prototipos/cabeceras.html`). */
  arriba?: React.ReactNode;
  /** Lo de arriba del directorio (OL-528): destacados, la semana y «Siguen en exposición», ya decidido en el servidor (`cargarPortadaArtistas`). */
  portada?: Portada;
};

/** Lo que se recuerda al volver (OL-528): «Siguen en exposición» abierto. El filtro y la ciudad viven en la URL; el scroll (y con él la letra en
 *  que ibas) lo repone la memoria de siempre. */
type EstadoArtistas = { siguen: boolean; semana: boolean };

/**
 * Artistas (OL-528, prototipo firmado «Artistas vuelve a la barra», bitácora 562): en ui/Cabecera, la ciudad y Filtros y, con algo puesto, la fila que
 * lo dice con su ✕ y ofrece los detalles de la disciplina (OL-550); debajo, lo de arriba (`PortadaArtistas`: destacados, «Con eventos esta semana» y «Siguen en exposición») y el
 * directorio, «Todos los artistas · N», con la tira de letras, que se pega bajo la cabecera al llegar a él, y un grupo por letra (`ui/Grupo`, sin
 * pegarse: arriba solo la cabecera y la tira). Renglones como los de Lugares (foto redonda, nombre, qué hace, próxima fecha y dónde). Los filtros
 * valen para todo: destacados, semana y directorio. Filtros aparece a partir de 12 artistas (decisión 2, OL-087); buscar por nombre es
 * la lupa de la barra de la app (`app/buscar`); la hoja de Filtros trae las disciplinas y, con una puesta, un segundo bloque por detalle (género,
 * técnica): un toque pone la opción y cierra. Una tira de letras lleva a cada grupo, sin filtrar ni seleccionar nada (corrección del founder,
 * 2026-09-19): si la letra no está cargada, pide con `n` lo justo para que lo esté. El filtro vive en la URL y lo aplica el
 * servidor: la página trae `pagina` artistas y "Ver más" pide otros tantos. La cifra es una sola: la del título del directorio.
 */
export default function ListaArtistas({ artistas, total, quedan, totalCiudad, disciplinas, detalles, letras, posiciones, filtro, conChips, pagina, conSesion, ciudad, ciudades, seguidos = null, avisos = null, arriba = null, portada = PORTADA_ARTISTAS_VACIA }: Props) {
  // Al deslizar un artista: Seguir (decisión del founder, 2026-09-16; bitácora 071).
  const seguir = useSeguirEnLista("artista", seguidos, avisos);
  // La ciudad viaja en la URL como en la agenda y Lugares (ausente = la inicial, para que el enlace sea limpio).
  const cSlug = ciudad.slug === CIUDAD_INICIAL.slug ? null : ciudad.slug;
  const hrefNuevo = () => {
    const destino = enlaceDeAlta("artista", cSlug).href;
    return conSesion ? destino : `/entrar?siguiente=${encodeURIComponent(destino)}`;
  };
  const queHacen = puestosDeArtistas(filtro, detalles).at(-1)?.etiqueta;
  // Filtrar no es navegar: poner o quitar algo reemplaza la entrada del historial.
  const router = useRouter();
  const irA = (href: string) => router.replace(href, { scroll: false });
  // La letra no filtra ni navega la URL: es un acceso directo. Si ya está cargada, salta a su grupo; si no, pide con
  // `n` lo justo para que quepa (múltiplo de la página, sin apilar historial) y salta en cuanto llegue.
  const pendiente = useRef<string | null>(null);
  const tiraRef = useRef<HTMLDivElement>(null);
  const letraActiva = useLetraActiva(letras, tiraRef, letras.length > 0);
  const [filtrando, setFiltrando] = useState(false);
  const [estado, setEstado] = useState<EstadoArtistas>({ siguen: false, semana: false });
  useMemoriaPantalla<EstadoArtistas>("artistas", estado, (r) => setEstado({ siguen: r?.siguen === true, semana: r?.semana === true }));
  useEffect(() => {
    const letra = pendiente.current;
    if (letra && irAlGrupo(letra)) pendiente.current = null;
  });
  function alTocarLetra(letra: string) {
    const posicion = posiciones[letra];
    if (posicion == null) return;
    if (posicion < artistas.length) {
      irAlGrupo(letra);
      return;
    }
    pendiente.current = letra;
    const nNecesario = Math.ceil((posicion + 1) / pagina) * pagina;
    irA(hrefArtistas({ ...filtro, ciudad: cSlug, n: Math.max(nNecesario, filtro.n) }));
  }

  // Carga progresiva (OL-158): la página siguiente ya se pide al servidor con "Ver más" (`n` en la URL); el
  // centinela la pide sola al acercarse al final del scroll, con un esqueleto de la tanda que viene mientras
  // llega. "Ver más" queda siempre en el árbol como respaldo accesible (sin observador, o para quien no dispara
  // el scroll al final).
  const hrefSiguiente = quedan > 0 ? hrefArtistas({ ...filtro, ciudad: cSlug, n: filtro.n + pagina }) : null;
  const [cargandoMas, iniciarCargaMas] = useTransition();
  const centinelaRef = useCentinela(!!hrefSiguiente && !cargandoMas, () => {
    if (hrefSiguiente) iniciarCargaMas(() => irA(hrefSiguiente));
  });

  // Los detalles que trajo el servidor son de su disciplina: mientras llegan los de otra recién puesta, no hay.
  const detallesDe = (e: EleccionArtistas) => (e.hace === filtro.hace ? detalles : []);
  const filtros = useFiltrosDelServidor<EleccionArtistas>({
    valor: { hace: filtro.hace, que: filtro.que },
    vacio: SIN_ELECCION_ARTISTAS,
    puestosDe: (e) => puestosDeArtistas(e, detallesDe(e)),
    hrefDe: (e) => hrefArtistas({ ...e, ciudad: cSlug }),
  });
  const elegido = filtros.valor;
  const contados: ArtistasContados = { totalCiudad, disciplinas, detalles: detallesDe(elegido) };
  const opciones = opcionesDeArtistas(elegido, contados);
  const cabecera = (
    <Cabecera
      contexto={
        <>
          <ChipCiudad ciudad={ciudad} ciudades={ciudades} seccion="artistas" hrefDe={(c) => hrefArtistas({ ciudad: c.slug === CIUDAD_INICIAL.slug ? null : c.slug })} />
          {conChips && disciplinas.length > 1 && (
            <Chip variante="contexto" icono={<IconoFiltros width={16} height={16} />} onClick={() => setFiltrando(true)}>
              Filtros
            </Chip>
          )}
        </>
      }
      filtros={filtros}
      opciones={conChips ? porElegirArtistas(opciones, elegido, total) : undefined}
    />
  );
  const hoja = filtrando && (
    <HojaFiltros
      titulo="Filtros"
      bloques={[
        { rotulo: "Disciplina", opciones: opciones.hace },
        { rotulo: `Qué ${etiquetaDisciplina(elegido.hace ?? "").toLowerCase()}`, opciones: opciones.que },
      ]}
      onElegir={filtros.onCambiar}
      onCerrar={() => setFiltrando(false)}
    />
  );
  const renglon = (a: ArtistaLista) => <RenglonArtista key={a.id} artista={a} boton={seguir.boton(a.id, a.nombre)} />;
  const arribaDelDirectorio = <PortadaArtistas portada={portada} boton={seguir.boton} siguenAbierto={estado.siguen} onSiguen={(si) => setEstado((e) => ({ ...e, siguen: si }))} semanaAbierta={estado.semana} onSemana={() => setEstado((e) => ({ ...e, semana: true }))} />;

  if (totalCiudad === 0) {
    return (
      <>
        {cabecera}
        {arriba}
        {arribaDelDirectorio}
        <div className={comun.vacio}>
          <h2>Artistas</h2>
          <p>Aún no hay fichas de artista registradas en {ciudad.nombre}. ¿Eres artista o grupo, o conoces a alguien? Registra la ficha.</p>
          <Boton href={hrefNuevo()} variante="secundario">
            Registrar artista
          </Boton>
        </div>
      </>
    );
  }
  return (
    <>
      {cabecera}
      {arriba}
      <div className={styles.filtrado} aria-busy={filtros.cambiando || undefined}>
        {arribaDelDirectorio}
        {artistas.length === 0 ? (
          <SinResultados filtros={filtros} contar={(e) => cuantosArtistas(e, contados)} nombres={ARTISTAS} />
        ) : (
          <section className={styles.directorio} aria-labelledby="todos-los-artistas">
            <h2 id="todos-los-artistas" className={styles.titulo} aria-live="polite">
              {queHacen ?? "Todos los artistas"}
              <span>· {total}</span>
            </h2>
            <TiraLetras ref={tiraRef} letras={letras} activa={letraActiva} alTocar={alTocarLetra} />
            {agruparPorLetra(artistas, (a) => a.nombre).map((g) => (
              <Grupo key={g.letra} id={idGrupo(g.letra)} titulo={g.letra} fijo={false}>
                {g.items.map(renglon)}
              </Grupo>
            ))}
            {hrefSiguiente && (
              <div ref={centinelaRef}>
                {cargandoMas && <EsqueletoRenglones cantidad={3} redonda />}
                <Boton href={hrefSiguiente} variante="secundario" className={styles.verMas} scroll={false} replace>
                  Ver más
                </Boton>
              </div>
            )}
          </section>
        )}
      </div>
      {seguir.extras}
      {hoja}
    </>
  );
}
