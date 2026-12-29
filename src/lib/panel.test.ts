import { describe, expect, it } from "vitest";
import { MARCA } from "./marca";
import {
  accionDe,
  indicadorAvisos,
  leerAvisos,
  textoDejar,
  cuandoPaso,
  datosPersona,
  embudoComunidad,
  detalleArtista,
  detalleEvento,
  detalleLugar,
  detallePersona,
  estadoRol,
  haceUnaSemana,
  enDosLineas,
  hrefLista,
  indicadores,
  indicadoresAportes,
  indicadoresFichas,
  indicadoresHoja,
  indicadoresPortada,
  leerAportes,
  leerComparado,
  leerFichas,
  leerLista,
  nombradoPor,
  notaFichas,
  notaSemana,
  opcionesDeLista,
  PAGINA_PANEL,
  puestosDeLista,
  quePide,
  renglonesGestionar,
  serieSemanal,
  sinFiltroDe,
  textoAvisos,
  textoCambio,
  textoCodigoRol,
  textoHecho,
  textoOcultar,
  textoPendientes,
  trazoTendencia,
  ultimaVez,
  vacioDe,
  type Ahora,
  type Aportes,
  type FichasVinculadas,
  type Foto,
  type Gestionar,
  type Pendiente,
  type PersonaFicha,
  type PersonaFila,
} from "./panel";

// "ahora": miércoles 16 sep 2026, 20:00 hora de la ciudad (17 sep 02:00Z)
const AHORA = new Date("2026-09-17T02:00:00Z");
const HOY = "2026-09-16";
const YO = "yo";

const ahora = (cambios: Partial<Ahora> = {}): Ahora => ({
  activas: 3,
  cuentas: 4,
  coincidencias: 0,
  eventos_semana: 36,
  lugares_con_fecha: 17,
  lugares: 58,
  comunidad: 0,
  proximos: 85,
  comunidad_nuevos: 0,
  desglose: { abrieron: 3, voy: 0, siguieron: 1, publicaron: 0, nuevas: 4, con_2: 0, con_3_a_5: 0, con_6_o_mas: 0, mayor: null, personas_que_publican: 0 },
  ...cambios,
});
const gestionar: Gestionar = { personas: 5, personas_nuevas: 4, nunca_entraron: 1, correo_con_problema: 0, lugares: 58, lugares_sin_fecha: 41, lugares_ocultos: 1, lugares_privados: 0, eventos: 85, eventos_sin_imagen: 70, artistas: 522, artistas_ocultos: 0, artistas_llevados: 1, invitaciones: 15 };
const foto = (dia: string, activas: number): Foto => ({ dia, activas, coincidencias: 0, eventos_semana: 30, comunidad: 0 });

const pendiente = (cambios: Partial<Pendiente> = {}): Pendiente => ({ id: "r", tipo: "lugar", objeto_id: "l", motivo: "no_cultural", detalle: "Es un bar", creado_en: "2026-09-15T22:36:00Z", creado_por: "ana", autor: "Ana Pérez", objeto: "Foro Escénico La Lonja", objeto_visible: true, lecturas: null, publicados: null, ...cambios });

const fila = (cambios: Partial<PersonaFila> = {}): PersonaFila => ({ id: "p", nombre: "Luis Rangel", foto: null, rol: "usuario", reservado: false, creado_en: "2026-09-13T20:00:00Z", confirmado: true, ultima_entrada: "2026-09-14T18:00:00Z", visto: HOY, correo_oculto: "lu…@gmail.com", va_a: 3, sigue: 4, publico: 0, lleva: "Colectivo Barro", lleva_n: 1, total: 1, ...cambios });

const ficha = (cambios: Partial<PersonaFicha> = {}): PersonaFicha => ({
  id: "luis",
  nombre: "Luis Rangel",
  foto: null,
  colonia: "Tequisquiapan",
  reservado: false,
  rol: "usuario",
  creado_en: "2026-09-13T20:00:00Z",
  correo_oculto: "lu…@gmail.com",
  confirmado: true,
  ultima_entrada: "2026-09-14T18:00:00Z",
  visto: HOY,
  avisos_correo: false,
  avisos_correo_motivo: null,
  telefonos: 2,
  va_a: 3,
  le_interesa: 1,
  sigue_lugares: 4,
  sigue_artistas: 2,
  publico_lugares: 0,
  publico_eventos: 0,
  publico_artistas: 0,
  lleva: [{ tipo: "artista", id: "barro", nombre: "Colectivo Barro" }],
  reclamos: 1,
  reportes: 0,
  pendientes: 0,
  de_origen: false,
  es_yo: false,
  puedo_cambiar_rol: true,
  administradores: 1,
  cambio_rol: null,
  ...cambios,
});

