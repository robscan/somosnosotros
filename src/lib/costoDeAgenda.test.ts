import { describe, expect, it } from "vitest";
import { formularioDeEvento, precioDeAgenda } from "./cargaEventos";
import { conNotaDeCosto, costoDeAgenda } from "./costoDeAgenda";
import { claseDeCosto, COOPERACION_SOLIDARIA, costoEnLista, precioEscrito, textoCosto, validarEvento } from "./eventos";

/**
 * OL-441: una sola regla de costo para lo que llega de una agenda. El founder aceptó «Altar vivo, instalación inmersiva» con «Entrada con acceso
 * al museo» y la bandeja dijo «No se publicó: Pon el precio, o marca que es gratis»: lo que no es cifra, gratis ni cooperación queda «Por
 * confirmar» en cualquier clase, y el texto de la agenda no se pierde (va al final de la descripción).
 */
describe("costoDeAgenda (OL-441)", () => {
  it("los seis costos de las agendas", () => {
    for (const opcional of [false, true]) {
      expect(costoDeAgenda("Entrada con acceso al museo", opcional)).toEqual({ costo: "por_confirmar", precio: "", nota: "Entrada con acceso al museo" });
      expect(costoDeAgenda("Gratis con boleto", opcional)).toEqual({ costo: "gratis", precio: "", nota: "Gratis con boleto" });
      expect(costoDeAgenda("Incluida en el boleto", opcional)).toEqual({ costo: "por_confirmar", precio: "", nota: "Incluida en el boleto" });
      expect(costoDeAgenda("Costo de recuperación", opcional)).toEqual({ costo: "cooperacion", precio: "", nota: null });
      expect(costoDeAgenda("$150 general, $100 niños", opcional)).toEqual({ costo: "precio", precio: "150", nota: "$150 general, $100 niños" });
      expect(costoDeAgenda("Donativo", opcional)).toEqual({ costo: "cooperacion", precio: "", nota: null });
    }
  });

  it("una cifra es el precio; con más texto, la primera y el texto a la nota", () => {
    for (const t of ["$150", "150", "150 pesos", "$150.00", "$ 150 MXN"]) expect(costoDeAgenda(t, false), t).toEqual({ costo: "precio", precio: "150", nota: null });
    expect(costoDeAgenda("$1,500", false)).toMatchObject({ costo: "precio", precio: "1500", nota: null });
    expect(costoDeAgenda("Desde $150", false)).toEqual({ costo: "precio", precio: "150", nota: "Desde $150" });
    expect(costoDeAgenda("Gratis para estudiantes; general $50", false)).toEqual({ costo: "precio", precio: "50", nota: "Gratis para estudiantes; general $50" });
    expect(costoDeAgenda("Cuota de recuperación $80", false)).toMatchObject({ costo: "precio", precio: "80" });
    // Un número que no se dice precio no se inventa como precio.
    expect(costoDeAgenda("Para mayores de 18 años", false)).toEqual({ costo: "por_confirmar", precio: "", nota: "Para mayores de 18 años" });
    expect(costoDeAgenda("Entrada libre, cupo limitado a 30 personas", false)).toEqual({ costo: "gratis", precio: "", nota: "Entrada libre, cupo limitado a 30 personas" });
    expect(costoDeAgenda("$0", false)).toEqual({ costo: "gratis", precio: "", nota: null });
  });

  it("gratis, cooperación y «por confirmar» escritos; cualquier otro texto, «Por confirmar» con su nota", () => {
    for (const t of ["Entrada libre", "ENTRADA LIBRE", "Acceso gratuito", "Gratuito", "Sin costo", "Libre", "Gratis"]) expect(costoDeAgenda(t, false), t).toEqual({ costo: "gratis", precio: "", nota: null });
    for (const t of ["Cooperación voluntaria", "Cooperación solidaria", "Aportación voluntaria", "A voluntad", "Cuota de recuperación"]) expect(costoDeAgenda(t, false), t).toEqual({ costo: "cooperacion", precio: "", nota: null });
    // OL-522: la cooperación con cifras guarda sus cifras donde se lee el costo (antes, solo en la nota).
    expect(costoDeAgenda("Donativo sugerido $50", false)).toEqual({ costo: "cooperacion", precio: "", nota: null, texto: "Cooperación sugerida: $50" });
    for (const t of ["Por confirmar", "Por definir", "Costo por confirmar"]) expect(costoDeAgenda(t, false), t).toEqual({ costo: "por_confirmar", precio: "", nota: null });
    for (const t of ["Consultar", "Boletos en taquilla", "Incluido con tu boleto del festival"]) expect(costoDeAgenda(t, false), t).toEqual({ costo: "por_confirmar", precio: "", nota: t });
  });

  it("sin texto: «Por confirmar» donde el costo es opcional y gratis en un evento suelto (como antes)", () => {
    for (const t of [null, undefined, "", "   "]) {
      expect(costoDeAgenda(t, true)).toEqual({ costo: "por_confirmar", precio: "", nota: null });
      expect(costoDeAgenda(t, false)).toEqual({ costo: "gratis", precio: "", nota: null });
    }
  });

  it("nunca deja el evento sin publicar por el precio: lo que manda la regla al formulario pasa `validarEvento` en cualquier clase", () => {
    const base = { titulo: "Altar vivo, instalación inmersiva", fecha: "2026-10-30", hora: "18:00", descripcion: "", lugar: null, sitio: "Plaza de Armas", sitio_lat: 22.15, sitio_lng: -100.97 };
    const textos = ["Entrada con acceso al museo", "Gratis con boleto", "Incluida en el boleto", "Costo de recuperación", "$150 general, $100 niños", "Donativo", "Consultar", "Para mayores de 18 años", "$9,999,999", ""];
    for (const opcional of [false, true])
      for (const t of textos) {
        const c = costoDeAgenda(t, opcional);
        const precio = c.costo === "gratis" ? "Gratis" : c.costo === "cooperacion" ? COOPERACION_SOLIDARIA : c.costo === "precio" ? `$${c.precio}` : null;
        const entrada = formularioDeEvento({ ...base, precio }, null);
        if (c.costo === "por_confirmar") Object.assign(entrada, { gratis: "no", por_confirmar: "si" });
        expect(validarEvento(entrada, undefined, { costoOpcional: opcional || c.costo === "por_confirmar" }).errores, `${t} (${opcional})`).toEqual({});
      }
  });
});

