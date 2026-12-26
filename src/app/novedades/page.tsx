import Link from "next/link";
import Barra from "@/components/ui/Barra";
import { usuarioActual } from "@/lib/supabase/servidor";
import plantilla from "@/components/ui/Plantilla.module.css";
import { cargarNovedades } from "./consultas";
import ListaNovedades from "./ListaNovedades";
import MarcarVistas from "./MarcarVistas";
import TelefonoAun from "./TelefonoAun";
import styles from "./novedades.module.css";
import { tituloDePagina } from "@/lib/marca";

export const metadata = { title: tituloDePagina("Novedades"), robots: { index: false, follow: false } };

/**
 * Novedades: lo nuevo en lo que sigues, los cambios en lo que vas, hoy vas y quién más va; por día, de hoy hacia atrás. Arriba, lo nuevo de lo que sigues
 * que no has visto: es lo que cuenta su aviso, que abre aquí (OL-549). Se calcula, no se administra; lo no visto lleva un punto. Decisiones 1 a 4 de
 * docs/rediseno/13.
 */
export default async function Novedades() {
  const actual = await usuarioActual();
  if (!actual) {
    return (
      <main className={plantilla.paginaContenido}>
        <Barra volver={{ href: "/", texto: "Agenda" }} />
        <h1 className={styles.titulo}>Novedades</h1>
        <p className={styles.vacio}>
          Aquí verás lo nuevo en lugares y artistas que sigas, y los cambios en lo que vas. <Link href="/entrar?siguiente=/novedades">Entra</Link> para seguir a quienes te importan.
        </p>
      </main>
    );
  }
  const ahora = new Date();
  const { lista, sigue } = await cargarNovedades(actual.perfil.id, actual.perfil.novedades_vistas_en ?? null, ahora);
  return (
    <main className={plantilla.paginaContenido}>
      <Barra volver={{ href: "/", texto: "Agenda" }} />
      <MarcarVistas />
      <h1 className={styles.titulo}>Novedades</h1>
      {sigue === 0 && lista.length === 0 ? (
        <p className={styles.vacio}>
          Todavía no sigues nada. En la ficha de un lugar o de artista toca Seguir y aquí verás lo que publiquen. <Link href="/lugares">Ver lugares</Link> · <Link href="/artistas">Ver artistas</Link>
        </p>
      ) : lista.length === 0 ? (
        <p className={styles.vacio}>Nada nuevo en las últimas dos semanas. Sigues {sigue === 1 ? "1 lugar o artista" : `${sigue} lugares y artistas`}.</p>
      ) : (
        <ListaNovedades lista={lista} ahora={ahora.toISOString()} />
      )}
      <TelefonoAun llavePush={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
    </main>
  );
}
