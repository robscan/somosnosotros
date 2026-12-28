import { cache, Suspense } from "react";
import Link from "next/link";
import { nombreVisible } from "@/lib/perfil";
import { enlaceAltaEvento } from "@/lib/armazon";
import { cargarDestacado } from "@/app/admin/consultas";
import DestacarFicha from "@/app/admin/DestacarFicha";
import { enInstagramDeFicha, fueraDeInstagram, type EnInstagramDeFicha } from "@/app/admin/instagram/semana";
import FueraDeInstagram from "@/components/instagram/FueraDeInstagram";
import { HojaPublicarFicha, RenglonPublicarFicha } from "@/components/instagram/PublicarDesdeFicha";
import ContarVistaFicha from "@/components/ContarVistaFicha";
import { avisosParaListas } from "@/app/avisos/paraListas";
import { decididasDe } from "@/app/eventos/decididas";
import Borrar from "@/components/Borrar";
import BotonCompartir from "@/components/BotonCompartir";
import Desplegable from "@/components/Desplegable";
import EventosPorDia from "@/components/EventosPorDia";
import Historial from "@/components/Historial";
import MapaFicha from "@/components/MapaFicha";
import Reportar from "@/components/Reportar";
import Seguir from "@/components/Seguir";
import Boton from "@/components/ui/Boton";
import EnlaceExterno from "@/components/ui/EnlaceExterno";
import { EsqueletoKpi, EsqueletoRenglones } from "@/components/ui/Esqueleto";
import { IconoCalendario, IconoCompartir, IconoLapiz, IconoOjo, IconoOjoTachado, IconoPersonas, IconoPin, IconoReloj, IconoRuta } from "@/components/ui/Iconos";
import IconoRed from "@/components/ui/IconoRed";
import { Kpi, Kpis } from "@/components/ui/Kpi";
import { CIRCULO } from "@/components/ui/Ficha";
import ficha from "@/components/ui/Ficha.module.css";
import renglon from "@/components/ui/Renglon.module.css";
import { enmascararCorreo } from "@/lib/comunidad";
import { puedeDestacarse } from "@/lib/destacados";
import { etiquetaEnlace, normalizarRedes } from "@/lib/enlaces";
import { kpiProximos } from "@/lib/ficha";
import { cargarHistorialLugar, seguidosEntre } from "@/lib/cargarHistorial";
import { artistasDelHistorial } from "@/lib/historialFichas";
import { hayTuAnio, hrefVistaTuAnio } from "@/lib/tuAnio";
import { etiquetasPeriodo, zonaInforme } from "@/lib/documentos";
import { opcionesInforme } from "@/lib/opcionesDocumento";
import { cargarEventosDeLugar } from "@/lib/cargarEventosFicha";
import { eventosDeFicha, primeroDeFicha } from "@/lib/eventosFicha";
import { esUuid } from "@/lib/formulario";
import { franjaDeFila, type Franja } from "@/lib/horarioLugar";
import { ERROR_FICHA, leerFicha } from "@/lib/leerFicha";
import { compartirLugar, hrefLugar, partesDeDireccion, type Lugar } from "@/lib/lugares";
import { ORIGENES } from "@/lib/origen";
import { clienteServidor, usuarioActual, type Perfil } from "@/lib/supabase/servidor";
import { borrarLugar, cambiarSeguimiento, cambiarVisible } from "../acciones";
import TextoHorario from "../TextoHorario";
import EsMiEspacio from "./EsMiEspacio";
import KpiDistancia from "./KpiDistancia";

export const ORIGEN = "https://somosnosotros.org";

type LugarConAutor = Lugar & { autor: { id: string; nombre: string } | null };
type Actual = { correo: string | null; perfil: Perfil };