describe("precioDeAgenda: lo que la rutina deja en la propuesta (OL-441)", () => {
  it("«Gratis» y «Cooperación solidaria» cuando es solo eso; lo demás, el texto de la agenda tal cual (su nota no se pierde)", () => {
    expect(precioDeAgenda("Entrada libre")).toBe("Gratis");
    expect(precioDeAgenda("Costo de recuperación")).toBe(COOPERACION_SOLIDARIA);
    expect(precioDeAgenda("Donativo")).toBe(COOPERACION_SOLIDARIA);
    for (const t of ["Entrada con acceso al museo", "Gratis con boleto", "Incluida en el boleto", "$150 general, $100 niños", "Entrada libre, cupo limitado"]) expect(precioDeAgenda(t), t).toBe(t);
    expect(precioDeAgenda("  Entrada   con acceso al museo ")).toBe("Entrada con acceso al museo");
  });

  it("leer otra vez lo que dejó la rutina da el mismo costo y la misma nota", () => {
    for (const t of ["Entrada libre", "Gratis con boleto", "Cooperación voluntaria", "Costo de recuperación", "Donativo", "$150", "$150 general, $100 niños", "Entrada con acceso al museo", "Por confirmar"])
      for (const opcional of [false, true]) {
        const directo = costoDeAgenda(t, opcional);
        const deLaPropuesta = costoDeAgenda(precioDeAgenda(t), opcional);
        expect(deLaPropuesta.costo, t).toBe(directo.costo);
        expect(deLaPropuesta.precio, t).toBe(directo.precio);
        expect(deLaPropuesta.nota, t).toBe(directo.nota);
      }
  });
});

describe("conNotaDeCosto (OL-441)", () => {
  it("el costo de la agenda al final de la descripción, como frase propia", () => {
    expect(conNotaDeCosto("Una instalación inmersiva sobre el Día de Muertos.", "Entrada con acceso al museo", 1000)).toBe("Una instalación inmersiva sobre el Día de Muertos. Costo: Entrada con acceso al museo.");
    expect(conNotaDeCosto("Una instalación inmersiva", "Entrada con acceso al museo", 1000)).toBe("Una instalación inmersiva. Costo: Entrada con acceso al museo.");
    expect(conNotaDeCosto("", "Consultar.", 1000)).toBe("Costo: Consultar.");
    expect(conNotaDeCosto("Algo", null, 1000)).toBe("Algo");
  });

  it("si la descripción ya lo dice, tal cual; si no cabe, se recorta la descripción y no la nota", () => {
    expect(conNotaDeCosto("Recorrido con entrada con acceso al museo.", "Entrada con acceso al museo", 1000)).toBe("Recorrido con entrada con acceso al museo.");
    const larga = "a".repeat(1000);
    const r = conNotaDeCosto(larga, "Entrada con acceso al museo", 1000);
    expect(r.length).toBeLessThanOrEqual(1000);
    expect(r.endsWith("… Costo: Entrada con acceso al museo.")).toBe(true);
  });
});