describe("indicadores", () => {
  it("la primera semana no inventa comparación ni tendencia", () => {
    const lista = indicadores({ ahora: ahora(), historia: [], gestionar }, HOY);
    expect(lista.map((i) => [i.nombre, i.valor, i.base])).toEqual([
      ["Personas activas", 3, "de 4 cuentas, sin administradores"],
      ["Coincidencias", 0, "eventos con 2 o más que van, de 36"],
      ["Agenda de la semana", 36, "eventos · 17 de 58 lugares con fecha"],
      ["Publica la comunidad", 0, "de 85 eventos próximos"],
    ]);
    expect(lista.slice(0, 3).every((i) => i.cambio === null && i.serie === null)).toBe(true);
    expect(lista[3].cambio).toBe("Ninguno nuevo esta semana");
    expect(notaSemana(lista)).toBe("Primera semana: aún sin comparación");
    expect(lista[1].partes).toEqual(["Aún en ningún evento de la semana van 2 o más"]);
    expect(lista[3].partes).toEqual(["Aún todo lo publica la administración"]);
  });
  it("compara con la foto de hace 7 días, o la más cercana de hasta 3 días antes", () => {
    expect(haceUnaSemana([foto("2026-09-09", 2)], "activas", HOY)).toBe(2);
    expect(haceUnaSemana([foto("2026-09-06", 1), foto("2026-09-08", 2)], "activas", HOY)).toBe(2);
    expect(haceUnaSemana([foto("2026-09-05", 2)], "activas", HOY)).toBeNull(); // 11 días: muy lejos
    expect(haceUnaSemana([foto("2026-09-12", 2)], "activas", HOY)).toBeNull(); // 4 días: no es hace una semana
    const lista = indicadores({ ahora: ahora({ activas: 38 }), historia: [foto("2026-09-09", 32)], gestionar }, HOY);
    expect(lista[0].cambio).toBe("▲ 6 más");
    expect(notaSemana(lista)).toBe("Comparado con hace una semana");
  });
  it("escribe el cambio con flecha y signo", () => {
    expect(textoCambio(38, 32)).toBe("▲ 6 más");
    expect(textoCambio(41, 45)).toBe("▼ 4 menos");
    expect(textoCambio(9, 9)).toBe("Igual que hace una semana");
  });
  it("la tendencia aparece con 4 semanas seguidas y se corta donde falta una", () => {
    const historia = [foto("2026-08-26", 5), foto("2026-09-02", 8), foto("2026-09-09", 12)];
    expect(serieSemanal(historia, "activas", 15, HOY)).toEqual([5, 8, 12, 15]);
    expect(serieSemanal(historia.slice(1), "activas", 15, HOY)).toBeNull();
    expect(serieSemanal([foto("2026-08-19", 1), foto("2026-09-02", 8), foto("2026-09-09", 12)], "activas", 15, HOY)).toBeNull();
  });
  it("el trazo de la tendencia cabe en su caja y resalta el último punto", () => {
    const t = trazoTendencia([0, 5, 10], 88, 28, 3);
    expect(t.puntos).toBe("3,25 44,14 85,3");
    expect(t.ultimo).toEqual({ x: 85, y: 3 });
    expect(trazoTendencia([4, 4, 4, 4]).puntos.split(" ").every((p) => p.endsWith(",25"))).toBe(true);
  });
  it("desglosa coincidencias y comunidad", () => {
    const lista = indicadores({ ahora: ahora({ coincidencias: 9, comunidad: 23, proximos: 97, comunidad_nuevos: 7, desglose: { ...ahora().desglose, con_2: 5, con_3_a_5: 3, con_6_o_mas: 1, mayor: { id: "e", titulo: "Jam de jazz", n: 7 }, personas_que_publican: 11 } }), historia: [], gestionar }, HOY);
    expect(lista[1].partes).toEqual(["5 con 2 personas", "3 con 3 a 5", "1 con 6 o más", "La más grande: Jam de jazz, 7 van"]);
    expect(lista[3].cambio).toBe("▲ 7 esta semana");
    expect(lista[3].partes).toEqual(["23 de 97 eventos próximos", "11 personas los publican", "7 publicados esta semana"]);
    expect(lista[1].enlace?.href).toBe("/admin/eventos?filtro=coincidencias");
  });
});

describe("gestionar", () => {
  it("cada renglón dice su total y lo que pide atención", () => {
    expect(renglonesGestionar(gestionar).map((r) => [r.titulo, r.total, r.detalle])).toEqual([
      ["Personas", 5, "4 nuevas · 1 nunca entró"],
      ["Lugares", 58, "41 sin fecha próxima · 1 oculto"],
      ["Eventos", 85, "70 sin imagen"],
      ["Artistas", 522, "1 llevado por su gente"],
    ]);
    const nada = renglonesGestionar({ ...gestionar, personas_nuevas: 0, nunca_entraron: 0, lugares_sin_fecha: 0, lugares_ocultos: 0, eventos_sin_imagen: 0, artistas_llevados: 0, invitaciones: 0 });
    expect(nada.map((r) => r.detalle)).toEqual(["Nada que atender", "Todos con fecha próxima", "Todos con imagen", "Ninguno llevado por su gente"]);
  });
  it("las invitaciones del CAPO ya no salen en Artistas: viven en «Campañas pasadas» (OL-494)", () => {
    expect(renglonesGestionar({ ...gestionar, artistas_ocultos: 4 })[3].detalle).toBe("1 llevado por su gente · 4 ocultos");
  });
  it("el renglón de Ajustes dice lo pendiente", () => {
    expect([0, 1, 2].map(textoPendientes)).toEqual(["Nada pendiente", "1 pendiente", "2 pendientes"]);
  });
});

