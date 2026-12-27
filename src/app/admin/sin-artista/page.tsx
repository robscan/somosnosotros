import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Barra from "@/components/ui/Barra";
import Boton from "@/components/ui/Boton";
import Buscador from "@/components/ui/Buscador";
import plantilla from "@/components/ui/Plantilla.module.css";
import lista from "@/components/Lista.module.css";
import { tituloDePagina } from "@/lib/marca";
import { contar, GALLETA_CIUDAD, hrefLista, leerLista, PAGINA_PANEL } from "@/lib/panel";
import { conteosSinArtista, filtrarSinArtista } from "@/lib/sinArtista";
import { usuarioActual } from "@/lib/supabase/servidor";
import CabeceraLista from "../CabeceraLista";
import { cargarCiudades, conLaElegida } from "../consultas";
import Reintentar from "../Reintentar";
import VacioLista from "../VacioLista";
import { cargarSinArtista } from "./consultas";
import ListaSinArtista from "./ListaSinArtista";
import styles from "../admin.module.css";

export const metadata = { title: tituloDePagina("Eventos sin artista", "Administración"), robots: { index: false, follow: false } };

const SECCION = "sin-artista";

/**
 * Administración › Eventos sin artista (OL-530, bitácora 564; founder, 12 de diciembre: «si y liga primero»): los eventos próximos y las
 * exposiciones abiertas que no tienen ninguna ficha de artista ligada, con la ficha que nombra su título o su descripción y «Ligar». La lista de
 * Eventos de Administración, con su cabecera (la ciudad, los filtros con su cuenta), su buscador y «Ver más». Solo la administración.
 */
export default async function EventosSinArtista({ searchParams }: { searchParams: Promise<{ q?: string; filtro?: string; n?: string; ciudad?: string }> }) {
  const actual = await usuarioActual();
  if (!actual) redirect(`/entrar?siguiente=/admin/${SECCION}`);
  if (actual.perfil.rol !== "admin") redirect("/");
  const l = leerLista(SECCION, await searchParams, (await cookies()).get(GALLETA_CIUDAD)?.value ?? null);
  const [todos, ciudades] = await Promise.all([cargarSinArtista(l.ciudad), cargarCiudades("eventos").then((c) => conLaElegida(c, l.ciudad))]);
  const vistos = todos ? filtrarSinArtista(todos, l.filtro, l.q) : [];
  const pagina = vistos.slice(0, l.n);
  const conteos = todos && conteosSinArtista(filtrarSinArtista(todos, "todos", l.q));

  return (
    <main className={`${plantilla.paginaContenido} ${styles.listado}`}>
      <Barra volver={{ href: "/admin", texto: "Administración" }} titulo="Eventos sin artista" />
      <CabeceraLista seccion={SECCION} lista={l} conteos={conteos} ciudades={ciudades} />
      <Buscador valor={l.q ?? ""} placeholder="Buscar evento o artista" ariaLabel="Buscar evento o artista" />
      {!todos ? (
        <Reintentar texto="No pudimos leer los eventos." />
      ) : pagina.length === 0 ? (
        <VacioLista seccion={SECCION} lista={l} conteos={conteos} />
      ) : (
        <>
          <p className={lista.conteo}>{contar(vistos.length, "evento sin artista", "eventos sin artista")}</p>
          <ListaSinArtista key={hrefLista(SECCION, l)} eventos={pagina} />
        </>
      )}
      {vistos.length > pagina.length && (
        <Boton href={hrefLista(SECCION, { ...l, n: l.n + PAGINA_PANEL })} variante="secundario" forma="pildora" alto="control" ancho="contenido" className={styles.verMas} scroll={false} replace>
          Ver más ({vistos.length - pagina.length} más)
        </Boton>
      )}
    </main>
  );
}
