"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { SinResultados, useQuitarTodo } from "@/components/Resultados";
import Boton from "@/components/ui/Boton";
import Cabecera from "@/components/ui/Cabecera";
import Campo from "@/components/ui/Campo";
import { Chip, ChipOpcion, Chips } from "@/components/ui/Chip";
import Hoja from "@/components/ui/Hoja";
import hojaCss from "@/components/ui/Hoja.module.css";
import HojaFiltros, { BloqueFiltro } from "@/components/ui/HojaFiltros";
import { IconoCaret, IconoFiltros, IconoMarcador } from "@/components/ui/Iconos";
import renglon from "@/components/ui/Renglon.module.css";
import { useFiltrosDelServidor } from "@/components/useFiltrosEnUrl";
import { contarCon, type Filtros as FiltrosDePantalla, type Nombres } from "@/lib/filtros";
import { hrefShowcase, ORDENES, type Vista } from "@/lib/showcase";
import {
  BLOQUES,
  cuantosPasan,
  faltaNombreGrupo,
  filtrosPuestos,
  grupoPuesto,
  LIMITE_NOMBRE_GRUPO,
  nombreGrupo,
  opcionesDeBloque,
  opcionesDeGrupos,
  puesto,
  puestosDeShowcase,
  resumenFiltros,
  SIN_FILTROS,
  type ClaveFiltro,
  type Filtros,
  type Grupo,
  type Hechos,
} from "@/lib/showcaseFiltros";
import { borrarGrupo, guardarGrupo, renombrarGrupo } from "./accionesGrupos";
import admin from "../admin.module.css";
import s from "./showcase.module.css";

const ARTISTAS: Nombres = ["artista", "artistas"];

type Props = {
  vista: Vista;
  hechos: Hechos[];
  /** Los grupos guardados; null si no se pudieron leer: ni se ofrecen ni se guardan. */
  grupos: Grupo[] | null;
  hoy: string;
};

const Contexto = createContext<(Props & { filtros: FiltrosDePantalla<Vista>; contar: (v: Vista) => number }) | null>(null);
const useFiltrosShowcase = () => useContext(Contexto)!;

/** Los filtros de la lista, en su URL y con la vista entera: cambiarlos vuelve a la primera página y conserva la búsqueda, el orden y la tabla. Los
 *  mismos para la cabecera y para lo que la lista dice sin nadie: quitar uno ahí también se ve arriba al momento. */
export function FiltrosShowcase({ children, ...props }: Props & { children: ReactNode }) {
  const { vista, hechos, grupos, hoy } = props;
  const filtros = useFiltrosDelServidor<Vista>({
    valor: vista,
    vacio: { ...vista, ...SIN_FILTROS },
    puestosDe: (v) => puestosDeShowcase(v, grupos ?? []),
    hrefDe: (v) => hrefShowcase({ ...v, n: undefined }),
  });
  return <Contexto value={{ ...props, filtros, contar: (v) => cuantosPasan(hechos, v, hoy, vista.q) }}>{children}</Contexto>;
}

/**
 * La cabecera de la lista (OL-446, OL-457) con los filtros de toda la app (OL-550): un toque pone y un toque quita. Fija va una sola fila: Filtros o,
 * al bajar, lo puesto con su ✕ y «Guardar como grupo» (antes también las disciplinas: con dos filtros eran 252px de los 844). Con un grupo puesto,
 * un solo chip con su nombre y «Editar grupo». Debajo, con la lista, las disciplinas que quedan por elegir (respuesta 1: siempre a la vista).
 */