describe("pendientes", () => {
  it("un reclamo no se lee como reporte", () => {
    expect(quePide({ motivo: "es_mio" })).toBe("Pide llevar la ficha");
    expect(quePide({ motivo: "retirar" })).toBe("Pide que se quite la ficha");
    expect(quePide({ motivo: "no_cultural" })).toBe("Reporte: no es cultural");
    expect(quePide({ motivo: "raro" })).toBe("Reporte: otra cosa");
    expect(quePide({ motivo: "mas_lecturas" })).toBe("Pide más lecturas de cartel");
  });
  it("cada tarjeta ofrece solo su acción", () => {
    expect(accionDe(pendiente())).toEqual({ decision: "ocultar", texto: "Ocultar la ficha", apagada: null });
    expect(accionDe(pendiente({ tipo: "artista", motivo: "es_mio" }))).toEqual({ decision: "pasar", texto: "Pasarle la ficha", apagada: null });
    expect(accionDe(pendiente({ tipo: "artista", motivo: "es_mio", creado_por: null }))?.apagada).toBe("La cuenta que la pidió ya no existe");
    expect(accionDe(pendiente({ tipo: "artista", motivo: "retirar" }))?.decision).toBe("ocultar");
    expect(accionDe(pendiente({ objeto: null }))).toBeNull(); // la ficha ya no existe: solo cerrar
    expect(accionDe(pendiente({ objeto_visible: false }))).toBeNull(); // ya está oculta
    expect(accionDe(pendiente({ tipo: "perfil", objeto: "Ana" }))).toBeNull();
    // Una petición de lecturas es de tipo perfil y sí tiene qué hacer: su caso va antes de esa salida.
    const peticion = pendiente({ tipo: "perfil", motivo: "mas_lecturas", objeto: "Ana", lecturas: 20, publicados: 18 });
    expect(accionDe(peticion)).toEqual({ decision: "dar_mas", texto: "Dar más", apagada: null });
    expect(accionDe({ ...peticion, creado_por: null })?.apagada).toBe("La cuenta que las pidió ya no existe");
    expect(textoDejar(peticion)).toBe("Dejarlo así");
  });
  it("lo hecho queda escrito, sin género", () => {
    expect(textoHecho(pendiente(), "ocultar")).toBe("Foro Escénico La Lonja ya no se ve");
    expect(textoHecho(pendiente({ tipo: "artista", motivo: "es_mio", objeto: "Colectivo Barro", autor: "Luis Rangel" }), "pasar")).toBe("Luis Rangel ya lleva Colectivo Barro");
    expect(textoHecho(pendiente({ tipo: "perfil", motivo: "mas_lecturas", autor: "Casa de la Cultura" }), "dar_mas")).toBe("Casa de la Cultura ya tiene 100 lecturas al mes");
    expect(textoHecho(pendiente(), "dejar")).toBe("Reporte cerrado; la ficha sigue igual");
    expect(textoHecho(pendiente({ motivo: "es_mio" }), "dejar")).toBe("Reclamo cerrado; la ficha sigue igual");
    expect(textoHecho(pendiente({ objeto: null }), "dejar")).toBe("Reporte cerrado");
  });
  it("dice cuándo llegó", () => {
    expect(cuandoPaso("2026-09-17T01:30:00Z", AHORA)).toBe("hace un momento");
    expect(cuandoPaso("2026-09-16T21:00:00Z", AHORA)).toBe("hace 5 h");
    expect(cuandoPaso("2026-09-15T22:36:00Z", AHORA)).toBe("ayer");
    expect(cuandoPaso("2026-09-13T22:36:00Z", AHORA)).toBe("dom 13 de sep");
  });
});

describe("personas", () => {
  it("la última vez, con el dato más reciente", () => {
    expect(ultimaVez({ visto: HOY, ultima_entrada: "2026-09-14T18:00:00Z" }, AHORA)).toBe("Abrió la app hoy");
    expect(ultimaVez({ visto: "2026-09-15", ultima_entrada: null }, AHORA)).toBe("Abrió la app ayer");
    expect(ultimaVez({ visto: "2026-09-11", ultima_entrada: null }, AHORA)).toBe("Abrió la app hace 5 días");
    expect(ultimaVez({ visto: "2026-08-26", ultima_entrada: null }, AHORA)).toBe("Abrió la app hace 3 semanas");
    expect(ultimaVez({ visto: null, ultima_entrada: "2026-09-13T18:00:00Z" }, AHORA)).toBe("Entró el dom 13 de sep");
    expect(ultimaVez({ visto: "2026-09-10", ultima_entrada: "2026-09-16T18:00:00Z" }, AHORA)).toBe("Entró hoy");
    expect(ultimaVez({ visto: null, ultima_entrada: null }, AHORA)).toBe("Nunca entró");
    expect(ultimaVez({ visto: HOY, ultima_entrada: null }, AHORA, true)).toBe("Abriste la app hoy");
  });
  it("el renglón dice lo más significativo", () => {
    expect(detallePersona(fila(), AHORA)).toBe("Abrió la app hoy · 3 voy · lleva Colectivo Barro");
    expect(detallePersona(fila({ visto: null, ultima_entrada: null, confirmado: false, creado_en: "2026-09-14T20:00:00Z", va_a: 0, lleva: null, lleva_n: 0 }), AHORA)).toBe("Nunca entró · alta hace 2 días · sin confirmar su correo");
    expect(detallePersona(fila({ reservado: true, va_a: 0, lleva: null }), AHORA)).toBe("Perfil reservado · abrió la app hoy");
    expect(detallePersona(fila({ lleva_n: 3, va_a: 0 }), AHORA)).toBe("Abrió la app hoy · lleva Colectivo Barro y 2 más");
    // Si se encontró por el correo, el correo oculto explica por qué salió.
    expect(detallePersona(fila({ va_a: 0, lleva: null }), AHORA, "gmail")).toBe("lu…@gmail.com · abrió la app hoy");
    expect(detallePersona(fila({ va_a: 0, lleva: null }), AHORA, "rangel")).toBe("Abrió la app hoy");
  });
  it("los avisos en palabras, con el motivo si el correo se apagó", () => {
    expect(textoAvisos({ telefonos: 2, avisos_correo: false, avisos_correo_motivo: null })).toBe("En 2 teléfonos");
    expect(textoAvisos({ telefonos: 1, avisos_correo: true, avisos_correo_motivo: null })).toBe("En el teléfono · por correo");
    expect(textoAvisos({ telefonos: 0, avisos_correo: false, avisos_correo_motivo: "rebote" })).toBe("El correo rebota");
    expect(textoAvisos({ telefonos: 0, avisos_correo: false, avisos_correo_motivo: null })).toBe("Sin avisos");
  });
  it("los datos de su ficha", () => {
    const d = datosPersona(ficha(), AHORA);
    expect(d.alta).toBe("dom 13 de sep · hace 3 días");
    // Pasadas dos semanas, la fecha una sola vez (OL-456: «lun 7 de sep · el lun 7 de sep»).
    expect(datosPersona(ficha({ creado_en: "2026-08-20T18:00:00Z" }), AHORA).alta).toBe("jue 20 de ago");
    expect(d.vaA).toBe("3 eventos próximos · 1 le interesa");
    expect(d.sigue).toBe("4 lugares · 2 artistas");
    expect(d.publico).toBe("Nada aún");
    expect(d.reportes).toBe("1 reclamo");
    expect(datosPersona(ficha({ visto: null, ultima_entrada: null, confirmado: false }), AHORA).ultimaVez).toBe("Nunca entró: no confirmó su correo");
  });
});

