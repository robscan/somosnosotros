import { describe, expect, it } from "vitest";
import type { EventoAgenda } from "./agenda";
import { clavesDelBloque, elegirFinDeSemana, momentoDeEleccion, planesGuardados, porqueDe, renglonDelPlan, semanaDelBloque, suplentesDe, vigentes, type EleccionFinde, type PlanVivo } from "./finDeSemana";
import { finDeSemanaDe } from "./cuando";
import { localAIso } from "./fechas";

const ZONA = "America/Mexico_City";
const a = (dia: string, hora: string) => localAIso(`${dia}T${hora}`, ZONA)!;
// Jueves 8 de octubre de 2026, 7 pm. Viernes 9, sábado 10, domingo 11.
const AHORA = new Date(a("2026-10-08", "19:00"));
const SEMANA = finDeSemanaDe("2026-10-08");
const VIE = "2026-10-09", SAB = "2026-10-10", DOM = "2026-10-11";

const evento = (id: string, dia: string, extra: Partial<EventoAgenda> = {}): EventoAgenda => ({
  id, slug: id, titulo: `Título ${id}`, inicio: a(dia, "20:00"), fin: null, zona: ZONA, imagen: null, precio: null, lugar_id: "foro", lugar: { nombre: "Foro", portada: null },
  sitio_texto: null, sitio_reservado: false, creado_en: a("2026-09-01", "10:00"), ciudad: "San Luis Potosí", van: 0, ...extra,
} as EventoAgenda);
const expo = (id: string, desde: string, hasta: string, extra: Partial<EventoAgenda> = {}) => evento(id, desde, { clase: "exposicion", inicio: a(desde, "00:00"), fin: a(hasta, "23:59"), horario: [], ...extra });
/** El horario de un lugar: los días (1 es lunes) en que abre, de 10:00 a `cierra`. */
const abre = (dias: number[], cierra = "18:00"): Pick<EventoAgenda, "horario"> => ({ horario: [{ dias, abre: "10:00", cierra }] });
const elegir = (eventos: EventoAgenda[], extra: Partial<EleccionFinde> = {}) =>
  elegirFinDeSemana({ eventos, semana: SEMANA, destacados: new Set(eventos.map((e) => e.id)), motivos: {}, fuera: new Set(), ahora: AHORA, ...extra });
const ids = (r: ReturnType<typeof elegir>) => r?.map((p) => p.evento_id) ?? null;