export default function CabeceraShowcase() {
  const { vista, hechos, grupos, hoy, filtros, contar } = useFiltrosShowcase();
  const quitarTodo = useQuitarTodo(filtros);
  const [abierta, setAbierta] = useState<"filtros" | "grupo" | null>(null);
  const cerrar = () => setAbierta(null);
  const grupo = grupoPuesto(grupos ?? [], filtros.valor);
  const disciplinas = opcionesDeBloque(filtros.valor, "disciplina", contar).filter((o) => !o.puesta && o.n);
  return (
    <>
      <Cabecera
        contexto={
          <>
            <Chip variante="contexto" icono={<IconoFiltros width={16} height={16} />} onClick={() => setAbierta("filtros")}>
              Filtros
            </Chip>
            {filtros.puestos.length > 1 && (
              <Boton variante="texto" alto="control" ancho="contenido" className={s.quitarTodo} onClick={quitarTodo}>
                Quitar todo
              </Boton>
            )}
          </>
        }
        filtros={filtros}
        accion={
          grupos && (
            <Chip icono={<IconoMarcador width={18} height={18} />} onClick={() => setAbierta("grupo")}>
              {grupo ? "Editar grupo" : "Guardar como grupo"}
            </Chip>
          )
        }
      />
      {/* Pasan al renglón de abajo en vez de deslizarse: ninguna disciplina queda cortada en el borde (OL-457). */}
      {disciplinas.length > 0 && (
        <Chips ariaLabel="Filtrar por disciplina" envuelve className={s.disciplinas}>
          {disciplinas.map((o) => (
            <ChipOpcion key={o.clave} opcion={o} onElegir={filtros.onCambiar} />
          ))}
        </Chips>
      )}
      {abierta === "filtros" && <HojaFiltrosShowcase filtros={filtros} contar={contar} grupos={grupos ?? []} conInvestigacion={hechos.some((h) => h.inv !== null)} onCerrar={cerrar} />}
      {abierta === "grupo" && <HojaGrupo f={filtros.valor} grupo={grupo} n={cuantosPasan(hechos, vista, hoy)} onCerrar={cerrar} />}
    </>
  );
}

/** La lista sin nadie: con una búsqueda que no encuentra a nadie, lo dice; si no, qué filtro quitar y cuántos aparecen (OL-550). */
export function SinCandidatos() {
  const { vista, filtros, contar } = useFiltrosShowcase();
  const { q } = vista;
  if (q && !contar(filtros.vacio)) return <p className={admin.vacio}>Nadie con «{q}» aquí.</p>;
  return <SinResultados filtros={filtros} contar={contar} nombres={ARTISTAS} className={s.aTodoLoAncho} />;
}

/**
 * La hoja Filtros del Showcase (OL-446; lo firmado en OL-443): la de toda la app (`ui/HojaFiltros`). «Tus grupos» primero; a la vista Puntaje,
 * Actividad en redes, Cuenta en la app, Circulación este año y Disciplina; «Más filtros» (se abre solo si algo de ahí está puesto) guarda Estado,
 * Investigación y Solista o grupo. Al final, «Ordenar por» y «Ver como» (OL-457): lo que no es lo principal va en la hoja y la cabecera cabe entera.
 */
function HojaFiltrosShowcase({ filtros: { valor, onCambiar }, contar, grupos, conInvestigacion, onCerrar }: { filtros: FiltrosDePantalla<Vista>; contar: (v: Vista) => number; grupos: Grupo[]; conInvestigacion: boolean; onCerrar: () => void }) {
  const bloques = BLOQUES.filter((b) => b.clave !== "inv" || conInvestigacion);
  const deMas = bloques.filter((b) => b.mas);
  const [mas, setMas] = useState(() => deMas.some((b) => puesto(valor, b.clave)));
  const opciones = (clave: ClaveFiltro) => opcionesDeBloque(valor, clave, contar);
  function elegir(v: Vista) {
    onCerrar();
    onCambiar(v);
  }
  const chips = (rotulo: string, contenido: ReactNode) => (
    <BloqueFiltro key={rotulo} rotulo={rotulo}>
      <Chips ariaLabel={rotulo} envuelve>
        {contenido}
      </Chips>
    </BloqueFiltro>
  );
  return (
    <HojaFiltros
      titulo="Filtros"
      bloques={[{ rotulo: "Tus grupos", opciones: opcionesDeGrupos(grupos, valor, contar) }, ...bloques.filter((b) => !b.mas).map((b) => ({ rotulo: b.rotulo, opciones: opciones(b.clave) }))]}
      onElegir={onCambiar}
      onCerrar={onCerrar}
    >
      <button type="button" className={s.mas} aria-expanded={mas} onClick={() => setMas(!mas)}>
        <IconoFiltros width={18} height={18} />
        <b>Más filtros</b>
        <small>{conInvestigacion ? "Estado, investigación, solista o grupo" : "Estado, solista o grupo"}</small>
        <IconoCaret width={16} height={16} />
      </button>
      {mas &&
        deMas.map((b) =>
          chips(
            b.rotulo,
            opciones(b.clave).map((o) => <ChipOpcion key={o.clave} opcion={o} onElegir={elegir} />),
          ),
        )}
      {chips(
        "Ordenar por",
        ORDENES.map((o) => (
          <Chip key={o.valor} activo={valor.orden === o.valor} onClick={() => elegir({ ...valor, orden: o.valor })}>
            {o.etiqueta}
          </Chip>
        )),
      )}
      {chips(
        "Ver como",
        [false, true].map((tabla) => (
          <Chip key={String(tabla)} activo={valor.tabla === tabla} onClick={() => elegir({ ...valor, tabla })}>
            {tabla ? "Tabla" : "Tarjetas"}
          </Chip>
        )),
      )}
    </HojaFiltros>
  );
}