/** Lo que la ficha de un lugar necesita saber de quien mira, cargado una vez para su cuerpo, su menú y su pastilla de Seguir. */
export type FichaLugar = {
  lugar: LugarConAutor;
  actual: Actual | null;
  /** Ya lo sigue quien mira. */
  sigo: boolean;
  esAdmin: boolean;
  /** Edita el autor, la cuenta ligada («¿Es tu espacio?», atendido por el administrador) o el administrador. */
  puedeEditar: boolean;
  /** Borrar es del autor y del administrador (la política de la base lo exige). */
  puedeBorrar: boolean;
  destacable: Awaited<ReturnType<typeof cargarDestacado>> | null;
  /** Su horario en franjas (OL-315); vacío si no lo dijo o si no se pudo leer (la ficha no depende de él). */
  horario: Franja[];
  /** OL-479: «el mié 7 de oct» si dijo que no a salir en el Instagram de la marca (solo para la administración). */
  fueraDeInstagram: string | null;
  /** OL-515: cómo va en Instagram, para «Publicar en Instagram» del «···»; null si no se ofrece (no es la administración, está oculto o dijo que no). */
  enInstagram: EnInstagramDeFicha | null;
};

/** El correo de quien mira, enmascarado, para las confirmaciones (la de «¿Es tu espacio?» y la de los avisos de Seguir). */
const correoDe = (actual: Actual | null) => (actual?.correo ? enmascararCorreo(actual.correo) : "tu correo");

/**
 * Se busca por slug (la dirección de hoy) y, si no aparece nada, por UUID (la dirección vieja, para que siga
 * resolviendo). Mismo criterio que artistas (OL-114).
 */
export async function cargarLugar(idOSlug: string): Promise<LugarConAutor | null> {
  const supabase = await clienteServidor();
  if (!supabase) {
    console.warn("[ficha] cliente no disponible: lugar");
    throw new Error(ERROR_FICHA);
  }
  const columnas = "id, slug, nombre, tipo, detalle, direccion, lat, lng, portada, portada_credito, descripcion, ciudad, redes, creado_por, visible, privado, origen, autor:perfiles!lugares_creado_por_fkey(id, nombre)";
  const data = await leerFicha<LugarConAutor>(
    "lugar",
    () => supabase.from("lugares").select(columnas).eq("slug", idOSlug).maybeSingle(),
    esUuid(idOSlug) ? () => supabase.from("lugares").select(columnas).eq("id", idOSlug).maybeSingle() : null,
  );
  if (!data) return null;
  const autor = Array.isArray(data.autor) ? (data.autor[0] ?? null) : data.autor;
  return { ...(data as unknown as Lugar), autor: autor as LugarConAutor["autor"] };
}

/**
 * El lugar y lo que decide qué puede hacer quien mira (seguirlo, editarlo, borrarlo, destacarlo). Cuántos lo siguen y sus
 * eventos próximos son consultas aparte, diferidas en `<Suspense>` (OL-161, bitácora 196: `MetaLugar` y
 * `SeccionEventosLugar`, memoizadas con `cache()` para pedirse una sola vez). Sirve a la ficha a pantalla completa y a la
 * que se abre dentro de la hoja de Lugares (`../fichaEnHoja.tsx`); null si no existe (o quien mira no puede verlo).
 */
export async function cargarFicha(idOSlug: string): Promise<FichaLugar | null> {
  const [lugar, actual] = await Promise.all([cargarLugar(idOSlug), usuarioActual()]);
  if (!lugar) return null;
  const supabase = await clienteServidor();
  const [mio, lig, horas] = await Promise.all([
    actual && supabase ? supabase.from("seguimientos").select("usuario_id").eq("lugar_id", lugar.id).eq("usuario_id", actual.perfil.id).maybeSingle() : Promise.resolve({ data: null }),
    supabase?.from("lugares_cuentas").select("perfil_id").eq("lugar_id", lugar.id) ?? Promise.resolve({ data: [] as { perfil_id: string }[] }),
    supabase?.from("lugares_horarios").select("dias, abre, cierra").eq("lugar_id", lugar.id).order("creado_en") ?? Promise.resolve({ data: [] }),
  ]);
  const ligados = (lig.data ?? []) as { perfil_id: string }[];
  const esAdmin = actual?.perfil.rol === "admin";
  const esAutor = !!actual && actual.perfil.id === lugar.creado_por;
  const estaLigado = !!actual && ligados.some((l) => l.perfil_id === actual.perfil.id);
  const fuera = esAdmin ? await fueraDeInstagram(supabase, "lugar", lugar.id) : null;
  return {
    lugar,
    actual,
    sigo: !!mio.data,
    esAdmin,
    puedeEditar: esAdmin || esAutor || estaLigado,
    puedeBorrar: esAdmin || esAutor,
    destacable: esAdmin && puedeDestacarse(lugar) ? await cargarDestacado("lugar", lugar.id) : null,
    horario: ((horas.data ?? []) as { dias: number[]; abre: string; cierra: string }[]).map(franjaDeFila),
    fueraDeInstagram: fuera,
    enInstagram: esAdmin && lugar.visible && !lugar.privado && !fuera ? await enInstagramDeFicha(supabase, "lugar", lugar.id) : null,
  };
}