describe("«Tu fin de semana»: qué tres planes (OL-547)", () => {
  it("viernes, sábado y una exposición nueva, como el aviso firmado", () => {
    const r = elegir([expo("expo", "2026-10-06", "2026-11-15"), evento("sab", SAB), evento("vie", VIE)], { destacados: new Set(["vie", "sab"]) });
    expect(r?.map((p) => [p.evento_id, p.prefijo, p.dia, p.razon])).toEqual([["vie", "Vie", VIE, "destacado"], ["sab", "Sáb", SAB, "destacado"], ["expo", "Expo nueva", SAB, "exposicion"]]);
  });
  it("primero lo que sigue; luego lo destacado; luego las exposiciones nuevas o por cerrar", () => {
    const eventos = [evento("sigo", DOM), evento("dest1", VIE), evento("dest2", SAB), expo("cierra", "2026-08-01", "2026-10-12")];
    const base = { destacados: new Set(["dest1", "dest2"]), motivos: { sigo: "lugar" } };
    expect(ids(elegir(eventos, base))).toEqual(["dest1", "dest2", "sigo"]); // la exposición, última razón, se queda fuera
    expect(elegir(eventos, { ...base, destacados: new Set(["dest1"]) })?.map((p) => p.prefijo)).toEqual(["Vie", "Dom", "Últimos días"]);
    expect(elegir(eventos, base)?.find((p) => p.evento_id === "sigo")).toMatchObject({ razon: "sigue", motivo: "lugar" });
  });
  it("lo que no se sigue, ni está destacado, ni es una exposición nueva o por cerrar no es una razón", () => {
    const eventos = [evento("vie", VIE), evento("sab", SAB), evento("comun", DOM), expo("vieja", "2026-08-01", "2026-12-20")];
    expect(elegir(eventos, { destacados: new Set(["vie", "sab"]) })).toBeNull();
  });
  it("lo contestado no vuelve («Voy», «Me interesa», «Ya fui», «No me interesa»), y sin tres no sale nada", () => {
    const eventos = [evento("vie", VIE), evento("sab", SAB), evento("dom", DOM), evento("otro", SAB, { inicio: a(SAB, "21:00") })];
    expect(ids(elegir(eventos))).toEqual(["vie", "sab", "dom"]);
    expect(ids(elegir(eventos, { fuera: new Set(["sab"]) }))).toEqual(["vie", "otro", "dom"]);
    expect(elegir(eventos, { fuera: new Set(["sab", "vie"]) })).toBeNull();
    expect(elegir([])).toBeNull();
  });
  it("quien publica también recibe lo suyo: el autor no cuenta para nada", () => {
    const eventos = [evento("vie", VIE), evento("sab", SAB), evento("dom", DOM)].map((e) => ({ ...e, creado_por: "yo" }) as EventoAgenda);
    expect(ids(elegir(eventos))).toHaveLength(3);
  });
  it("solo de viernes a domingo: ni el jueves de hoy ni el lunes", () => {
    expect(ids(elegir([evento("jue", "2026-10-08", { inicio: a("2026-10-08", "21:00") }), evento("lun", "2026-10-12"), evento("vie", VIE), evento("sab", SAB)]))).toBeNull();
  });
  it("con la misma razón, primero lo que cubre otro día", () => {
    const eventos = [evento("v1", VIE, { inicio: a(VIE, "17:00") }), evento("v2", VIE, { inicio: a(VIE, "18:00") }), evento("v3", VIE), evento("s", SAB), evento("d", DOM)];
    expect(ids(elegir(eventos))).toEqual(["v1", "s", "d"]);
  });
  it("de un festival, un acto y nunca su marco; y no la exposición junto con el acto que la inaugura", () => {
    const fest = evento("fest", VIE, { clase: "festival", fin: a(DOM, "22:00"), programa: { registrados: 3 } });
    const actos = [evento("a1", VIE, { evento_padre_id: "fest" }), evento("a2", SAB, { evento_padre_id: "fest" }), evento("a3", DOM, { evento_padre_id: "fest" })];
    expect(elegir([fest, ...actos])).toBeNull();
    expect(ids(elegir([fest, ...actos, evento("s", SAB), evento("d", DOM)]))).toEqual(["a1", "s", "d"]);
    const inaugura = evento("acto", VIE), muestra = expo("muestra", VIE, "2026-11-20", { inaugura_id: "acto" });
    expect(ids(elegir([inaugura, muestra, evento("s", SAB), evento("s2", SAB, { inicio: a(SAB, "21:00") })]))).toEqual(["acto", "s", "s2"]);
  });
  it("una exposición abierta de un lugar que sigues entra por eso, aunque no sea nueva ni esté por cerrar", () => {
    const vieja = expo("vieja", "2026-08-01", "2026-12-20");
    const otros = [evento("vie", VIE), evento("sab", SAB)];
    const r = elegir([vieja, ...otros], { destacados: new Set(["vie", "sab"]), motivos: { vieja: "lugar" } });
    expect(r?.at(-1)).toMatchObject({ evento_id: "vieja", prefijo: "Expo", razon: "sigue", motivo: "lugar" });
  });
  it("un fin de semana de puras exposiciones junta tres para quien sigue esos lugares", () => {
    const expos = ["x1", "x2", "x3"].map((id) => expo(id, "2026-08-01", "2026-12-20"));
    expect(ids(elegir(expos, { destacados: new Set(), motivos: { x1: "lugar", x2: "lugar", x3: "lugar" } }))).toEqual(["x1", "x2", "x3"]);
    expect(elegir(expos, { destacados: new Set() })).toBeNull(); // sin seguirlos, abiertas y sin novedad no son una razón
  });
  it("lo que ya le llegó otra semana no vuelve: entra la que sigue, o no sale nada", () => {
    const expos = ["x1", "x2", "x3", "x4"].map((id) => expo(id, "2026-08-01", "2026-12-20"));
    const datos = { destacados: new Set<string>(), motivos: { x1: "lugar", x2: "lugar", x3: "lugar", x4: "lugar" } };
    expect(ids(elegir(expos, { ...datos, fuera: new Set(["x1"]) }))).toEqual(["x2", "x3", "x4"]);
    expect(elegir(expos, { ...datos, fuera: new Set(["x1", "x2", "x3"]) })).toBeNull();
  });
  it("entre exposiciones de la misma razón: últimos días, nueva, abierta; a igualdad, la que cierra antes (no el id)", () => {
    const expos = [expo("a-abierta-tarde", "2026-08-01", "2026-12-20"), expo("b-abierta-pronto", "2026-08-01", "2026-11-29"), expo("c-nueva", "2026-10-06", "2026-11-15"), expo("d-cierra", "2026-08-01", "2026-10-12")];
    const motivos = Object.fromEntries(expos.map((e) => [e.id, "lugar"]));
    expect(ids(elegir(expos, { motivos }))).toEqual(["d-cierra", "c-nueva", "b-abierta-pronto"]);
    expect(ids(elegir(expos.slice(0, 3), { motivos }))).toEqual(["c-nueva", "b-abierta-pronto", "a-abierta-tarde"]);
  });
  it("una exposición solo si abre el sábado o el domingo: que abra el viernes no basta (OL-552)", () => {
    const otros = [evento("vie", VIE), evento("sab", SAB)];
    const de = (dias: number[], hasta = "2026-11-15") => elegir([expo("x", "2026-10-06", hasta, abre(dias)), ...otros])?.at(-1);
    expect([de([1, 2, 3, 4]), de([1, 2, 3, 4, 5]), de([5])]).toEqual([undefined, undefined, undefined]);
    expect(de([5, 6])).toMatchObject({ evento_id: "x", dia: SAB });
    expect(de([7])).toMatchObject({ evento_id: "x", dia: DOM });
    expect(de([1, 2, 3, 4, 5, 6, 7], VIE)).toBeUndefined(); // su último día es el viernes
  });
  it("entre exposiciones de la misma razón, primero las que se sabe que abren; las que no tienen horario, si faltan (OL-381)", () => {
    const sinSaber = expo("a-sin-horario", "2026-08-01", "2026-10-11"), abren = ["b", "c", "d"].map((id) => expo(id, "2026-08-01", "2026-10-12", abre([6, 7])));
    expect(ids(elegir([sinSaber, ...abren], { destacados: new Set() }))).toEqual(["b", "c", "d"]);
    expect(ids(elegir([sinSaber, ...abren.slice(1)], { destacados: new Set() }))).toEqual(["c", "d", "a-sin-horario"]);
  });
  it("un taller sale por su primera sesión; si ya empezó, no", () => {
    const sesiones = (...dias: string[]) => dias.map((d) => ({ inicio: a(d, "10:00"), fin: a(d, "12:00") }));
    const taller = (...dias: string[]) => evento("t", dias[0], { clase: "taller", inicio: a(dias[0], "10:00"), fin: a(dias.at(-1)!, "12:00"), sesiones: sesiones(...dias) });
    const otros = [evento("vie", VIE), evento("dom", DOM)];
    expect(ids(elegir([taller(SAB, "2026-10-17"), ...otros]))).toEqual(["vie", "t", "dom"]);
    expect(elegir([taller("2026-10-03", SAB, "2026-10-17"), ...otros])).toBeNull();
  });
});

