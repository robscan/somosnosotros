import { zonaSegura } from "../fechas";
import { plural } from "../historialFichas";
import { MARCA } from "../marca";
import { anioDe, type ResumenTuAnio } from "../tuAnio";
import { cejaLugar, DOMINIO, POR_TIPO_LUGAR } from "./destacado";
import { conCreditoDeFoto, CUENTA_INSTAGRAM, hashtag } from "./texto";

/**
 * La felicitación de «Tu año» de un lugar que publica la cuenta de la marca (OL-524; plantilla de la bitácora 558, «La felicitación»). Puro: lo
 * usan la hoja «Publicar en Instagram» de la pantalla «Tu año» (para enseñarlo y dejarlo editar) y el trabajador de la cola (para publicarlo con
 * los números del día en que sale). Lo prueba `tuAnio.test.ts`.
 *
 *   Felicidades, Teatro de la Paz (@teatrodelapazslp).
 *
 *   Tu 2026 en Somos Nosotrxs: 59 eventos con 34 artistas.
 *   Quien más pasó: Orquesta Sinfónica de San Luis Potosí, 20 veces.
 *
 *   Gracias por abrir la puerta este año.
 *
 *   Foro · San Luis Potosí
 *   Lee su ficha en somosnosotrxs.org/lugares/teatro-de-la-paz (enlace en la bio).
 *
 *   Contamos los eventos que pasaron por nuestra agenda del 5 de febrero al 7 de diciembre.
 *
 *   Sigue a @smsnstrsapp para conocer más lugares de tu ciudad.
 *
 *   #SanLuisPotosi #Tu2026 #EspaciosCulturales #Foro #SomosNosotrxs
 *
 * Sin cuenta (o si la administración la quitó), el paréntesis no sale; sin artistas, «con N artistas» no sale; el renglón de «lo más» sale solo
 * si la imagen lo tiene. Si la portada lleva crédito (OL-491) y es la foto de la imagen, «Foto: …» va tras «Lee su ficha…».
 */

/** Lo que el texto necesita, ya como se dice: lo arma el servidor (`datosDelTexto`) y viaja tal cual al teléfono. */
export type TuAnioEnTexto = {
  nombre: string;
  slug: string;
  tipo: string;
  detalle?: string | null;
  ciudad: string;
  /** Su cuenta de Instagram, sin arroba; null si la ficha no la tiene. */
  cuenta: string | null;
  /** El crédito de su portada, si es la foto de la imagen y no es de la ficha. */
  credito?: string | null;
  /** «2026». */
  anio: string;
  eventos: number;
  artistas: number;
  mas: ResumenTuAnio["mas"];
  /** «5 de febrero» (su primer evento del año) y «7 de diciembre» (el día en que sale). */
  desde: string;
  hasta: string;
};

/** «El mes más movido: Octubre» se dice en minúscula dentro de la oración; un nombre propio no se toca. */
const loMas = (m: NonNullable<ResumenTuAnio["mas"]>): string => {
  const quien = /^El mes/.test(m.que) ? m.quien.toLocaleLowerCase("es-MX") : m.quien;
  return `${m.que}: ${quien}${m.cuantas ? `, ${m.cuantas}` : ""}.`;
};

/** El texto de la felicitación; sin la cuenta del lugar si la administración la quitó (`quitadas`). */
export function textoTuAnio(d: TuAnioEnTexto, quitadas: readonly string[] = []): string {
  const cuenta = d.cuenta && !quitadas.includes(d.cuenta) ? d.cuenta : null;
  const cifras = `${plural(d.eventos, "evento", "eventos")}${d.artistas > 0 ? ` con ${plural(d.artistas, "artista", "artistas")}` : ""}`;
  const tipo = POR_TIPO_LUGAR[d.tipo];
  const etiquetas = [hashtag(d.ciudad), `#Tu${d.anio}`, "#EspaciosCulturales", tipo ? `#${tipo}` : null, "#SomosNosotrxs"].filter(Boolean);
  const periodo = d.desde === d.hasta ? `hasta el ${d.hasta}` : `del ${d.desde} al ${d.hasta}`;
  const texto = [
    `Felicidades, ${d.nombre}${cuenta ? ` (@${cuenta})` : ""}.`,
    [`Tu ${d.anio} en ${MARCA}: ${cifras}.`, ...(d.mas ? [loMas(d.mas)] : [])].join("\n"),
    "Gracias por abrir la puerta este año.",
    [`${cejaLugar(d)} · ${d.ciudad}`, `Lee su ficha en ${DOMINIO}/lugares/${d.slug} (enlace en la bio).`].join("\n"),
    `Contamos los eventos que pasaron por nuestra agenda ${periodo}.`,
    `Sigue a @${CUENTA_INSTAGRAM} para conocer más lugares de tu ciudad.`,
    etiquetas.join(" "),
  ].join("\n\n");
  return conCreditoDeFoto(texto, d.credito ?? null);
}

/** «5 de febrero»: el día y el mes entero, en la zona del lugar. */
const diaYMes = (cuando: string | Date, zona: string): string =>
  new Intl.DateTimeFormat("es-MX", { timeZone: zonaSegura(zona), day: "numeric", month: "long" }).format(typeof cuando === "string" ? new Date(cuando) : cuando);

/** Lo del lugar que el texto dice tal cual. */
export type LugarDelTexto = Pick<TuAnioEnTexto, "nombre" | "slug" | "tipo" | "detalle" | "ciudad" | "cuenta" | "credito">;

/**
 * Lo que el texto necesita, sacado de lo que pinta la imagen (`resumirTuAnio` del lugar: el número grande, su chico «artistas» y «lo más»), con
 * el periodo en días enteros: del primer evento del año (`primero`, ISO) al día en que sale (`ahora`), en la zona del lugar.
 */
export function datosDelTexto(l: LugarDelTexto, r: ResumenTuAnio, primero: string | null, ahora: Date, zona: string): TuAnioEnTexto {
  const hasta = diaYMes(ahora, zona);
  return {
    ...l,
    anio: anioDe(ahora, zona),
    eventos: r.protagonista.n,
    artistas: r.secundarios.find((s) => /^artistas?$/.test(s.palabra))?.n ?? 0,
    mas: r.mas,
    desde: primero ? diaYMes(primero, zona) : hasta,
    hasta,
  };
}