describe("rol", () => {
  it("hacer administrador solo a quien confirmó su correo y solo desde una cuenta de origen", () => {
    expect(estadoRol(ficha(), YO, AHORA)).toEqual({ etiqueta: "Usuario", detalle: "Publica, dice Voy y sigue", accion: "hacer" });
    expect(estadoRol(ficha({ confirmado: false }), YO, AHORA).accion).toBeNull();
    expect(estadoRol(ficha({ puedo_cambiar_rol: false }), YO, AHORA)).toEqual({ etiqueta: "Usuario", detalle: `Solo quien fundó ${MARCA} cambia el rol`, accion: null });
  });
  it("quitar, con sus guardas a la vista", () => {
    const nombrado = { rol: "admin" as const, creado_en: "2026-09-17T01:00:00Z", por: YO, por_nombre: "Oscar" };
    expect(estadoRol(ficha({ rol: "admin", administradores: 2, cambio_rol: nombrado }), YO, AHORA)).toEqual({ etiqueta: "Administrador", detalle: "Desde hoy, lo nombraste tú", accion: "quitar" });
    expect(estadoRol(ficha({ rol: "admin", administradores: 2, de_origen: true }), YO, AHORA)).toEqual({ etiqueta: "Administrador", detalle: "Desde el inicio: no se quita desde la app", accion: null });
    expect(estadoRol(ficha({ rol: "admin", administradores: 1, cambio_rol: nombrado }), YO, AHORA).detalle).toBe("Es el único administrador");
    expect(estadoRol(ficha({ rol: "admin", administradores: 2, es_yo: true, puedo_cambiar_rol: true }), YO, AHORA).accion).toBeNull();
    expect(nombradoPor({ cambio_rol: { ...nombrado, por: "otra", por_nombre: "Valeria" } }, YO, AHORA)).toBe("Desde hoy, lo nombró Valeria");
    expect(nombradoPor({ cambio_rol: { ...nombrado, por: null, por_nombre: null, creado_en: "2026-09-10T18:00:00Z" } }, YO, AHORA)).toBe("Desde hace 6 días, lo nombró una cuenta borrada");
  });
  it("la causa en palabras cuando la base no hizo el cambio", () => {
    expect(textoCodigoRol("ok")).toBeNull();
    expect(textoCodigoRol("sin_cambio")).toBeNull();
    expect(textoCodigoRol("sin_confirmar")).toBe("Aún no confirma su correo: podrás hacerlo administrador cuando entre.");
    expect(textoCodigoRol("ultimo")).toBe("Es el único administrador.");
    expect(textoCodigoRol("lo que sea")).toBe("No se pudo cambiar el rol. Intenta de nuevo.");
  });
});