// Los próximos eventos del lugar (`cargarEventosDeLugar`, OL-410: la misma consulta y lo mismo que lee Agenda) y cuántos lo siguen se piden de
// nuevo abajo (`KpisLugar`, `SeccionEventosLugar` y el mapa, en `<Suspense>` separados): `cache()` de React las memoiza por argumento para que
// sea una sola consulta por petición (OL-161, bitácora 196; mismo patrón que `cargarLigadas` en la ficha de artista).
const cargarSeguidoresLugarCache = cache(async (lugarId: string): Promise<number> => {
  const supabase = await clienteServidor();
  const { data } = (await supabase?.rpc("cuenta_seguidores", { p_lugar: lugarId })) ?? { data: 0 };
  return Number(data ?? 0);
});

/** Lo que lista «Próximos eventos» (`eventosDeFicha`): lo que cuenta su número es lo que se ve. */
const eventosListados = cache(async (lugarId: string) => {
  const { eventos, marcos } = await cargarEventosDeLugar(lugarId);
  return { eventos, marcos, ficha: eventosDeFicha(eventos, marcos) };
});

/**
 * Cuántos eventos vienen y cuánta gente sigue al lugar: los otros dos números de la ficha (`ui/Kpi`; el primero, la distancia, se
 * calcula en el teléfono). Piden una consulta aparte de la del lugar (OL-161), así que van en `<Suspense>`, con dos tarjetas de
 * esqueleto del mismo alto mientras llegan; la cabecera (foto, nombre, tipo) no las espera.
 */
async function KpisLugar({ lugar }: { lugar: LugarConAutor }) {
  const [seguidores, { ficha: lista }] = await Promise.all([cargarSeguidoresLugarCache(lugar.id), eventosListados(lugar.id)]);
  return (
    <>
      <Kpi icono={<IconoCalendario width={16} height={16} />} etiqueta="Eventos" valor={kpiProximos(lista.cuenta)} salto={lista.cuenta > 0 ? "eventos" : undefined} />
      <Kpi icono={<IconoPersonas width={16} height={16} />} etiqueta="Siguen" valor={seguidores} />
    </>
  );
}

/** "Próximos eventos" entero: la misma consulta que `KpisLugar`, memoizada por `cache()`, más quién decidió qué. */
async function SeccionEventosLugar({ lugar, actual, hrefPublicarAqui }: { lugar: LugarConAutor; actual: Actual | null; hrefPublicarAqui: string }) {
  const { eventos, marcos, ficha: lista } = await eventosListados(lugar.id);
  const decididas = await decididasDe(actual?.perfil.id ?? null, eventos.map((e) => e.id));
  return (
    <section className={ficha.bloque} id="eventos" aria-label="Próximos eventos">
      <h2>
        Próximos eventos
        {lista.cuenta > 0 && <span className={ficha.cuenta}> · {lista.cuenta}</span>}
      </h2>
      {lista.cuenta === 0 && <p className={ficha.vacio}>Aún no hay eventos aquí. ¿Organizas algo? Publícalo.</p>}
      <EventosPorDia eventos={eventos} marcos={marcos} de="lugar" sinSitio decididas={decididas} avisos={avisosParaListas(actual)} />
      <Boton href={hrefPublicarAqui} variante="secundario">
        Publicar un evento aquí
      </Boton>
    </section>
  );
}