/**
 * La hoja de un grupo (OL-446; respuesta 3 del gestor: un grupo es un filtro con nombre). Nuevo: resume lo puesto («hoy, 7 artistas») y propone el
 * nombre en un campo con su ✕; sin nombre, el botón lo dice. Ya guardado: el mismo campo para cambiar el nombre y «Borrar el grupo» (se borra el
 * filtro con nombre; los filtros siguen puestos).
 */
function HojaGrupo({ f, grupo, n, onCerrar }: { f: Filtros; grupo: Grupo | null; n: number; onCerrar: () => void }) {
  const router = useRouter();
  const [nombre, setNombre] = useState(grupo?.nombre ?? nombreGrupo(f));
  const [error, setError] = useState<string | null>(null);
  const [enCamino, iniciar] = useTransition();
  const falta = faltaNombreGrupo(nombre);
  function guardar() {
    if (falta) return;
    setError(null);
    iniciar(async () => {
      const r = grupo ? await renombrarGrupo(grupo.id, nombre) : await guardarGrupo(nombre, filtrosPuestos(f));
      if (!r.ok) return setError(r.error);
      onCerrar();
      router.refresh();
    });
  }
  function borrar() {
    if (!grupo) return;
    setError(null);
    iniciar(async () => {
      const r = await borrarGrupo(grupo.id);
      if (!r.ok) return setError(r.error);
      onCerrar();
      router.refresh();
    });
  }
  const titulo = grupo ? "Editar grupo" : "Guardar como grupo";
  return (
    <Hoja
      etiqueta={titulo}
      titulo={titulo}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" disabled={enCamino} onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton disabled={enCamino} aria-busy={enCamino} onClick={guardar}>
            {enCamino ? "Guardando…" : (falta ?? (grupo ? "Guardar el nombre" : "Guardar el grupo"))}
          </Boton>
        </>
      }
    >
      <p className={hojaCss.nota}>Guarda los filtros, no a las personas: quien los cumpla después entra solo. Sale primero en la hoja Filtros.</p>
      <ul className={`${renglon.tarjeta} ${s.resumen}`}>
        <li>
          <div className={renglon.ajuste}>
            <IconoFiltros width={20} height={20} />
            <b>{resumenFiltros(f)}</b>
            <small>Hoy, {contarCon(n, ARTISTAS)}</small>
          </div>
        </li>
      </ul>
      <Campo
        etiqueta="Nombre del grupo"
        name="nombre-grupo"
        value={nombre}
        maxLength={LIMITE_NOMBRE_GRUPO}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(e) => {
          setNombre(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          guardar();
        }}
        ayuda={grupo ? "Cámbialo si quieres; los filtros no cambian." : "Lo propone el sistema con lo que pusiste; cámbialo si quieres."}
      />
      {grupo && (
        <Boton variante="peligro" ancho="contenido" disabled={enCamino} onClick={borrar}>
          Borrar el grupo
        </Boton>
      )}
      {error && (
        <p className="aviso-error" role="alert">
          {error}
        </p>
      )}
    </Hoja>
  );
}