describe("listas", () => {
  it("lee la URL con valores seguros", () => {
    expect(leerLista("lugares", {})).toEqual({ q: null, filtro: "todos", n: PAGINA_PANEL, ciudad: null });
    expect(leerLista("lugares", { filtro: "ocultos", q: "  foro ", n: "60" })).toEqual({ q: "foro", filtro: "ocultos", n: 60, ciudad: null });
    expect(leerLista("eventos", { filtro: "inventado", n: "abc" })).toEqual({ q: null, filtro: "proximos", n: PAGINA_PANEL, ciudad: null });
    expect(leerLista("personas", { n: "45" }).n).toBe(60);
    expect(leerLista("personas", { n: "99999" }).n).toBe(600);
  });
  it("la ciudad: la de la URL manda; sin ella, la de la sesión; «todas» la quita; «sin» solo en Personas (OL-456)", () => {
    expect(leerLista("lugares", { ciudad: "ciudad-de-mexico" }).ciudad).toBe("ciudad-de-mexico");
    expect(leerLista("lugares", {}, "oaxaca").ciudad).toBe("oaxaca");
    expect(leerLista("lugares", { ciudad: "san-luis-potosi" }, "oaxaca").ciudad).toBe("san-luis-potosi");
    expect(leerLista("lugares", { ciudad: "todas" }, "oaxaca").ciudad).toBeNull();
    expect(leerLista("personas", { ciudad: "sin" }).ciudad).toBe("sin");
    expect(leerLista("lugares", { ciudad: "sin" }).ciudad).toBeNull();
    expect(leerLista("lugares", { ciudad: "Ciudad de México" }).ciudad).toBeNull();
    expect(leerLista("lugares", { ciudad: "x".repeat(81) }).ciudad).toBeNull();
    expect(hrefLista("eventos", { filtro: "semana", ciudad: "oaxaca" })).toBe("/admin/eventos?filtro=semana&ciudad=oaxaca");
  });
  it("el detalle de un renglón, en dos líneas: lo primero y lo demás", () => {
    expect(enDosLineas("Galería · 2 fechas próximas · la lleva Marcos Ledesma")).toEqual(["Galería · 2 fechas próximas", "la lleva Marcos Ledesma"]);
    expect(enDosLineas("Museo · sin fecha próxima")).toEqual(["Museo · sin fecha próxima"]);
    expect(enDosLineas("Abrió la app hoy")).toEqual(["Abrió la app hoy"]);
  });
  it("la URL no lleva lo que vale por defecto", () => {
    expect(hrefLista("lugares", { filtro: "todos", n: PAGINA_PANEL })).toBe("/admin/lugares");
    expect(hrefLista("lugares", { filtro: "sin_fecha", q: "casa", n: 60 })).toBe("/admin/lugares?q=casa&filtro=sin_fecha&n=60");
  });
  it("el vacío dice su causa", () => {
    expect(vacioDe("lugares", "ocultos", null)).toBe("Ningún lugar oculto.");
    expect(vacioDe("personas", "todas", "rangle")).toBe("Nadie con «rangle».");
    expect(vacioDe("lugares", "todos", "lonja")).toBe("Nada con «lonja».");
  });
  it("un filtro se pone y se quita con un toque (OL-550): el de siempre no se ofrece, y el puesto lleva su salida", () => {
    expect([sinFiltroDe("lugares"), sinFiltroDe("eventos"), sinFiltroDe("personas")]).toEqual(["todos", "proximos", "todas"]);
    expect(puestosDeLista("lugares", "todos")).toEqual([]);
    expect(puestosDeLista("lugares", "ocultos")).toEqual([{ clave: "ocultos", etiqueta: "Ocultos", sin: "todos" }]);
    const opciones = opcionesDeLista("sin-artista", "con_sugerencia", { todos: 9, con_sugerencia: 2, sin_sugerencia: 7 });
    expect(opciones).toEqual([
      { clave: "con_sugerencia", etiqueta: "Nombran una ficha", puesta: true, alTocar: "todos", n: 2 },
      { clave: "sin_sugerencia", etiqueta: "Sin sugerencia", puesta: false, alTocar: "sin_sugerencia", n: 7 },
    ]);
  });
  it("sin los conteos (mientras se busca), las opciones siguen ahí, sin su número", () => {
    expect(opcionesDeLista("artistas", "todos", null).map((o) => [o.etiqueta, o.n])).toEqual([["Destacados", null], ["Por reclamar", null], ["Llevados por su gente", null], ["Sin foto", null], ["Ocultos", null]]);
  });
  it("cada renglón dice lo que importa para gestionar", () => {
    expect(detalleLugar({ id: "l", nombre: "Casa", foto: null, tipo: "casa_de_cultura", detalle: null, visible: true, privado: false, origen: null, proximas: 3, lleva: null, lleva_n: 0, total: 1 })).toBe("Casa de cultura · 3 fechas próximas");
    expect(detalleLugar({ id: "l", nombre: "Mezquite", foto: null, tipo: "colectivo", detalle: null, visible: true, privado: false, origen: "capo", proximas: 0, lleva: null, lleva_n: 0, total: 1 })).toBe("Colectivo · sin fecha próxima · del catálogo, por reclamar");
    expect(detalleLugar({ id: "l", nombre: "Pozos", foto: null, tipo: "galeria", detalle: null, visible: true, privado: false, origen: null, proximas: 1, lleva: "Andrea Méndez", lleva_n: 1, total: 1 })).toBe("Galería · 1 fecha próxima · la lleva Andrea Méndez");
    expect(detalleEvento({ id: "e", titulo: "Jam", imagen: null, inicio: "2026-09-18T01:00:00Z", fin: null, visible: true, sitio: "Foro Sur", autor: "Jorge Salas", autor_admin: false, van: 3, total: 1 }, AHORA)).toBe("Mañana · 7:00 pm · Foro Sur · publicó Jorge Salas · 3 van");
    expect(detalleEvento({ id: "e", titulo: "Son", imagen: null, inicio: "2026-09-18T01:00:00Z", fin: null, visible: true, sitio: null, autor: null, autor_admin: false, van: 1, total: 1 }, AHORA)).toBe("Mañana · 7:00 pm · publicó una cuenta borrada · 1 va");
    // Con la zona del evento, su hora: el mismo instante es las 3:00 en Madrid.
    expect(detalleEvento({ id: "e", titulo: "Jazz", imagen: null, inicio: "2026-09-18T01:00:00Z", fin: null, visible: true, sitio: "Sala", autor: null, autor_admin: true, van: 0, total: 1, zona: "Europe/Madrid" }, AHORA)).toBe("Mañana · 3:00 am · Sala");
    expect(detalleArtista({ id: "a", nombre: "Barro", foto: null, disciplina: "musica", detalle: "son huasteco", visible: true, origen: "capo", proximas: 0, lleva: null, lleva_n: 0, total: 1 })).toBe("Música · son huasteco · sin fecha próxima · del catálogo, por reclamar");
  });
  it("el menú usa las palabras de cada ficha", () => {
    expect(textoOcultar("lugares", true)).toBe("Ocultar del mapa");
    expect(textoOcultar("eventos", true)).toBe("Ocultar de la agenda");
    expect(textoOcultar("artistas", true)).toBe("Ocultar de Artistas");
    expect(textoOcultar("artistas", false)).toBe("Volver a mostrar");
  });
});

