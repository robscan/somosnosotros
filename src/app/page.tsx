import type { Metadata } from "next";
import Inicio from "@/components/Inicio";
import { cargarAgenda, conFechaDeDestacados } from "@/lib/cargarAgenda";
import { CIUDAD_INICIAL, ciudadPorSlug } from "@/lib/ciudad";
import { cargarCiudades } from "@/lib/ciudades";
import { anotarConsulta } from "@/lib/ciudadesVistas";
import { enmascararCorreo } from "@/lib/comunidad";
import { diaLocal } from "@/lib/fechas";
import { semanaDelBloque, VER_FINDE } from "@/lib/finDeSemana";
import { cargarFindeDeInicio } from "@/lib/finDeSemanaServidor";
import { clienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import plantilla from "@/components/ui/Plantilla.module.css";
import { MARCA } from "@/lib/marca";

type SearchParams = { ciudad?: string; ver?: string };

/**
 * La app abre siempre en Inicio (OL-156, segunda vuelta): esta pantalla es la raíz del dominio. Título propio y canonical con la ciudad (mismo
 * criterio que Agenda, Lugares y Artistas: OL-059); los filtros de la dirección no cambian el canonical. Sin `openGraph` ni `twitter` propios:
 * comparte los del layout raíz, pensados para la portada del sitio.
 */
export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const { ciudad: slug } = await searchParams;
  const ciudades = await cargarCiudades(true);
  const resuelta = ciudadPorSlug(slug, ciudades);
  const canonical = resuelta.slug === CIUDAD_INICIAL.slug ? "/" : `/?ciudad=${resuelta.slug}`;
  return {
    title: MARCA,
    description: "Lo que pasa hoy, las exposiciones abiertas y lo que viene esta semana en los centros culturales de tu ciudad.",
    alternates: { canonical },
  };
}

/**
 * Inicio por tiempo (OL-521). Carga progresiva (OL-156): esta función solo espera la ciudad y la sesión antes de pintar la cabecera; la agenda de la
 * ciudad (`cargarAgenda`, la misma consulta de Agenda) no se espera: viaja como promesa a `Inicio`, que la espera en su `<Suspense>`. Es la única
 * lectura de la pantalla: desde OL-521 ya no se piden los lugares y artistas de la semana, los artistas destacados ni «Tus planes». Sobre la agenda,
 * solo cuándo se eligió cada destacado (`conFechaDeDestacados`), para que un destacado deje de subir a los 7 días. Del jueves a las 7 pm al domingo
 * viajan también, sin esperarlos aquí, los tres planes de «Tu fin de semana» (OL-548). Los filtros no se leen aquí: `Inicio` los toma de la dirección.
 */
export default async function InicioPagina({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { ciudad: slug, ver } = await searchParams;
  const [ciudades, actual] = await Promise.all([cargarCiudades(true), usuarioActual()]);
  const ciudad = ciudadPorSlug(slug, ciudades);
  // Una consulta más para esta ciudad (OL-427), sin persona y después de responder: no espera ni cambia nada de la pantalla.
  await anotarConsulta(ciudad);
  const usuarioId = actual?.perfil.id ?? null;
  const supabase = await clienteServidor();
  // Sin await: la promesa viaja tal cual y la espera la portada (o la lista con filtros) en su propio <Suspense>.
  const agenda = cargarAgenda(ciudad, usuarioId, supabase).then((a) => conFechaDeDestacados(a));
  const ahora = new Date();
  const hoy = diaLocal(ahora, ciudad.zona);
  const semana = semanaDelBloque(ahora, ciudad.zona);
  const persona = actual && { id: actual.perfil.id, conAvisos: actual.perfil.avisos_push === true };
  const deAviso = ver === VER_FINDE && !!persona;
  const finde = semana || deAviso ? cargarFindeDeInicio({ supabase, persona, ciudad, agenda, semana, deAviso, hoy, ahora }) : null;
  const avisos = actual ? { cuenta: actual.perfil.id, preguntado: actual.perfil.avisos_preguntado ?? true, correo: actual.correo ? enmascararCorreo(actual.correo) : "tu correo", llavePush: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "" } : null;

  return (
    <main className={plantilla.raiz}>
      <Inicio
        key={ciudad.slug}
        ciudad={ciudad}
        ciudades={ciudades}
        hoy={hoy}
        zona={ciudad.zona}
        agenda={agenda}
        finde={finde}
        conSesion={!!actual}
        avisos={avisos}
      />
    </main>
  );
}
