import { describe, expect, it } from "vitest";
import { avisoDeFinde, avisoDeResumen, contenidoPush, contenidoPushAdmin, cuerpoPush, LARGO_CUERPO, LARGO_TITULO, lotes, recortar, pendientesDeAviso, type Canales, type EventoParaAviso } from "./avisos";

// "ahora" fijo para que los textos con fecha no dependan del día en que corre la prueba.
const AHORA = new Date("2026-09-19T16:00:00Z"); // sábado 19 sep 2026, 10:00 hora de la ciudad

const evento = (extra: Partial<EventoParaAviso> = {}): EventoParaAviso => ({
  id: "evt-1",
  titulo: "Noche de jazz",
  inicio: "2026-09-27T01:00:00Z",
  fin: null,
  zona: "America/Mexico_City",
  sitio_texto: null,
  sitio_reservado: false,
  lugar: { nombre: "Casa 1100", portada: null },
  ...extra,
});

describe("lotes", () => {
  it("parte la lista en trozos del tamaño pedido", () => {
    expect(lotes([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
  it("un solo lote cuando la lista cabe entera", () => {
    expect(lotes([1, 2], 10)).toEqual([[1, 2]]);
  });
  it("lista vacía: sin lotes", () => {
    expect(lotes([], 10)).toEqual([]);
  });
});

describe("pendientesDeAviso", () => {
  const perfil = (id: string, extra: Partial<Canales> = {}): Canales => ({ id, avisos_correo: true, avisos_push: false, ...extra });

  it("deja fuera a quien no tiene ningún canal activo", () => {
    const perfiles = [perfil("a"), perfil("b", { avisos_correo: false, avisos_push: false })];
    expect(pendientesDeAviso(perfiles, new Set())).toEqual([perfil("a")]);
  });
  it("cuenta con que el push solo también basta", () => {
    const perfiles = [perfil("a", { avisos_correo: false, avisos_push: true })];
    expect(pendientesDeAviso(perfiles, new Set())).toEqual(perfiles);
  });
  it("deja fuera a quien ya está en avisos_enviados, aunque tenga canal activo", () => {
    const perfiles = [perfil("a"), perfil("b")];
    expect(pendientesDeAviso(perfiles, new Set(["a"]))).toEqual([perfil("b")]);
  });
  it("sin nadie pendiente, lista vacía", () => {
    expect(pendientesDeAviso([perfil("a")], new Set(["a"]))).toEqual([]);
  });
});

describe("contenidoPush (OL-480: la forma firmada en OL-478)", () => {
  it("evento nuevo por el lugar: título = el evento, «Nuevo en …» debajo, la fecha corta primero y la descripción", () => {
    const c = contenidoPush("nuevo_evento", evento(), "ambos", AHORA, { motivo: "lugar", descripcion: "Trío con invitados" });
    expect(c).toEqual({ titulo: "Noche de jazz", subtitulo: "Nuevo en Casa 1100", cuerpo: "sáb 26 · 7 pm · Trío con invitados",
      url: "https://somosnosotros.org/eventos/evt-1?desde=aviso&tipo=nuevo", hilo: "evento-evt-1" });
  });
  it("evento nuevo por el artista: el artista va antes que el lugar y nunca dice quién publicó", () => {
    const c = contenidoPush("nuevo_evento", evento(), "ambos", AHORA, { motivo: "artista:Luna Hermoso" });
    expect([c.subtitulo, c.cuerpo]).toEqual(["De Luna Hermoso, a quien sigues", "sáb 26 · 7 pm · Casa 1100"]);
    expect(JSON.stringify(c)).not.toMatch(/publicó/);
  });
  it("sin motivo guardado (entregas de antes): como si fuera por el lugar, con el sitio escrito a mano o reservado", () => {
    expect(contenidoPush("nuevo_evento", evento({ lugar: null, sitio_texto: "Plaza de armas" }), "ambos", AHORA).subtitulo).toBe("Nuevo en Plaza de armas");
    const reservado = contenidoPush("nuevo_evento", evento({ lugar: null, sitio_texto: "Plaza", sitio_reservado: true }), "ambos", AHORA);
    expect(reservado.subtitulo).toBe("Nuevo en Plaza · sitio reservado");
    expect(reservado.cuerpo).toBe("sáb 26 · 7 pm");
  });
  it("lo de última hora (empieza en menos de 24 horas) dice «Hoy a las…», con mayúscula al abrir el cuerpo", () => {
    expect(contenidoPush("nuevo_evento", evento({ inicio: "2026-09-20T03:00:00Z" }), "ambos", AHORA, { motivo: "lugar" }).cuerpo).toBe("Hoy a las 9 pm");
  });
  it("recordatorio: «Hoy a las 7 pm» o «Mañana a las 8 am» de subtítulo, en la zona del evento; el lugar y su dirección en el cuerpo", () => {
    const hoy = contenidoPush("recordatorio", evento({ inicio: "2026-09-20T01:00:00Z" }), "ambos", AHORA, { direccion: "Villerías 2, Centro" });
    expect([hoy.titulo, hoy.subtitulo, hoy.cuerpo]).toEqual(["Noche de jazz", "Hoy a las 7 pm", "Casa 1100 · Villerías 2, Centro"]);
    expect(hoy.url).toBe("https://somosnosotros.org/eventos/evt-1?desde=aviso&tipo=recordatorio");
    expect(contenidoPush("recordatorio", evento({ inicio: "2026-09-20T14:00:00Z" }), "ambos", AHORA).subtitulo).toBe("Mañana a las 8 am");
    expect(contenidoPush("recordatorio", evento({ inicio: "2026-09-19T19:00:00Z" }), "ambos", AHORA).subtitulo).toBe("Hoy a la 1 pm");
    // El mismo instante en Madrid es la 1:00 del domingo: mañana allá.
    expect(contenidoPush("recordatorio", evento({ inicio: "2026-09-19T23:00:00Z", zona: "Europe/Madrid" }), "ambos", AHORA).subtitulo).toBe("Mañana a la 1 am");
    // Con sitio reservado, solo el nombre: la dirección nunca viaja en el aviso.
    const reservado = contenidoPush("recordatorio", evento({ inicio: "2026-09-20T01:00:00Z", lugar: null, sitio_texto: "Casa de Ana", sitio_reservado: true }), "ambos", AHORA, { direccion: "Calle secreta 1" });
    expect(reservado.cuerpo).toBe("Casa de Ana · sitio reservado");
  });
  it("cambio: «Nueva fecha: …», «Nuevo lugar: …» o «Nueva fecha y lugar», y el «mañana» en minúscula a media frase (adiós «Ahora es Mañana»)", () => {
    expect([contenidoPush("cambio", evento(), "cuando", AHORA).subtitulo, contenidoPush("cambio", evento(), "cuando", AHORA).cuerpo]).toEqual(["Nueva fecha: sáb 26 · 7 pm", "Casa 1100"]);
    expect([contenidoPush("cambio", evento(), "donde", AHORA).subtitulo, contenidoPush("cambio", evento(), "donde", AHORA).cuerpo]).toEqual(["Nuevo lugar: Casa 1100", "sáb 26 · 7 pm"]);
    expect([contenidoPush("cambio", evento(), "ambos", AHORA).subtitulo, contenidoPush("cambio", evento(), "ambos", AHORA).cuerpo]).toEqual(["Nueva fecha y lugar", "sáb 26 · 7 pm · Casa 1100"]);
    const pronto = contenidoPush("cambio", evento({ inicio: "2026-09-20T14:00:00Z" }), "cuando", AHORA);
    expect(pronto.subtitulo).toBe("Nueva fecha: mañana a las 8 am");
    expect(JSON.stringify(pronto)).not.toMatch(/ Mañana/);
    expect(pronto.url.endsWith("tipo=cambio")).toBe(true);
  });
  it("cancelación (su texto queda listo para la fase 4): «Se canceló» y cuándo era", () => {
    const c = contenidoPush("cancelado", evento(), "ambos", AHORA);
    expect([c.subtitulo, c.cuerpo, c.url.endsWith("tipo=cancelado")]).toEqual(["Se canceló", "Era el sáb 26 · 7 pm en Casa 1100.", true]);
  });
  it("lejos (dos semanas o más), con el mes; lo que dura varios días, sus días", () => {
    expect(contenidoPush("nuevo_evento", evento({ inicio: "2026-11-14T02:00:00Z" }), "ambos", AHORA).cuerpo).toBe("vie 13 de nov · 8 pm");
    expect(contenidoPush("nuevo_evento", evento({ inicio: "2026-09-25T17:00:00Z", fin: "2026-09-28T05:59:00Z" }), "ambos", AHORA).cuerpo).toBe("del vie 25 al dom 27");
  });
  it("nombres largos: título ≤ 40 y cuerpo ≤ 110, cortados por palabra con «…»; la razón se queda entera y se corta el nombre", () => {
    const largo = evento({ titulo: "Festival Internacional de Danza Contemporánea Lila López: función de clausura",
      lugar: { nombre: "Centro de las Artes de San Luis Potosí Centenario", portada: null } });
    const descripcion = "Gala de clausura con compañías de México, Argentina y España en el foro principal del Centro de las Artes, con entrada libre hasta llenar";
    const c = contenidoPush("nuevo_evento", largo, "ambos", AHORA, { motivo: "lugar", descripcion });
    expect(c.titulo).toBe("Festival Internacional de Danza…");
    expect(c.subtitulo).toBe("Nuevo en Centro de las Artes de San…");
    expect(c.cuerpo.startsWith("sáb 26 · 7 pm · Gala de clausura")).toBe(true);
    expect(c.cuerpo.endsWith("…")).toBe(true);
    for (const t of [c.titulo, c.subtitulo]) expect(t.length).toBeLessThanOrEqual(LARGO_TITULO);
    expect(c.cuerpo.length).toBeLessThanOrEqual(LARGO_CUERPO);
    // Corte limpio: nunca a media palabra (lo de antes del «…» es una palabra entera de la descripción).
    expect(descripcion.includes(`${c.cuerpo.slice("sáb 26 · 7 pm · ".length, -1)} `)).toBe(true);
    const artista = contenidoPush("nuevo_evento", largo, "ambos", AHORA, { motivo: "artista:Orquesta Sinfónica del Estado de San Luis Potosí" });
    expect(artista.subtitulo).toBe("De Orquesta Sinfónica…, a quien sigues");
    const web = cuerpoPush(c, "web", "job-1");
    expect(web.cuerpo.length).toBeLessThanOrEqual(LARGO_CUERPO);
    expect(web.cuerpo.startsWith("Nuevo en Centro de las Artes de San… · sáb 26 · 7 pm · ")).toBe(true);
  });
});

describe("recortar", () => {
  it("lo que cabe, tal cual; lo que no, por la última palabra entera, sin «·» colgando", () => {
    expect(recortar("Noche de jazz", 40)).toBe("Noche de jazz");
    expect(recortar("uno dos tres cuatro", 12)).toBe("uno dos…");
    expect(recortar("Casa 1100 · Villerías", 12)).toBe("Casa 1100…");
    expect(recortar("Supercalifragilístico", 10)).toBe("Supercali…");
    expect(recortar("  dos   espacios  ", 40)).toBe("dos espacios");
  });
});

describe("cuerpoPush (OL-480): un cuerpo para la app y otro para la web", () => {
  const forma = contenidoPush("nuevo_evento", evento(), "ambos", AHORA, { motivo: "artista:Luna Hermoso" });
  it("app: subtítulo aparte, hilo del evento y el tag del trabajo (un reintento no sale dos veces)", () => {
    expect(cuerpoPush(forma, "app", "job-1")).toEqual({ titulo: "Noche de jazz", subtitulo: "De Luna Hermoso, a quien sigues", cuerpo: "sáb 26 · 7 pm · Casa 1100",
      url: "https://somosnosotros.org/eventos/evt-1?desde=aviso&tipo=nuevo", tag: "aviso-job-1", hilo: "evento-evt-1" });
  });
  it("web: sin subtítulo, la razón abre el cuerpo, el mismo título y el tag es el hilo del evento", () => {
    expect(cuerpoPush(forma, "web", "job-1")).toEqual({ titulo: "Noche de jazz", cuerpo: "De Luna Hermoso, a quien sigues · sáb 26 · 7 pm · Casa 1100",
      url: "https://somosnosotros.org/eventos/evt-1?desde=aviso&tipo=nuevo", tag: "evento-evt-1", aviso: "job-1" });
  });
});

describe("contenidoPushAdmin (OL-115)", () => {
  it("un solo motivo: dice cuál, sin numero", () => {
    expect(contenidoPushAdmin({ reclamo_ficha: 1 })).toEqual({ titulo: "Administración", cuerpo: "Alguien reclamó una ficha", url: "/admin" });
    expect(contenidoPushAdmin({ registro: 1 })).toEqual({ titulo: "Administración", cuerpo: "Alguien se registró", url: "/admin" });
    expect(contenidoPushAdmin({ nuevo_evento: 1 }).cuerpo).toBe("Se publicó un evento nuevo");
    expect(contenidoPushAdmin({ nuevo_lugar: 1 }).cuerpo).toBe("Se publicó un lugar nuevo");
    expect(contenidoPushAdmin({ nuevo_artista: 1 }).cuerpo).toBe("Se publicó una ficha de artista nueva");
    expect(contenidoPushAdmin({ reporte: 1 }).cuerpo).toBe("Alguien envió un reporte");
    // OL-467: tu cartel a un evento que ya estaba.
    expect(contenidoPushAdmin({ cartel_puesto: 1 }).cuerpo).toBe("Alguien le puso cartel a un evento");
  });
  it("agrupado: dice cuántas cosas, nunca un nombre ni un motivo suelto", () => {
    expect(contenidoPushAdmin({ registro: 3, reclamo_ficha: 2 }).cuerpo).toBe("5 cosas por revisar");
    expect(contenidoPushAdmin({ nuevo_evento: 2 }).cuerpo).toBe("2 cosas por revisar");
  });
  it("siempre abre /admin, sin ids ni datos personales en el cuerpo", () => {
    const c = contenidoPushAdmin({ registro: 1 });
    expect(c.url).toBe("/admin");
    expect(c.cuerpo).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/); // sin uuid colado
  });
});

describe("OL-547: el aviso «Tu fin de semana»", () => {
  const plan = (prefijo: string, titulo: string) => ({ evento_id: titulo, titulo, inicio: "2026-10-10T02:00:00Z", dia: "2026-10-09", prefijo, motivo: null, razon: "destacado" as const });
  const ejemplo = { ciudad: "san-luis-potosi", planes: [plan("Vie", "Cine de barrio: ciclo Fellini"), plan("Sáb", "Delirium Pollum, clown y circo para toda la familia"), plan("Expo nueva", "Reflejo atemporal: pintura y grabado contemporáneo")] };
  it("en iPhone: el primero de subtítulo y los otros dos en el cuerpo, cada uno en su renglón", () => {
    const a = avisoDeFinde(ejemplo, "app", "j1");
    expect([a.titulo, a.subtitulo, a.cuerpo]).toEqual(["Tu fin de semana", "Vie · Cine de barrio: ciclo Fellini", "Sáb · Delirium Pollum, clown y circo…\nExpo nueva · Reflejo atemporal: pintura…"]);
    expect([a.tag, a.hilo]).toEqual(["aviso-j1", "fin-de-semana"]);
  });
  it("en Android y en la web, sin subtítulo: los tres en el cuerpo", () => {
    const w = avisoDeFinde(ejemplo, "web", "j1");
    expect(w.subtitulo).toBeUndefined();
    expect([w.titulo, w.cuerpo]).toEqual(["Tu fin de semana", "Vie · Cine de barrio: ciclo Fellini\nSáb · Delirium Pollum, clown y…\nExpo nueva · Reflejo atemporal…"]);
    expect([w.tag, w.aviso]).toEqual(["fin-de-semana", "j1"]);
  });
  it("con títulos muy largos cabe en 40 y 110 y siempre salen los tres renglones", () => {
    const largo = { ciudad: "x", planes: ["Vie", "Últimos días", "Expo nueva"].map((p) => plan(p, "Palabras y más palabras que no caben de ninguna manera ".repeat(4))) };
    const a = avisoDeFinde(largo, "app", "j"), w = avisoDeFinde(largo, "web", "j");
    expect(a.subtitulo!.length).toBeLessThanOrEqual(LARGO_TITULO);
    expect(a.cuerpo.split("\n")).toHaveLength(2);
    expect(w.cuerpo.split("\n")).toHaveLength(3);
    for (const t of [a.cuerpo, w.cuerpo]) {
      expect(t.length).toBeLessThanOrEqual(LARGO_CUERPO);
      for (const l of t.split("\n")) expect(l).toMatch(/ (Palabras|más|palabras|que|no|y)…$/);
    }
  });
  it("abre Inicio en su ciudad con esos tres, y dice de qué aviso viene", () => {
    expect(avisoDeFinde(ejemplo, "app", "j").url).toBe("https://somosnosotros.org/?ciudad=san-luis-potosi&ver=tu-fin-de-semana&desde=aviso&tipo=fin_de_semana");
  });
});

describe("OL-549: el aviso de lo nuevo de lo que sigues", () => {
  // Lunes 5 de octubre de 2026, 9 am del centro de México.
  const LUNES = new Date("2026-10-05T15:00:00Z");
  const danzon = evento({ id: "danzon", titulo: "Noche de danzón", inicio: "2026-10-10T02:00:00Z", lugar: { nombre: "Teatro de la Paz", portada: null } });
  const resumen = (primero: EventoParaAviso & { descripcion?: string | null }, cuantos: number, motivo = "lugar:Teatro de la Paz") =>
    ({ eventos: Array.from({ length: cuantos }, (_, i) => ({ id: String(i), titulo: `Evento ${i}`, inicio: primero.inicio })), primero: { evento: primero, motivo } });
  it("varios: cuántos son, el que empieza antes y cuántos más; abre Novedades", () => {
    const a = avisoDeResumen(resumen(danzon, 3), "app", "j1", LUNES), w = avisoDeResumen(resumen(danzon, 3), "web", "j1", LUNES);
    for (const x of [a, w]) expect([x.titulo, x.cuerpo, x.url, x.subtitulo || null]).toEqual(["3 nuevos de lo que sigues", "Noche de danzón · Teatro de la Paz · vie 9 · 8 pm, y 2 más",
      "https://somosnosotros.org/novedades?desde=aviso&tipo=resumen", null]);
    expect([a.tag, a.hilo, w.tag, w.aviso]).toEqual(["aviso-j1", "lo-nuevo", "lo-nuevo", "j1"]);
    expect(avisoDeResumen(resumen(danzon, 2), "app", "j1", LUNES).cuerpo).toMatch(/, y 1 más$/);
  });
  it("uno solo: el aviso de ese evento, como siempre, con su razón y la descripción", () => {
    const uno = { ...danzon, descripcion: "Baile de salón con orquesta" };
    const a = avisoDeResumen(resumen(uno, 1), "app", "j1", LUNES);
    expect(a).toEqual({ titulo: "Noche de danzón", subtitulo: "Nuevo en Teatro de la Paz", cuerpo: "vie 9 · 8 pm · Baile de salón con orquesta",
      url: "https://somosnosotros.org/eventos/danzon?desde=aviso&tipo=nuevo", tag: "aviso-j1", hilo: "evento-danzon" });
    expect(avisoDeResumen(resumen(uno, 1, "artista:Luna Hermoso"), "app", "j1", LUNES)).toMatchObject({ subtitulo: "De Luna Hermoso, a quien sigues", cuerpo: "vie 9 · 8 pm · Teatro de la Paz" });
    // Un festival sin lugar propio que le toca por el lugar de un acto dice ese lugar; un nombre con dos puntos sale entero.
    expect(avisoDeResumen(resumen({ ...uno, lugar: null, sitio_texto: "Varias sedes" }, 1), "app", "j1", LUNES).subtitulo).toBe("Nuevo en Teatro de la Paz");
    expect(avisoDeResumen(resumen(uno, 1, "lugar:Foro: la nave"), "app", "j1", LUNES).subtitulo).toBe("Nuevo en Foro: la nave");
  });
  it("lo que ya abrió dice hasta cuándo; lo de hoy, «hoy a las…» a media frase", () => {
    const expo = evento({ ...danzon, titulo: "Reflejo atemporal", inicio: "2026-10-01T06:00:00Z", fin: "2026-10-19T05:59:00Z" });
    expect(avisoDeResumen(resumen(expo, 4), "app", "j", LUNES).cuerpo).toBe("Reflejo atemporal · Teatro de la Paz · hasta el dom 18, y 3 más");
    expect(avisoDeResumen(resumen({ ...danzon, inicio: "2026-10-06T02:00:00Z" }, 2), "app", "j", LUNES).cuerpo).toBe("Noche de danzón · Teatro de la Paz · hoy a las 8 pm, y 1 más");
  });
  it("nombres largos: el del primero a 34 letras, el lugar cede y la fecha y cuántos más salen enteros, siempre en 110", () => {
    const largo = { titulo: "Festival Internacional de Danza Contemporánea Lila López: función de clausura", lugar: { nombre: "Centro de las Artes de San Luis Potosí Centenario, Teatro Polivalente", portada: null } };
    const a = avisoDeResumen(resumen(evento({ ...danzon, ...largo }), 12), "app", "j", LUNES);
    expect(a.cuerpo).toBe("Festival Internacional de Danza… · Centro de las Artes de San Luis Potosí… · vie 9 · 8 pm, y 11 más");
    // Lo más largo que puede ser: de un año a otro, cien nuevos y ningún espacio donde cortar.
    const peor = evento({ ...danzon, titulo: "a".repeat(120), inicio: "2027-12-18T06:00:00Z", fin: "2028-01-31T05:59:00Z", lugar: { nombre: "b".repeat(120), portada: null } });
    for (const x of [a, avisoDeResumen(resumen(peor, 101), "app", "j", LUNES), avisoDeResumen(resumen(peor, 101), "web", "j", LUNES)]) {
      expect(x.titulo.length).toBeLessThanOrEqual(LARGO_TITULO);
      expect(x.cuerpo.length).toBeLessThanOrEqual(LARGO_CUERPO);
      expect(x.cuerpo.split(" · ")[0].length).toBeLessThanOrEqual(34);
    }
    expect(avisoDeResumen(resumen(peor, 101), "web", "j", LUNES).cuerpo).toMatch(/^a{33}… · b+… · del .+ al .+, y 100 más$/);
  });
});