/**
 * «Historial» (OL-390): los eventos pasados del lugar, plegados bajo «Próximos eventos»; sin ninguno, no existe. Consulta aparte, en `<Suspense>`.
 * Arriba (OL-473, A1), «Tu año» (OL-394) si quien mira gestiona la ficha y hay algún evento pasado de este año, y junto a él el «Informe» en PDF
 * (OL-396) si la gestiona y hay algo pasado. Con sesión, los artistas que sigue entre los que pasaron: el «Seguir» de la hoja «Ver los N».
 */
async function SeccionHistorialLugar({ lugar, puedeEditar, actual }: { lugar: LugarConAutor; puedeEditar: boolean; actual: Actual | null }) {
  const historial = await cargarHistorialLugar(lugar.id);
  const seguidos = actual ? await seguidosEntre(actual.perfil.id, "artista", artistasDelHistorial(historial.eventos).map((p) => p.id)) : null;
  const ahora = new Date();
  const tuAnio = puedeEditar && hayTuAnio(historial.eventos, ahora, lugar.zona) ? hrefVistaTuAnio("lugar", hrefLugar(lugar)) : null;
  // El «Informe» en PDF (OL-396): solo quien gestiona y con algo pasado; las páginas de cada opción se cuentan aquí (sin leer nada más).
  const documento = puedeEditar && historial.eventos.length ? { que: "lugar" as const, opciones: opcionesInforme({ lugar, pasados: historial.eventos, ahora }), etiquetasPeriodo: etiquetasPeriodo(ahora, zonaInforme(lugar)) } : null;
  return <Historial de="lugar" historial={historial} tuAnio={tuAnio} documento={documento} seguidos={seguidos} avisos={avisosParaListas(actual)} />;
}

/** Fallback de `SeccionEventosLugar`: el título fijo (sin el conteo, que sí espera la consulta) y renglones grises. */
function EsqueletoSeccionEventos() {
  return (
    <section className={ficha.bloque} id="eventos" aria-label="Próximos eventos" aria-hidden="true">
      <h2>Próximos eventos</h2>
      <EsqueletoRenglones cantidad={3} redonda />
    </section>
  );
}

/**
 * El cuerpo de la ficha de un lugar (docs/rediseno/50, P6): sus tres números, las acciones, los próximos eventos, «Dónde» (el mapa, que
 * lleva a la ruta como «Cómo llegar», y la dirección como dato, OL-348), sobre el lugar y quién lo publicó. Lo mismo a pantalla completa (`page.tsx`, que pone encima su
 * barra y su héroe) y dentro de la hoja de Lugares (`FichaHoja`, que pone su cabecera y su héroe). No incluye la pastilla de Seguir
 * (`SeguirLugar`) ni el menú «···» (`OpcionesLugar`): cada sitio los coloca a su manera.
 */
