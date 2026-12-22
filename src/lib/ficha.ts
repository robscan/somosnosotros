import { cuandoVariosDias, diaLocal, esUnaNoche, fechaCortaDeFicha, horaCorta, rangoCorto, ZONA_INICIAL } from "./fechas";

/**
 * Los textos de los tres números de una ficha (docs/rediseno/50, P6; `ui/Kpi`): el día y la hora de un evento, la distancia a un
 * lugar y cuántos próximos hay; y la meta del sitio de un evento, con su distancia (P8). Puros, para probarlos sin pintar nada.
 */

/**
 * Cuándo es un evento: el día («vie 2 oct»; con su año si no es el actual, «vie 29 oct 2027», OL-541) y, aparte, la hora en que empieza («7:00 pm»), porque el número no lleva la palabra
 * «Fecha»: el día ya dice que lo es. Si dura varios días, los días dicen hasta cuándo y la hora es el horario de cada día
 * («Del 2 al 4 de oct» y «8:00–9:00 pm», OL-309). Una noche que acaba de madrugada es un día (OL-418): «sáb 17 oct» y la hora en que
 * empieza, como cualquier evento de un día, nunca «sáb 17 oct – dom 18 oct». Su rango («8:00 pm–2:00 am») no cabe en la etiqueta de un tercio
 * de ancho (se cortaba con «…» a 390 px): lo dicen la línea bajo el título, las listas, «Revisa» y los avisos.
 */
export function kpiCuando(inicio: string, fin: string | null, zona: string = ZONA_INICIAL, ahora: Date = new Date()): { dia: string; hora: string } {
  const varios = cuandoVariosDias(inicio, fin, ahora, zona);
  if (varios) return { dia: varios.dias, hora: varios.horas };
  const dia = fechaCortaDeFicha(inicio, ahora, zona);
  if (esUnaNoche(inicio, fin, zona)) return { dia, hora: horaCorta(inicio, zona) };
  const otroDia = fin !== null && diaLocal(new Date(fin), zona) !== diaLocal(new Date(inicio), zona);
  return { dia: otroDia ? `${dia} – ${fechaCortaDeFicha(fin, ahora, zona)}` : dia, hora: horaCorta(inicio, zona) };
}

/**
 * Cuándo es un evento con horario por día (OL-311): los días dicen hasta cuándo y, donde va la hora, «Por día» (más largo no cabe en una tarjeta de un tercio de ancho a 320 px: se corta con puntos suspensivos); las horas de cada
 * día van en la lista de debajo (`listaDeSesiones`).
 */
export function kpiCuandoPorDia(inicio: string, fin: string, zona: string = ZONA_INICIAL, ahora: Date = new Date()): { dia: string; hora: string } {
  return { dia: rangoCorto(diaLocal(new Date(inicio), zona), diaLocal(new Date(fin), zona), diaLocal(ahora, zona)), hora: "Por día" };
}

/** La distancia en línea recta a un lugar: «550 m» hasta el kilómetro, después «1,4 km» y, de 10 en adelante, sin decimales. */
export function kpiDistancia(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${km < 10 ? km.toFixed(1).replace(".", ",").replace(",0", "") : Math.round(km)} km`;
}

/** La meta del renglón de un sitio: su dirección y, si ya se sabe a cuánto está de quien mira, la distancia al final («Av. Manuel Nava 101 · 3,2 km»). */
export function metaSitio(direccion: string | null, km: number | null): string {
  return [direccion, km === null ? null : kpiDistancia(km)].filter(Boolean).join(" · ");
}

/** Cuántos eventos (o fechas, con `femenino`) vienen: «Ninguno», «1 próximo», «3 próximos». */
export function kpiProximos(cuantos: number, femenino = false): string {
  if (cuantos === 0) return femenino ? "Ninguna" : "Ninguno";
  const proximo = femenino ? "próxima" : "próximo";
  return cuantos === 1 ? `1 ${proximo}` : `${cuantos} ${proximo}s`;
}
