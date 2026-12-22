import { describe, expect, it, vi } from "vitest";
import {
  contarRespuestas,
  crudoRespuestasTelefono,
  esRespuesta,
  etiquetaRespuesta,
  guardarRespuestaEnTelefono,
  pieDeRespuestas,
  puedeDecirYaFui,
  respuestasDeCrudo,
  respuestasDelTelefono,
  suscribirseRespuestasTelefono,
  textoRespuesta,
  textoVuelve,
  TOPE_EN_TELEFONO,
  type Almacen,
} from "./respuestasEvento";

// OL-543 (founder, 2026-12-22: «retoma el pedido de hacer que el usuario diga "Ya fui" a una exposición o taller»). Ninguna prueba lee el reloj.
const ZONA = "America/Mexico_City";
// Lunes 7 de diciembre de 2026, 12:00 en la ciudad (seis horas detrás de UTC).
const ahora = new Date("2026-12-07T18:00:00Z");
const a = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-06:00`).toISOString();

function almacen(): Almacen & { datos: Map<string, string> } {
  const datos = new Map<string, string>();
  return { datos, getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => void datos.set(k, v), removeItem: (k) => void datos.delete(k) };
}
function almacenRoto(): Almacen {
  const romper = () => {
    throw new Error("bloqueado");
  };
  return { getItem: romper, setItem: romper, removeItem: romper };
}

describe("a qué se le puede decir «Ya fui»", () => {
  const expo = (desde: string, hasta: string) => ({ clase: "exposicion", inicio: a(desde, "00:00"), fin: a(hasta, "23:59"), zona: ZONA });
  const taller = (dia: string, hora: string) => ({ clase: "taller", inicio: a(dia, hora), fin: a("2026-12-20", "20:00"), zona: ZONA });

  it("una exposición que ya abrió, también si abre hoy", () => {
    expect(puedeDecirYaFui(expo("2026-11-01", "2027-01-10"), ahora)).toBe(true);
    expect(puedeDecirYaFui(expo("2026-12-07", "2027-01-10"), ahora)).toBe(true);
  });
  it("una exposición que abre mañana todavía no", () => {
    expect(puedeDecirYaFui(expo("2026-12-08", "2027-01-10"), ahora)).toBe(false);
  });
  it("cuenta el día de la ciudad de la exposición, no el del servidor: a las 23:30 de la víspera todavía no abre", () => {
    // 23:30 del domingo 6 en la ciudad ya es lunes 7 en UTC.
    expect(puedeDecirYaFui(expo("2026-12-07", "2027-01-10"), new Date("2026-12-07T05:30:00Z"))).toBe(false);
  });
  it("un taller que ya empezó, aunque le queden sesiones; uno que empieza en una hora, no", () => {
    expect(puedeDecirYaFui(taller("2026-12-01", "17:00"), ahora)).toBe(true);
    expect(puedeDecirYaFui(taller("2026-12-07", "11:59"), ahora)).toBe(true);
    expect(puedeDecirYaFui(taller("2026-12-07", "13:00"), ahora)).toBe(false);
  });
  it("lo demás no lo lleva: un concierto, un festival, un evento sin clase", () => {
    for (const clase of ["evento", "festival", "funcion", null, undefined]) {
      expect(puedeDecirYaFui({ clase, inicio: a("2026-12-01", "20:00"), fin: null, zona: ZONA }, ahora)).toBe(false);
    }
  });
});

describe("los textos", () => {
  it("el aviso tras contestar, como en el prototipo firmado", () => {
    expect(textoRespuesta("fui", "Retratos de barrio")).toBe("Ya fuiste a «Retratos de barrio»");
    expect(textoRespuesta("no_me_interesa", "Retratos de barrio")).toBe("Quitaste «Retratos de barrio» de tu Inicio");
  });
  it("un título largo se recorta para que el aviso quepa con su botón", () => {
    const largo = "Un título larguísimo que no cabe en una línea del aviso de ninguna manera posible";
    expect(textoRespuesta("fui", largo).length).toBeLessThan(largo.length);
    expect(textoRespuesta("no_me_interesa", largo)).toMatch(/…» de tu Inicio$/);
    expect(textoVuelve(largo)).toMatch(/…» vuelve a tu Inicio$/);
  });
  it("al deshacer desde la lista", () => {
    expect(textoVuelve("Retratos")).toBe("«Retratos» vuelve a tu Inicio");
  });
  it("el pie: «Ya fuiste a 1 · quitaste 2», y cada parte sola con mayúscula; sin nada, no hay pie", () => {
    expect(pieDeRespuestas(1, 2)).toBe("Ya fuiste a 1 · quitaste 2");
    expect(pieDeRespuestas(3, 0)).toBe("Ya fuiste a 3");
    expect(pieDeRespuestas(0, 2)).toBe("Quitaste 2");
    expect(pieDeRespuestas(0, 0)).toBeNull();
  });
  it("cuenta cada respuesta", () => {
    expect(contarRespuestas([{ respuesta: "fui" }, { respuesta: "no_me_interesa" }, { respuesta: "no_me_interesa" }])).toEqual({ fui: 1, quitadas: 2 });
    expect(contarRespuestas([])).toEqual({ fui: 0, quitadas: 0 });
  });
  it("lo que dice cada renglón de lo contestado", () => {
    expect(etiquetaRespuesta("fui")).toBe("Ya fuiste");
    expect(etiquetaRespuesta("no_me_interesa")).toBe("No te interesa");
  });
  it("solo dos respuestas valen", () => {
    expect(esRespuesta("fui")).toBe(true);
    expect(esRespuesta("no_me_interesa")).toBe(true);
    for (const x of ["voy", "me_interesa", "", null, undefined, 1]) expect(esRespuesta(x)).toBe(false);
  });
});

describe("sin cuenta: lo contestado se queda en el teléfono", () => {
  it("guarda, lee, cambia y quita", () => {
    const tel = almacen();
    expect(respuestasDelTelefono(tel)).toEqual({});
    expect(guardarRespuestaEnTelefono("e1", "fui", tel, 1)).toBe(true);
    expect(guardarRespuestaEnTelefono("e2", "no_me_interesa", tel, 2)).toBe(true);
    expect(respuestasDelTelefono(tel)).toEqual({ e1: "fui", e2: "no_me_interesa" });
    guardarRespuestaEnTelefono("e1", "no_me_interesa", tel, 3);
    expect(respuestasDelTelefono(tel)).toEqual({ e1: "no_me_interesa", e2: "no_me_interesa" });
    guardarRespuestaEnTelefono("e1", null, tel, 4);
    expect(respuestasDelTelefono(tel)).toEqual({ e2: "no_me_interesa" });
  });
  it("al quitar la última no deja nada guardado", () => {
    const tel = almacen();
    guardarRespuestaEnTelefono("e1", "fui", tel, 1);
    guardarRespuestaEnTelefono("e1", null, tel, 2);
    expect(tel.datos.size).toBe(0);
    expect(crudoRespuestasTelefono(tel)).toBe("");
  });
  it("el texto crudo cambia con cada escritura (para volver a pintar) y se entiende de vuelta", () => {
    const tel = almacen();
    guardarRespuestaEnTelefono("e1", "fui", tel, 1);
    const uno = crudoRespuestasTelefono(tel);
    guardarRespuestaEnTelefono("e2", "fui", tel, 2);
    expect(crudoRespuestasTelefono(tel)).not.toBe(uno);
    expect(respuestasDeCrudo(uno)).toEqual({ e1: "fui" });
  });
  it("tiene tope: pasado, se van las más viejas", () => {
    const tel = almacen();
    for (let i = 0; i < TOPE_EN_TELEFONO + 5; i++) guardarRespuestaEnTelefono(`e${i}`, "fui", tel, i);
    const guardadas = respuestasDelTelefono(tel);
    expect(Object.keys(guardadas)).toHaveLength(TOPE_EN_TELEFONO);
    expect(guardadas.e0).toBeUndefined();
    expect(guardadas.e4).toBeUndefined();
    expect(guardadas.e5).toBe("fui");
    expect(guardadas[`e${TOPE_EN_TELEFONO + 4}`]).toBe("fui");
  });
  it("lo guardado que no se entiende no cuenta y no rompe", () => {
    for (const crudo of ["{", "[]", "null", "7", '"texto"', '{"e1":null,"e2":{"r":"voy"},"e3":"fui"}']) expect(respuestasDeCrudo(crudo)).toEqual({});
    expect(respuestasDeCrudo('{"e1":{"r":"fui"},"e2":{"r":"tal vez","t":1}}')).toEqual({ e1: "fui" });
  });
  it("sin almacén (servidor, modo privado) o con uno que revienta: no guarda, lo dice y no rompe", () => {
    expect(guardarRespuestaEnTelefono("e1", "fui", null)).toBe(false);
    expect(respuestasDelTelefono(null)).toEqual({});
    expect(guardarRespuestaEnTelefono("e1", "fui", almacenRoto())).toBe(false);
    expect(respuestasDelTelefono(almacenRoto())).toEqual({});
    expect(crudoRespuestasTelefono(almacenRoto())).toBe("");
  });
  it("sin id de evento no guarda", () => {
    expect(guardarRespuestaEnTelefono("", "fui", almacen())).toBe(false);
  });
  it("cada escritura avisa a quien esté suscrito; al desuscribirse, deja de avisar; un almacén roto no avisa", () => {
    const tel = almacen();
    const escucha = vi.fn();
    const soltar = suscribirseRespuestasTelefono(escucha);
    guardarRespuestaEnTelefono("e1", "fui", tel, 1);
    expect(escucha).toHaveBeenCalledTimes(1);
    guardarRespuestaEnTelefono("e1", "fui", almacenRoto());
    expect(escucha).toHaveBeenCalledTimes(1);
    soltar();
    guardarRespuestaEnTelefono("e1", null, tel, 2);
    expect(escucha).toHaveBeenCalledTimes(1);
  });
});