describe("embudoComunidad", () => {
  it("calcula el porcentaje de cada paso sobre su propia base", () => {
    const e = embudoComunidad({ registradas: 9, hicieron_algo: 6, vuelven_base: 4, vuelven: 3 });
    expect(e).toEqual({ registradas: 9, hicieronAlgo: { valor: 6, porcentaje: 67 }, vuelven: { valor: 3, porcentaje: 75 } });
  });
  it("sin cuentas con 7 días de vida (vuelven_base en 0), el porcentaje de 'vuelven' es null, no 0%", () => {
    const e = embudoComunidad({ registradas: 4, hicieron_algo: 3, vuelven_base: 0, vuelven: 0 });
    expect(e.vuelven).toEqual({ valor: 0, porcentaje: null });
  });
  it("sin cuentas nuevas, no divide entre cero", () => {
    const e = embudoComunidad({ registradas: 0, hicieron_algo: 0, vuelven_base: 0, vuelven: 0 });
    expect(e).toEqual({ registradas: 0, hicieronAlgo: { valor: 0, porcentaje: 0 }, vuelven: { valor: 0, porcentaje: null } });
  });
});


// ---------- OL-326: fichas vinculadas por cualquier vía y los aportes de la semana ----------
const aportes = (cambios: Partial<Aportes> = {}): Aportes => ({ gestos_ahora: 7, gestos_antes: 3, voy: 5, me_interesa: 2, personas: 4, primeras_ahora: 2, primeras_antes: 1, han_publicado: 9, ...cambios });
const fichas = (cambios: Partial<FichasVinculadas> = {}): FichasVinculadas => ({
  artistas: 12,
  lugares: 2,
  vias: { solicitud: 3, alta: 4, correo: 6, otra: 1 },
  serie: [0, 0, 1, 2, 4, 5, 7, 8, 9, 10, 11, 14],
  artistas_por_reclamar: 500,
  artistas_visibles: 560,
  artistas_con_foto: 56,
  ...cambios,
});

describe("fichas vinculadas (OL-326): cuentan por cualquier vía, no solo las solicitudes", () => {
  it("suma artistas y lugares con cuenta ligada y dice cuántos llegaron por cada vía", () => {
    const [v] = indicadoresFichas(fichas());
    expect(v.nombre).toBe("Fichas vinculadas");
    expect(v.valor).toBe(14);
    expect(v.base).toBe("12 artistas · 2 lugares");
    expect(v.partes).toEqual(["3 por solicitud aprobada", "6 por correo ligado", "4 al darse de alta con «Soy yo»", "1 por otra vía (p. ej. la ligó la administración)", "500 artistas del catálogo por reclamar"]);
    expect(v.que).toMatch(/llegue como llegue/);
    expect(v.enlace).toEqual({ texto: "Ver los artistas llevados", href: "/admin/artistas?filtro=llevados" });
  });
  it("compara con hace una semana, de la serie reconstruida de las fechas de los vínculos", () => {
    const [v] = indicadoresFichas(fichas());
    expect(v.cambio).toBe("▲ 3 más"); // 14 hoy contra 11 hace una semana
    expect(v.serie).toHaveLength(12);
    expect(indicadoresFichas(fichas({ serie: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 14, 14] }))[0].cambio).toBe("Igual que hace una semana");
  });
  it("sin vínculos no inventa tendencia: base y desglose lo dicen", () => {
    const [v] = indicadoresFichas(fichas({ artistas: 0, lugares: 0, vias: { solicitud: 0, alta: 0, correo: 0, otra: 0 }, serie: new Array(12).fill(0), artistas_por_reclamar: 0 }));
    expect(v.valor).toBe(0);
    expect(v.base).toBe("Ninguna aún");
    expect(v.serie).toBeNull();
    expect(v.partes).toEqual([]);
    expect(v.vacio).toBe("Aún ninguna ficha tiene una cuenta vinculada");
  });
  it("un lugar o un artista solos usan el singular", () => {
    expect(indicadoresFichas(fichas({ artistas: 1, lugares: 0 }))[0].base).toBe("1 artista");
    expect(indicadoresFichas(fichas({ artistas: 0, lugares: 1 }))[0].base).toBe("1 lugar");
  });
  it("artistas con foto: el número, el porcentaje y los que faltan, sin flecha de cambio", () => {
    const foto = indicadoresFichas(fichas())[1];
    expect(foto.nombre).toBe("Artistas con foto");
    expect([foto.valor, foto.base, foto.cambio, foto.serie]).toEqual([56, "de 560 artistas visibles · 10\u00a0%", null, null]);
    expect(foto.partes).toEqual(["504 sin foto"]);
    expect(foto.enlace?.href).toBe("/admin/artistas?filtro=sin_foto");
    expect(indicadoresFichas(fichas({ artistas_visibles: 1, artistas_con_foto: 1 }))[1].base).toBe("de 1 artista visible · 100\u00a0%");
    const todas = indicadoresFichas(fichas({ artistas_visibles: 3, artistas_con_foto: 3 }))[1];
    expect(todas.partes).toEqual([]);
    expect(todas.vacio).toBe("Todas las fichas de artista visibles tienen foto");
    expect(indicadoresFichas(fichas({ artistas_visibles: 0, artistas_con_foto: 0 }))[1].base).toBe("de 0 artistas visibles · 0\u00a0%");
  });
  it("la nota del grupo dice si hay comparación", () => {
    expect(notaFichas(indicadoresFichas(fichas()))).toBe("Comparado con hace una semana");
    expect(notaFichas(indicadoresFichas(fichas({ serie: [] })).slice(1))).toBe("Al día de hoy");
  });
  it("lee la respuesta de la base y rechaza la incompleta o de otra versión", () => {
    expect(leerFichas(fichas())).toEqual(fichas());
    expect(leerFichas(null)).toBeNull();
    expect(leerFichas({ ...fichas(), vias: undefined })).toBeNull();
    expect(leerFichas({ ...fichas(), artistas: "12" })).toBeNull();
    expect(leerFichas({ ...fichas(), serie: [] })).toBeNull();
    expect(leerFichas({ ...fichas(), serie: [1, -2, 3, 4] })).toBeNull();
  });
});