export default function CuerpoLugar({ f: { lugar, actual, puedeEditar, horario, enInstagram } }: { f: FichaLugar }) {
  const redes = normalizarRedes(lugar.redes);
  const compartir = compartirLugar(lugar);
  const comoLlegar = `https://www.google.com/maps/dir/?api=1&destination=${lugar.lat},${lugar.lng}`;
  const publicarAqui = enlaceAltaEvento({ lugar: lugar.id });
  const hrefPublicarAqui = actual ? publicarAqui : `/entrar?siguiente=${encodeURIComponent(publicarAqui)}`;
  const { calle, resto } = partesDeDireccion(lugar.direccion);

  return (
    <div className={ficha.cuerpo} data-cuerpo>
      {lugar.visible && <ContarVistaFicha tipo="lugar" id={lugar.id} />}
      {/* OL-515: la hoja de «Publicar en Instagram» vive aquí (fuera del menú «···», que desmonta lo suyo al cerrarse); sirve a la ficha y a la hoja de Lugares. */}
      {enInstagram && <HojaPublicarFicha tipo="lugar" id={lugar.id} />}
      <Kpis>
        <KpiDistancia lat={lugar.lat} lng={lugar.lng} />
        <Suspense
          fallback={
            <>
              <EsqueletoKpi />
              <EsqueletoKpi />
            </>
          }
        >
          <KpisLugar lugar={lugar} />
        </Suspense>
      </Kpis>

      {/* Los accionables van arriba del mapa (founder, OL-225, 2026-09-26: "así se ven mas"). */}
      <div className={ficha.acciones}>
        <a href={comoLlegar} className={ficha.accion} target="_blank" rel="noopener noreferrer">
          <span className={CIRCULO}>
            <IconoRuta />
          </span>
          Cómo llegar
        </a>
        {/* Compartir no sirve en un lugar privado: el enlace no le abre a nadie más que a su autor y a la administración
            (founder, 2026-09-24, OL-179: «esconde si no sirve botón de compartir»). Cómo llegar se queda. */}
        {!lugar.privado && (
          <BotonCompartir titulo={lugar.nombre} texto={compartir.texto} url={compartir.url} className={ficha.accion}>
            <span className={CIRCULO}>
              <IconoCompartir />
            </span>
            Compartir
          </BotonCompartir>
        )}
        {redes.map((r) => (
          <EnlaceExterno key={r.url} href={r.url} className={ficha.accion}>
            <span className={CIRCULO}>
              <IconoRed red={r.red} />
            </span>
            {/* Título editable de hasta 30 caracteres (OL-168): a dos líneas con puntos suspensivos, nunca
                fuera de la pantalla (ficha.accionEtiqueta). */}
            <span className={ficha.accionEtiqueta}>{etiquetaEnlace(r)}</span>
          </EnlaceExterno>
        ))}
      </div>

      <Suspense fallback={<EsqueletoSeccionEventos />}>
        <SeccionEventosLugar lugar={lugar} actual={actual} hrefPublicarAqui={hrefPublicarAqui} />
      </Suspense>

      {/* Lo que ya pasó aquí (OL-390): plegado bajo lo próximo. Mientras llega no se adivina si existe: nada en su sitio. */}
      <Suspense fallback={null}>
        <SeccionHistorialLugar lugar={lugar} puedeEditar={puedeEditar} actual={actual} />
      </Suspense>

      <section className={ficha.tarjeta}>
        <h2>Dónde</h2>
        {/* Su pin lleva el día de su próximo evento, que llega con su propia consulta; su tarjeta, sin ángulo (es esta ficha) y con «Cómo llegar» (OL-350). */}
        <MapaFicha
          sedes={[{ clave: lugar.id, nombre: lugar.nombre, punto: { lat: lugar.lat, lng: lugar.lng }, meta: calle || null, href: null, comoLlegar, proximo: null }]}
          proximo={eventosListados(lugar.id).then(({ ficha: lista }) => {
            const e = primeroDeFicha(lista);
            return e ? { inicio: e.inicio, zona: e.zona } : null;
          })}
          ficha="lugar"
          alt={lugar.nombre}
        />
        {/* La dirección es un dato, no un enlace (OL-348, founder 2026-10-08: «no es claro lo que va a pasar»): un ángulo siempre abre una
            ficha y «Cómo llegar» ya está en las acciones de arriba. */}
        <div className={renglon.dato}>
          <IconoPin width={20} height={20} />
          <b>{calle || "Sin dirección"}</b>
          {resto && <small>{resto}</small>}
        </div>
        {/* El horario, estructurado por el sistema (OL-315): los días arriba y las horas debajo, y los que cierra. */}
        {horario.length > 0 && (
          <div className={renglon.dato}>
            <IconoReloj width={20} height={20} />
            <b>
              <TextoHorario franjas={horario} />
            </b>
          </div>
        )}
      </section>

      {lugar.descripcion && (
        <section className={ficha.bloque} aria-label="Sobre el lugar">
          <h2>Sobre el lugar</h2>
          <Desplegable texto={lugar.descripcion} />
        </section>
      )}

      {/* Sin pie de origen para las fichas del catálogo (decisión del founder, 2026-09-14): solo se dice quién la publicó cuando hay quién. */}
      {!(lugar.origen && !lugar.autor) && <p className={ficha.pie}>Publicado por {lugar.autor ? <Link href={`/personas/${lugar.autor.id}`}>{nombreVisible(lugar.autor.nombre)}</Link> : "una cuenta borrada"}</p>}
      {/* Quien lleva el espacio de verdad puede pedir la ficha: al final, discreto y solo con sesión (sin sesión
          no se ofrece, para no invitar a reclamos ajenos). El origen se dice dentro de la hoja, no en la ficha. */}
      {actual && !puedeEditar && <EsMiEspacio lugarId={lugar.id} nombre={lugar.nombre} correo={correoDe(actual)} origen={lugar.origen ? ORIGENES[lugar.origen].nombre : undefined} />}
    </div>
  );
}

