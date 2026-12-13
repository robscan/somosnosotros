import { selloNovedadArtista } from "@/lib/novedadesArtista";
import { Chip } from "./ui/Chip";
import { etiquetaArtista, hrefArtista, textoProximaFecha, type ArtistaResumen, type Disciplina, type ProximaFecha } from "@/lib/artistas";
import BotonRenglon, { type EstadoBotonRenglon } from "./ui/BotonRenglon";
import { IconoCalendario, IconoEstrella, IconoMascara, IconoNota, IconoPincel, IconoPin, IconoPluma } from "./ui/Iconos";
import Renglon from "./ui/Renglon";
import renglonCss from "./ui/Renglon.module.css";
import styles from "./RenglonArtista.module.css";

/** Icono de lo que hace: nota (música), máscara (teatro, danza, circo), pincel (artes visuales, cine), pluma (letras). */
export function IconoDisciplina({ disciplina }: { disciplina: Disciplina }) {
  const p = { width: 15, height: 15 };
  switch (disciplina) {
    case "musica":
      return <IconoNota {...p} />;
    case "teatro":
    case "danza":
    case "circo":
      return <IconoMascara {...p} />;
    case "artes_visuales":
    case "cine":
      return <IconoPincel {...p} />;
    case "letras":
      return <IconoPluma {...p} />;
    default:
      return <IconoEstrella {...p} />;
  }
}

type Props = {
  artista: Pick<ArtistaResumen, "id" | "slug" | "nombre" | "foto" | "disciplina" | "detalle" | "tipo" | "novedad"> & { proxima?: ProximaFecha | null };
  /** Con botón, "Seguir" o "Sigues" (OL-104, bitácora 139); sin él, el renglón es un enlace simple. */
  boton?: EstadoBotonRenglon;
  /** «9 veces» (OL-473): en la hoja «Ver los N» de un lugar, cuántas veces pasó por ahí, con el calendario y en gris, donde va lo próximo. */
  veces?: string;
  /**
   * «Con eventos esta semana» y «Siguen en exposición» en Artistas (OL-528): en vez de qué hace, cuándo (el calendario en violeta: «Mañana · 6:00 pm»,
   * «Últimos días · hasta el mar 15 de dic») y qué y dónde (el pin: «Sueño de Navidad · CEART San Luis»). Si no cabe, se recorta el título del
   * evento y el lugar se ve entero.
   */
  cita?: { cuando: string; titulo: string; sitio: string };
};

/**
 * Renglón de artista (OL-057): foto redonda, nombre y, en los datos, qué hace y su próxima fecha. Uno solo para todas
 * las listas de artistas, como RenglonEvento para los eventos.
 */
export default function RenglonArtista({ artista: a, boton, veces, cita }: Props) {
  const sello = selloNovedadArtista(a.novedad);
  if (cita)
    return (
      <Renglon href={hrefArtista(a)} foto={a.foto} redonda perezosa titulo={a.nombre} accion={boton && <BotonRenglon {...boton} />}>
        <span className={renglonCss.corrido}>
          <IconoCalendario width={15} height={15} />
          <b>{cita.cuando}</b>
        </span>
        <span className={styles.donde}>
          <IconoPin width={15} height={15} />
          <span className={styles.titulo}>{cita.titulo}</span>
          <span>· {cita.sitio}</span>
        </span>
        {sello && <Chip variante="sello">{sello}</Chip>}
      </Renglon>
    );
  return (
    <Renglon href={hrefArtista(a)} foto={a.foto} redonda perezosa titulo={a.nombre} accion={boton && <BotonRenglon {...boton} />}>
      <span>
        <IconoDisciplina disciplina={a.disciplina} />
        <span>{etiquetaArtista(a)}</span>
      </span>
      {a.proxima && (
        <span>
          <IconoCalendario width={15} height={15} />
          <b>{textoProximaFecha(a.proxima)}</b>
        </span>
      )}
      {veces && (
        <span>
          <IconoCalendario width={15} height={15} />
          <span>{veces}</span>
        </span>
      )}
      {sello && <Chip variante="sello">{sello}</Chip>}
    </Renglon>
  );
}