describe("aportes de la semana (OL-326): Voy / Me interesa y primera vez que publican", () => {
  it("cuenta lo de 7 días y lo compara con los 7 anteriores", () => {
    const [g, p] = indicadoresAportes(aportes());
    expect([g.nombre, g.valor, g.base, g.cambio, g.serie]).toEqual(["Voy y Me interesa", 7, "de 4 personas", "▲ 4 más", null]);
    expect(g.partes).toEqual(["5 Voy", "2 Me interesa", "3 en los 7 días anteriores"]);
    expect([p.nombre, p.valor, p.base, p.cambio, p.serie]).toEqual(["Primera publicación", 2, "de 9 cuentas que han publicado alguna vez", "▲ 1 más", null]);
    expect(p.partes).toEqual(["2 cuentas publicaron por primera vez esta semana", "1 lo hizo la semana anterior"]);
  });
  it("baja, igual y vacío se dicen con las mismas palabras que los demás indicadores", () => {
    const [g, p] = indicadoresAportes(aportes({ gestos_ahora: 1, gestos_antes: 5, voy: 1, me_interesa: 0, personas: 1, primeras_ahora: 0, primeras_antes: 0, han_publicado: 1 }));
    expect(g.cambio).toBe("▼ 4 menos");
    expect(g.base).toBe("de 1 persona");
    expect(g.partes).toEqual(["1 Voy", "5 en los 7 días anteriores"]);
    expect(p.cambio).toBe("Igual que hace una semana");
    expect(p.base).toBe("de 1 cuenta que ha publicado alguna vez");
    expect(p.partes).toEqual([]);
    expect(p.vacio).toBe("Nadie publicó por primera vez en los últimos 7 días");
  });
  it("lee la respuesta de la base y rechaza la incompleta", () => {
    expect(leerAportes(aportes())).toEqual(aportes());
    expect(leerAportes(null)).toBeNull();
    expect(leerAportes({ ...aportes(), voy: undefined })).toBeNull();
    expect(leerAportes({ ...aportes(), personas: 1.5 })).toBeNull();
  });
  it("con los aportes la nota ya no dice «Primera semana»: tienen con qué compararse desde el primer día", () => {
    const base = indicadores({ ahora: ahora(), historia: [], gestionar }, HOY);
    expect(notaSemana(base)).toBe("Primera semana: aún sin comparación");
    expect(notaSemana([...base, ...indicadoresAportes(aportes())])).toBe("Comparado con hace una semana");
  });
});

describe("Avisos abiertos (OL-480)", () => {
  const datos = { mandados: 48, mandados_antes: 40, abiertos: 11, abiertos_antes: 7,
    tipos: { nuevo: { mandados: 28, abiertos: 8 }, cambio: { mandados: 9, abiertos: 2 }, recordatorio: { mandados: 11, abiertos: 1 }, cancelado: { mandados: 0, abiertos: 0 }, fin_de_semana: { mandados: 0, abiertos: 0 }, resumen: { mandados: 0, abiertos: 0 } },
    palancas: { cuentas: 20, mis_planes: 2, lo_que_sigo: 3, mi_fin_de_semana: 15 } };
  it("lee lo que devuelve panel_avisos y rechaza una respuesta a medias", () => {
    expect(leerAvisos(datos)).toEqual(datos);
    expect(leerAvisos({ ...datos, palancas: undefined })?.palancas).toBeNull();
    expect(leerAvisos({ ...datos, abiertos: "11" })).toBeNull();
    expect(leerAvisos({ ...datos, tipos: { nuevo: datos.tipos.nuevo } })).toBeNull();
    expect(leerAvisos(null)).toBeNull();
  });
  it("«11 · de 48 mandados, sin saber quién», contra la semana anterior, con el desglose por tipo y sin lista de personas", () => {
    const i = indicadorAvisos(datos);
    expect([i.nombre, i.valor, i.base, i.cambio]).toEqual(["Avisos abiertos", 11, "de 48 mandados, sin saber quién", "▲ 4 más"]);
    expect(i.partes).toEqual(["Evento nuevo: 8 de 28", "Cambio de fecha o lugar: 2 de 9", "Recordatorio: 1 de 11",
      "«Mis planes» apagada: 2 de 20", "«Lo que sigo» apagada: 3 de 20", "«Mi fin de semana» apagada: 15 de 20"]);
    expect(i.enlace).toBeUndefined();
    expect(i.que).toMatch(/nunca por persona/);
    expect(indicadorAvisos({ ...datos, tipos: { ...datos.tipos, resumen: { mandados: 6, abiertos: 4 } } }).partes[3]).toBe("Lo nuevo de lo que sigues: 4 de 6"); // OL-549
    expect(indicadorAvisos({ ...datos, mandados: 1 }).base).toBe("de 1 mandado, sin saber quién");
  });
});

