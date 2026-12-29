"use client";

import Link from "next/link";
import { useState } from "react";
import { useMemoriaPantalla } from "@/components/MemoriaPantalla";
import { IconoCalendarioMas, IconoCamara, IconoCampana, IconoPersonas, IconoReloj } from "@/components/ui/Iconos";
import { hrefEvento } from "@/lib/eventos";
import { agruparNovedades, type Novedad } from "@/lib/novedades";
import styles from "./novedades.module.css";

/** Lo que dura una visita: quien abre una novedad y vuelve encuentra las demás donde estaban. */
const VISITA_MS = 30 * 60_000;

/**
 * Los renglones de Novedades. Abrirla apaga el punto de la campana (`MarcarVistas`) y con eso se vuelve a pintar ya sin nada por ver: lo que era nuevo al
 * abrir conserva su sitio y su punto mientras dura la visita, también al volver de una ficha (OL-549: el aviso dice «3 nuevos», y aquí siguen esos tres).
 */
export default function ListaNovedades({ lista, ahora }: { lista: Novedad[]; ahora: string }) {
  const [visita, setVisita] = useState(() => ({ nuevas: lista.filter((n) => n.nueva).map((n) => n.clave), desde: ahora }));
  useMemoriaPantalla(null, visita, (antes) => {
    if (Date.parse(ahora) - Date.parse(antes.desde) < VISITA_MS) setVisita({ nuevas: [...new Set([...antes.nuevas, ...visita.nuevas])], desde: antes.desde });
  });
  const grupos = agruparNovedades(lista.map((n) => ({ ...n, nueva: n.nueva || visita.nuevas.includes(n.clave) })), new Date(ahora));
  return grupos.map((g) => (
    <section key={g.clave} className={styles.grupo} aria-label={g.titulo}>
      <h2>{g.titulo}</h2>
      <ul className={styles.lista}>
        {g.novedades.map((n) => (
          <li key={n.clave}>
            <Link href={n.href ?? hrefEvento({ id: n.eventoId, slug: n.eventoSlug })} className={`${styles.novedad} ${n.nueva ? styles.nueva : ""}`}>
              {n.tipo === "nuevo" ? <IconoCalendarioMas width={22} height={22} /> : n.tipo === "cambio" ? <IconoReloj width={22} height={22} /> : n.tipo === "hoy" ? <IconoCampana width={22} height={22} /> : n.tipo === "material" ? <IconoCamara width={22} height={22} /> : <IconoPersonas width={22} height={22} />}
              <span className={styles.que}>{n.que}</span>
              <span className={styles.evento}>{n.titulo}</span>
              <span className={styles.cuando}>{n.cuando}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  ));
}