/**
 * OL-522: lo que se aprueba es lo que se publica. Aprobado «$300 a $700», publicado «$300»; aprobado «Donativo de $400 a $800», publicado
 * «Cooperación solidaria». Un rango se guarda entero; una cooperación con cifras sigue siendo cooperación y sus cifras se ven donde el costo.
 */
describe("rangos y cooperaciones con cifras (OL-522)", () => {
  const publicado = (t: string, opcional = false) => {
    const c = costoDeAgenda(t, opcional);
    const precio = c.costo === "gratis" ? "Gratis" : c.costo === "cooperacion" ? COOPERACION_SOLIDARIA : c.costo === "precio" ? `$${c.precio}` : null;
    const entrada = formularioDeEvento({ titulo: "Obra", fecha: "2026-12-12", hora: "19:00", descripcion: "", lugar: null, sitio: "Plaza de Armas", sitio_lat: 22.15, sitio_lng: -100.97, precio }, null);
    return validarEvento(entrada, undefined, { precioTexto: c.texto ?? null }).datos.precio;
  };

  it("los cinco rangos: el rango entero, normalizado («$300 a $700»), y con costo en los filtros", () => {
    for (const t of ["$300 a $700", "$300 - $700", "$300–$700", "de $300 a $700", "entre 300 y 700 pesos", "Boletos: $300 a $700", "$300 a $700 MXN"]) {
      expect(costoDeAgenda(t, false), t).toEqual({ costo: "precio", precio: "300", nota: null, texto: "$300 a $700" });
      expect(publicado(t), t).toBe("$300 a $700");
      expect(claseDeCosto(publicado(t)), t).toBe("costo");
    }
    expect(costoDeAgenda("$1,500 a $2,000", false)).toMatchObject({ texto: "$1500 a $2000" });
  });

  it("la forma más común de la cartelera de Ciudad de México («Desde $2,818, Hasta $10,000»): rango entero, sin nota y sin coma de miles", () => {
    const casos: [string, string][] = [
      ["Desde $2,818, Hasta $10,000", "$2818 a $10000"],
      ["Desde $350, Hasta $1,600", "$350 a $1600"],
      ["Desde $1,230, Hasta $34,716", "$1230 a $34716"],
    ];
    for (const [t, guardado] of casos) {
      expect(costoDeAgenda(t, false), t).toEqual({ costo: "precio", precio: guardado.slice(1).split(" ")[0], nota: null, texto: guardado });
      expect(publicado(t), t).toBe(guardado);
      expect(precioDeAgenda(t), t).toBe(guardado);
      expect(costoDeAgenda(precioDeAgenda(t), false).texto, t).toBe(guardado);
    }
    // Un precio suelto de mil o más ya se guarda así, sin coma.
    expect(publicado("$1,500")).toBe("$1500");
  });

  it("un rango con más texto:el rango en el costo y el texto entero como nota (antes, «$300» y la nota)", () => {
    for (const t of ["$300 a $700, preventa hasta el 20", "Boletos de $300 a $700 en taquilla"]) {
      expect(costoDeAgenda(t, false), t).toEqual({ costo: "precio", precio: "300", nota: t, texto: "$300 a $700" });
      expect(publicado(t), t).toBe("$300 a $700");
      expect(claseDeCosto(publicado(t)), t).toBe("costo");
      // La propuesta lo guarda tal cual (el texto entero) y volver a leerla da lo mismo.
      expect(precioDeAgenda(t), t).toBe(t);
      expect(costoDeAgenda(precioDeAgenda(t), false), t).toEqual(costoDeAgenda(t, false));
    }
    // Una lista de precios distintos sigue con el primero y su nota.
    expect(costoDeAgenda("$600 y $400; preventa $350", false)).toEqual({ costo: "precio", precio: "600", nota: "$600 y $400; preventa $350" });
    expect(publicado("$600 y $400; preventa $350")).toBe("$600");
  });

  it("lo que no es un rango («$700 a $300», sin «$» ni «pesos», «y» sin «entre») sigue la regla de siempre", () => {
    expect(costoDeAgenda("$700 a $300", false)).toEqual({ costo: "precio", precio: "700", nota: "$700 a $300" });
    expect(costoDeAgenda("De 18 a 25 años", false)).toEqual({ costo: "por_confirmar", precio: "", nota: "De 18 a 25 años" });
    expect(costoDeAgenda("$150 y $100", false)).toEqual({ costo: "precio", precio: "150", nota: "$150 y $100" });
  });

  it("«Donativo de $400 a $800»: cooperación en los filtros, y sus cifras en el costo (no solo en la descripción)", () => {
    expect(costoDeAgenda("Donativo de $400 a $800", false)).toEqual({ costo: "cooperacion", precio: "", nota: null, texto: "Cooperación: $400 a $800" });
    expect(costoDeAgenda("Cooperación voluntaria, sugerida $50", false)).toEqual({ costo: "cooperacion", precio: "", nota: null, texto: "Cooperación sugerida: $50" });
    expect(costoDeAgenda("Cooperación mínima $100", true)).toMatchObject({ costo: "cooperacion", texto: "Cooperación mínima: $100" });
    // Si dice algo más que la cooperación y sus cifras, eso va además a la nota.
    expect(costoDeAgenda("Donativo $50, incluye café", false)).toEqual({ costo: "cooperacion", precio: "", nota: "Donativo $50, incluye café", texto: "Cooperación: $50" });
    const guardado = publicado("Donativo de $400 a $800");
    expect(guardado).toBe("Cooperación: $400 a $800");
    expect(claseDeCosto(guardado)).toBe("cooperacion");
    expect(textoCosto(guardado, false)).toBe("Cooperación: $400 a $800");
    expect(costoEnLista(guardado)).toBe("Cooperación: $400 a $800");
    expect(guardado!.length).toBeLessThanOrEqual(60);
  });

  it("lo demás de OL-441 no cambia: lista de precios, gratis, por confirmar, texto sin cifra, sin texto", () => {
    expect(costoDeAgenda("$150 general, $100 niños", false)).toEqual({ costo: "precio", precio: "150", nota: "$150 general, $100 niños" });
    expect(costoDeAgenda("Entrada libre", false)).toEqual({ costo: "gratis", precio: "", nota: null });
    expect(costoDeAgenda("Por confirmar", false)).toEqual({ costo: "por_confirmar", precio: "", nota: null });
    expect(costoDeAgenda("Consultar", false)).toEqual({ costo: "por_confirmar", precio: "", nota: "Consultar" });
    expect(costoDeAgenda("Cooperación voluntaria", false)).toEqual({ costo: "cooperacion", precio: "", nota: null });
    expect(costoDeAgenda("", false)).toEqual({ costo: "gratis", precio: "", nota: null });
    expect(publicado("$150 general, $100 niños")).toBe("$150");
    expect(publicado("Cooperación voluntaria")).toBe(COOPERACION_SOLIDARIA);
  });

  it("la propuesta guarda el rango y la cooperación como se publicarán, y leerlos otra vez da lo mismo", () => {
    expect(precioDeAgenda("$300 - $700")).toBe("$300 a $700");
    expect(precioDeAgenda("Donativo de $400 a $800")).toBe("Cooperación: $400 a $800");
    expect(precioDeAgenda("Donativo $50, incluye café")).toBe("Donativo $50, incluye café");
    for (const t of ["$300 a $700", "Cooperación: $400 a $800", "Cooperación sugerida: $50"]) expect(costoDeAgenda(precioDeAgenda(t), false).texto, t).toBe(t);
  });

  it("editar sin tocar el costo no pierde las cifras ni cambia la clase; cambiarlo, sí manda", () => {
    for (const guardado of ["$300 a $700", "Cooperación: $400 a $800"]) {
      const cooperacion = guardado.startsWith("Cooperación");
      const entrada = { modo_sitio: "otro", sitio_texto: "Plaza de Armas", sitio_lat: "22.15", sitio_lng: "-100.97", titulo: "Obra", inicio: "2026-12-12T19:00", gratis: "no", cooperacion: cooperacion ? "si" : "no", precio: cooperacion ? "" : "300", precio_texto: guardado };
      expect(validarEvento(entrada, undefined, { eventoActual: { precio: guardado } }).datos.precio, guardado).toBe(guardado);
      // Si no es lo ya guardado (un alta que lo manda por su cuenta), no vale.
      expect(validarEvento(entrada, undefined, { eventoActual: { precio: "$300" } }).datos.precio).toBe(cooperacion ? COOPERACION_SOLIDARIA : "$300");
    }
    // Otro precio: el texto guardado deja de valer.
    const otro = { modo_sitio: "otro", sitio_texto: "Plaza", sitio_lat: "22.15", sitio_lng: "-100.97", titulo: "Obra", inicio: "2026-12-12T19:00", gratis: "no", precio: "400", precio_texto: "$300 a $700" };
    expect(validarEvento(otro, undefined, { eventoActual: { precio: "$300 a $700" } }).datos.precio).toBe("$400");
    expect(precioEscrito("$300 a $700", { cooperacion: true, precio: "" })).toBeNull();
  });
});