describe("lo que dice la pantalla", () => {
  it("el porqué, solo de lo que sigue", () => {
    expect(porqueDe({ motivo: "artista:Luna Hermoso" })).toBe("Sigues a Luna Hermoso");
    expect(porqueDe({ motivo: "lugar" })).toBe("Sigues este lugar");
    expect(porqueDe({ motivo: null })).toBeNull();
  });
  it("lo guardado se lee sin fiarse de su forma", () => {
    const r = elegir([evento("vie", VIE), evento("sab", SAB), evento("dom", DOM)])!;
    expect(planesGuardados(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(planesGuardados(r.slice(1))).toBeNull();
    expect(planesGuardados([{ ...r[0], razon: "x" }, r[1], r[2]])).toBeNull();
    expect(planesGuardados(null)).toBeNull();
  });
  it("el renglón dice el día y la hora de su función: el que toca es «Hoy» o «Mañana»; al terminar, ya pasó", () => {
    const e = evento("vie", VIE, { inicio: a(VIE, "10:00"), fin: a(VIE, "12:00") });
    expect(renglonDelPlan({ dia: VIE }, e, AHORA)).toMatchObject({ cuando: "Mañana · 10:00 am–12:00 pm", paso: false });
    expect(renglonDelPlan({ dia: VIE }, e, new Date(a(VIE, "11:59")))).toMatchObject({ cuando: "Hoy · 10:00 am–12:00 pm", paso: false });
    expect(renglonDelPlan({ dia: VIE }, e, new Date(a(VIE, "12:01")))).toMatchObject({ paso: true });
    expect(renglonDelPlan({ dia: SAB }, evento("sab", SAB), AHORA).cuando).toBe("sáb 10 · 8:00 pm");
  });
  it("de un evento de varias funciones, la de ese día", () => {
    const dos = evento("dos", VIE, { fin: a(DOM, "22:00"), sesiones: [VIE, DOM].map((d) => ({ inicio: a(d, "20:00"), fin: a(d, "22:00") })) });
    const r = renglonDelPlan({ dia: DOM }, dos, AHORA);
    expect([r.cuando, r.paso, r.evento.inicio]).toEqual(["dom 11 · 8:00–10:00 pm", false, a(DOM, "20:00")]);
  });
  it("si cambió de fecha después del aviso, dice la de hoy, no la vieja", () => {
    expect(renglonDelPlan({ dia: VIE }, evento("x", "2026-10-16"), AHORA)).toMatchObject({ cuando: null, paso: false });
  });
  it("una exposición, con su nota de Inicio", () => {
    expect(renglonDelPlan({ dia: VIE }, expo("x", "2026-10-06", "2026-11-15", { creado_en: a("2026-10-06", "10:00") }), AHORA).cuando).toMatch(/^Nueva · hasta el dom 15 de nov/);
    expect(renglonDelPlan({ dia: VIE }, expo("x", "2026-08-01", "2026-10-09"), new Date(a(SAB, "09:00")))).toMatchObject({ paso: true });
  });
  it("una exposición se acaba cuando ya no queda rato para ir ese fin de semana, aunque su plan se guardara con el viernes", () => {
    const paso = (horario: Pick<EventoAgenda, "horario">, dia: string, hora: string) => renglonDelPlan({ dia: VIE }, expo("x", "2026-10-06", "2026-11-15", horario), new Date(a(dia, hora))).paso;
    expect([paso(abre([1, 2, 3, 4, 5]), VIE, "11:00"), paso(abre([1, 2, 3, 4, 5]), DOM, "11:00")]).toEqual([true, true]); // cierra sábado y domingo
    expect([paso(abre([2, 3, 4, 5, 6], "15:00"), VIE, "20:00"), paso(abre([2, 3, 4, 5, 6], "15:00"), SAB, "14:59"), paso(abre([2, 3, 4, 5, 6], "15:00"), SAB, "15:00")]).toEqual([false, false, true]);
    expect([paso(abre([6, 7], "14:00"), SAB, "20:00"), paso(abre([6, 7], "14:00"), DOM, "13:59"), paso(abre([6, 7], "14:00"), DOM, "14:00")]).toEqual([false, false, true]);
    expect([paso({ horario: [] }, DOM, "23:00"), paso({ horario: undefined }, DOM, "23:00")]).toEqual([false, false]); // sin horario conocido no se quita
  });
});

describe("el bloque de Inicio (OL-548)", () => {
  const vivo = (e: EventoAgenda, dia: string, motivo: string | null = null): PlanVivo => ({ plan: { evento_id: e.id, dia, motivo }, evento: e });
  const nombres = (planes: PlanVivo[]) => planes.map((p) => p.evento.id);
  const vie = vivo(evento("vie", VIE), VIE), sab = vivo(evento("sab", SAB), SAB), muestra = vivo(expo("muestra", "2026-10-06", "2026-11-15"), VIE);
  const TRES = [vie, sab, muestra];

  it("se ve del jueves a las 7 pm al domingo, y su semana es la de ese viernes", () => {
    const de = (dia: string, hora: string) => semanaDelBloque(new Date(a(dia, hora)), ZONA);
    expect([de("2026-10-07", "20:00"), de("2026-10-08", "18:59"), de("2026-10-08", "19:00"), de(VIE, "00:00"), de(SAB, "12:00"), de(DOM, "23:59"), de("2026-10-12", "00:00")]).toEqual([null, null, VIE, VIE, VIE, VIE, null]);
    expect(momentoDeEleccion(VIE, ZONA)).toEqual(AHORA);
  });
  it("con el reloj de la ciudad: a la misma hora, en Tijuana todavía no son las 7", () => {
    expect([semanaDelBloque(AHORA, "America/Tijuana"), semanaDelBloque(new Date(localAIso("2026-10-08T19:00", "America/Tijuana")!), "America/Tijuana")]).toEqual([null, VIE]);
  });

  it("los que esperan van del mejor al último, sin los tres ni nada de su familia", () => {
    const eventos = [
      evento("vie", VIE), evento("sab", SAB), evento("dom", DOM), evento("otro", SAB, { inicio: a(SAB, "21:00") }), evento("sigo", SAB, { inicio: a(SAB, "22:00") }), evento("comun", DOM),
      evento("acto1", VIE, { evento_padre_id: "fest" }), evento("acto2", SAB, { evento_padre_id: "fest" }),
    ];
    const datos = { eventos, semana: SEMANA, destacados: new Set(["vie", "sab", "dom", "otro", "acto2"]), motivos: { sigo: "lugar" }, fuera: new Set<string>(), ahora: AHORA };
    expect(suplentesDe(datos, ["vie", "sab", "acto1"]).map((p) => p.evento_id)).toEqual(["sigo", "dom", "otro"]);
    expect(suplentesDe({ ...datos, fuera: new Set(["dom"]) }, ["vie", "sab", "acto1"]).map((p) => p.evento_id)).toEqual(["sigo", "otro"]);
  });

  it("lo que termina se va solo y no trae a nadie", () => {
    const espera = [vivo(evento("otro", SAB, { inicio: a(SAB, "21:00") }), SAB)];
    expect(nombres(vigentes(TRES, espera, {}, AHORA))).toEqual(["vie", "sab", "muestra"]);
    expect(nombres(vigentes(TRES, espera, {}, new Date(a(SAB, "10:00"))))).toEqual(["sab", "muestra"]);
    expect(nombres(vigentes(TRES, espera, { vie: "no_me_interesa" }, new Date(a(SAB, "10:00"))))).toEqual(["sab", "muestra"]);
    expect(nombres(vigentes(TRES, espera, {}, new Date(a(DOM, "10:00"))))).toEqual(["muestra"]);
  });
  it("la exposición de un lugar que ya cerró por ese fin de semana se va, y tampoco entra por otra", () => {
    const cerrada = vivo(expo("cerrada", "2026-10-06", "2026-11-15", abre([2, 3, 4, 5, 6])), SAB), abierta = vivo(expo("abierta", "2026-10-06", "2026-11-15", abre([7])), DOM);
    const domingo = new Date(a(DOM, "11:00"));
    expect(nombres(vigentes([vie, cerrada, muestra], [], {}, new Date(a(VIE, "09:00"))))).toEqual(["vie", "cerrada", "muestra"]);
    expect(nombres(vigentes([vie, cerrada, muestra], [], {}, domingo))).toEqual(["muestra"]);
    expect(nombres(vigentes([vie, sab, muestra], [cerrada, abierta], { muestra: "fui" }, domingo))).toEqual(["abierta"]);
  });
  it("«No me interesa» trae otro del mismo día; por una exposición, otra; si no hay, el mejor de los que quedan; y al deshacer vuelve el suyo", () => {
    const espera = [vivo(evento("dom", DOM), DOM), vivo(evento("sab2", SAB, { inicio: a(SAB, "17:00") }), SAB), vivo(expo("muestra2", "2026-08-01", "2026-10-12"), VIE)];
    const con = (respuestas: Record<string, "fui" | "no_me_interesa">) => nombres(vigentes(TRES, espera, respuestas, AHORA));
    expect(con({ sab: "no_me_interesa" })).toEqual(["vie", "sab2", "muestra"]);
    expect(con({ muestra: "fui" })).toEqual(["vie", "sab", "muestra2"]);
    expect(con({ vie: "no_me_interesa" })).toEqual(["sab", "dom", "muestra"]);
    expect(con({ vie: "no_me_interesa", sab: "no_me_interesa", muestra: "no_me_interesa" })).toEqual(["sab2", "dom", "muestra2"]);
    expect(con({ sab: "no_me_interesa", sab2: "no_me_interesa" })).toEqual(["vie", "dom", "muestra"]);
    expect(con(Object.fromEntries([...TRES, ...espera].map((p) => [p.evento.id, "no_me_interesa" as const])))).toEqual([]);
    expect(con({})).toEqual(["vie", "sab", "muestra"]);
  });
  it("el que entra ya terminado no cuenta: sale el siguiente", () => {
    const espera = [vivo(evento("temprano", SAB, { inicio: a(SAB, "09:00"), fin: a(SAB, "10:00") }), SAB), vivo(evento("tarde", SAB, { inicio: a(SAB, "22:00") }), SAB)];
    expect(nombres(vigentes(TRES, espera, { sab: "no_me_interesa" }, new Date(a(SAB, "11:00"))))).toEqual(["tarde", "muestra"]);
  });

  it("lo que ya enseña: de una obra con varias funciones, solo la suya; una exposición, entera; si cambió de fecha, entero", () => {
    const obra = evento("obra", VIE, { fin: a(DOM, "22:00"), sesiones: [VIE, SAB, DOM].map((d) => ({ inicio: a(d, "20:00"), fin: a(d, "22:00") })) });
    expect([...clavesDelBloque([vivo(obra, SAB), muestra, vivo(evento("movido", "2026-10-16"), VIE)], AHORA)]).toEqual([`obra:${SAB}`, "muestra", "movido"]);
  });
});