describe("Esta semana en números (OL-494)", () => {
  const aportesPortada: Aportes = { gestos_ahora: 18, gestos_antes: 13, voy: 11, me_interesa: 7, personas: 12, primeras_ahora: 2, primeras_antes: 1, han_publicado: 21 };
  const resumen = (comparado: unknown) => ({
    ahora: ahora({ eventos_semana: 37, lugares_con_fecha: 18, lugares: 71, comunidad_nuevos: 3, desglose: { ...ahora().desglose, personas_que_publican: 9 } }),
    historia: [{ ...foto("2026-09-09", 2), eventos_semana: 35 }],
    gestionar: { ...gestionar, personas: 80, personas_nuevas: 3 },
    comparado: comparado as never,
  });
  it("los cuatro cuadros de la variante C, en su orden, con los textos firmados", () => {
    const lista = indicadoresPortada(resumen({ personas_nuevas_antes: 1, comunidad: 4, comunidad_antes: 4 }), aportesPortada, HOY);
    expect(lista.map((i) => [i.nombre, i.valor, i.base, i.cambio])).toEqual([
      ["Personas nuevas", 3, "cuentas nuevas, de 80", "▲ 2 más"],
      ["Eventos de la comunidad", 4, "publicados por gente que no es de administración", "Igual que hace una semana"],
      ["Voy y Me interesa", 18, "de 12 personas", "▲ 5 más"],
      ["Eventos esta semana", 37, "en 18 de 71 lugares", "▲ 2 más"],
    ]);
    expect(lista.every((i) => i.serie === null)).toBe(true);
    expect(lista[0].partes).toEqual(["3 cuentas nuevas esta semana", "1 en los 7 días anteriores", "1 cuenta nunca entró"]);
    expect(lista[0].enlace?.href).toBe("/admin/personas?filtro=nuevas");
    expect(lista[1].partes).toEqual(["4 publicados esta semana", "4 en los 7 días anteriores", "9 personas publican eventos próximos"]);
    expect(lista[1].enlace?.href).toBe("/admin/eventos?filtro=comunidad");
    expect(new Set(lista.map((i) => i.clave)).size).toBe(4);
  });
  it("sin la migración (o con una respuesta a medias), los dos cuadros nuevos salen sin comparación y con lo de siempre", () => {
    const lista = indicadoresPortada(resumen(undefined), aportesPortada, HOY);
    expect([lista[0].cambio, lista[1].cambio, lista[1].valor]).toEqual([null, null, 3]);
    expect(indicadoresPortada(resumen({ personas_nuevas_antes: 1, comunidad: "4", comunidad_antes: 4 }), aportesPortada, HOY)[1].cambio).toBeNull();
  });
  it("sin los aportes, tres cuadros: no se inventa el de Voy y Me interesa", () => {
    expect(indicadoresPortada(resumen(null), null, HOY).map((i) => i.nombre)).toEqual(["Personas nuevas", "Eventos de la comunidad", "Eventos esta semana"]);
  });
  it("una cuenta y un lugar, en singular", () => {
    const r = resumen(null);
    const uno = indicadoresPortada({ ...r, gestionar: { ...r.gestionar, personas_nuevas: 1 }, ahora: { ...r.ahora, lugares: 1, lugares_con_fecha: 1 } }, null, HOY);
    expect([uno[0].base, uno[2].base]).toEqual(["cuenta nueva, de 80", "en 1 de 1 lugar"]);
  });
  it("la hoja «Todos los números» no repite lo de arriba (OL-496): cinco, sin Voy y Me interesa ni la agenda", () => {
    const avisos = { mandados: 48, mandados_antes: 40, abiertos: 11, abiertos_antes: 7, tipos: { nuevo: { mandados: 28, abiertos: 8 }, cambio: { mandados: 9, abiertos: 2 }, recordatorio: { mandados: 11, abiertos: 1 }, cancelado: { mandados: 0, abiertos: 0 }, fin_de_semana: { mandados: 0, abiertos: 0 }, resumen: { mandados: 0, abiertos: 0 } }, palancas: null };
    const r = resumen(null);
    const hoja = indicadoresHoja(r, aportesPortada, avisos, HOY);
    expect(hoja.map((i) => i.nombre)).toEqual(["Personas activas", "Coincidencias", "Publica la comunidad", "Primera publicación", "Avisos abiertos"]);
    const arriba = indicadoresPortada(r, aportesPortada, HOY).map((i) => i.clave);
    expect(hoja.filter((i) => arriba.includes(i.clave))).toEqual([]);
    expect(hoja[0]).toEqual(indicadores(r, HOY)[0]); // los mismos cuadros de siempre, con su tendencia cuando la hay
    // Sin aportes ni avisos, lo que se pudo leer: la agenda sigue arriba y no vuelve a la hoja.
    expect(indicadoresHoja(r, null, null, HOY).map((i) => i.clave)).toEqual(["activas", "coincidencias", "comunidad"]);
  });
  it("lee «comparado» solo con sus tres cuentas", () => {
    expect(leerComparado({ personas_nuevas_antes: 0, comunidad: 2, comunidad_antes: 1 })).toEqual({ personas_nuevas_antes: 0, comunidad: 2, comunidad_antes: 1 });
    expect(leerComparado({ personas_nuevas_antes: 0, comunidad: 2 })).toBeNull();
    expect(leerComparado(null)).toBeNull();
  });
});