/** La pastilla de Seguir de la ficha: «Seguir» y, ya seguido, «Sigues» en verde (`components/Seguir`). */
export function SeguirLugar({ f: { lugar, actual, sigo } }: { f: FichaLugar }) {
  return (
    <Seguir
      que="lugar"
      nombre={lugar.nombre}
      sigo={sigo}
      conSesion={!!actual}
      cuenta={actual?.perfil.id ?? ""}
      accion={cambiarSeguimiento.bind(null, lugar.id)}
      hrefEntrar={`${hrefLugar(lugar)}?accion=seguir`}
      avisosPreguntado={actual?.perfil.avisos_preguntado ?? true}
      correo={correoDe(actual)}
      llavePush={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""}
    />
  );
}

/** Lo secundario de la ficha, dentro de su menú «···»: editar, destacar, ocultar, reportar y borrar, según quien mira. Cada uno, una fila como las de Ajustes. */
export function OpcionesLugar({ f: { lugar, actual, esAdmin, puedeEditar, puedeBorrar, destacable, fueraDeInstagram: fuera, enInstagram } }: { f: FichaLugar }) {
  // Sin el conteo (diferido) el aviso de borrar ya no dice cuántos eventos tiene: el menú de administración sigue
  // en el HTML inicial y no puede esperar esa consulta aparte.
  const avisoBorrar = "Se borra el lugar, con sus eventos (próximos y pasados).";
  return (
    <>
      {puedeEditar && (
        <li>
          <Link href={`${hrefLugar(lugar)}/editar`} className={renglon.ajuste}>
            <IconoLapiz width={20} height={20} />
            <b>Editar</b>
          </Link>
        </li>
      )}
      {destacable && <DestacarFicha tipo="lugar" id={lugar.id} {...destacable} />}
      {esAdmin && (
        <li>
          <form action={cambiarVisible.bind(null, lugar.id, !lugar.visible)}>
            <button type="submit" className={renglon.ajuste}>
              {lugar.visible ? <IconoOjoTachado width={20} height={20} /> : <IconoOjo width={20} height={20} />}
              <b>{lugar.visible ? "Ocultar del mapa" : "Volver a mostrar"}</b>
            </button>
          </form>
        </li>
      )}
      {enInstagram && <RenglonPublicarFicha salio={enInstagram.salio} publicando={enInstagram.publicando} />}
      {esAdmin && fuera && <FueraDeInstagram tipo="lugar" id={lugar.id} cuando={fuera} />}
      <li>
        <Reportar tipo="lugar" objetoId={lugar.id} volver={hrefLugar(lugar)} conSesion={!!actual} />
      </li>
      {puedeBorrar && (
        <li>
          <Borrar fila que="el lugar" icono="lugar" aviso={avisoBorrar} accion={borrarLugar.bind(null, lugar.id)} />
        </li>
      )}
    </>
  );
}
