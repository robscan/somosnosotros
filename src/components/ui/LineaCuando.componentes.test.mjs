/** La línea del cuándo de un renglón (`ui/LineaCuando`; OL-555 y OL-562, bitácora 589), con los renglones reales de evento, de lugar y de artista y con
 *  los textos que había en producción el 28 de diciembre de 2026: a ningún ancho ni con la letra al doble se corta la fecha, la hora, el precio o
 *  cuántos van; mientras cabe es una línea; si no, la pieza que no cabe baja entera, alineada con la fecha; ningún renglón empieza ni termina en
 *  « · »; y solo se corta con «…» lo que ni solo cabe en un renglón.
 * PLAYWRIGHT_MODULE=/ruta/playwright-core/index.mjs CHROME_EXECUTABLE=/ruta/chrome node --test este-archivo
 * FOTOS=/carpeta guarda una captura de cada ancho, para mirarla. */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const AHORA = new Date("2026-12-28T18:00:00Z"); // lunes, 12:00 en la ciudad: las fechas de enero llevan su año
const ZONA = "America/Mexico_City";
const EVENTO = { titulo: "Wilson Liu, piano", inicio: "2027-01-23T02:00:00Z", fin: "2027-01-23T03:30:00Z", imagen: null, precio: "$100", lugar_id: null, sitio_texto: "Sala Carlos Chávez", sitio_reservado: false, zona: ZONA, lugar: null, van: 0 };
const ULTIMOS = "Últimos días · hasta el jue 31 de dic";
const CEART = "Entrada general al CEART $80; miércoles entrada libre";
const EVENTOS = [
  { id: "hora", evento: { inicio: "2026-12-30T02:00:00Z", fin: null } },
  { id: "dia", evento: {}, conDia: true },
  { id: "interesa", evento: {}, conDia: true, estado: "me_interesa" },
  { id: "cancelado", evento: { inicio: "2026-12-10T02:00:00Z", fin: "2026-12-10T03:30:00Z" }, conDia: true, cancelado: true },
  // Las exposiciones de Inicio, con su «···» y sin «Voy», tal como salían en producción.
  { id: "va", evento: { precio: null, van: 1 }, cuando: ULTIMOS, menu: true },
  { id: "horario", evento: { precio: null }, cuando: ULTIMOS, nota: "Horario por confirmar", menu: true },
  { id: "libre", evento: { precio: "Entrada libre" }, cuando: "Últimos días · hasta el dom 3 de ene de 2027", menu: true },
  { id: "ceart", evento: { precio: CEART }, cuando: "Hasta el vie 29 de ene de 2027", menu: true },
  { id: "periodo", evento: { precio: "$40" }, cuando: "Del 27 de ene de 2027 al 27 de abr de 2027", menu: true },
  // Un taller en su día: «···» y «Voy», la línea más angosta de la app.
  { id: "taller", evento: { precio: "$350", van: 2 }, cuando: "5:00–7:00 pm", horas: true, nota: "Sesión 1 de 3", menu: true, voy: true },
];
const LUGARES = [
  { id: "proximo", proximo: { id: "a", titulo: "Ópera", inicio: "2027-01-27T16:30:00Z", zona: ZONA } },
  { id: "expo", enCurso: { id: "b", titulo: "Vía libre", inicio: "2026-10-01T16:00:00Z", fin: "2027-02-25T00:00:00Z", zona: ZONA, clase: "exposicion" } },
];
const ARTISTA = { id: "artista", slug: "artista", nombre: "Avatar", foto: null, disciplina: "musica", detalle: null, tipo: "grupo", proxima: { id: "c", inicio: "2027-01-25T03:00:00Z", sitio: "Teatro de la Paz", zona: ZONA } };
let browser, server, dir, origin;

const mocks = {
  "next/image": "import React from 'react';export default function Image({quality,...p}){return React.createElement('img',p)}",
  "next/link": "import React from 'react';export function useLinkStatus(){return {pending:false}}export default function Link(p){return React.createElement('a',p)}",
};

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "lineacuando-componentes-"));
  await build({
    absWorkingDir: root,
    bundle: true,
    outfile: join(dir, "app.js"),
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
      import React from 'react';import {createRoot} from 'react-dom/client';
      import RenglonEvento from './src/components/RenglonEvento';import RenglonLugar from './src/components/RenglonLugar';import RenglonArtista from './src/components/RenglonArtista';
      import './src/app/globals.css';
      import { MenuExposicion } from './src/components/inicio/RespuestasExposicion';
      const boton = (objeto) => ({ objeto, decidido: false, nombreAccesible: 'Decidir', alTocar() {} });
      createRoot(document.getElementById('root')).render(
        <main style={{ containerType: 'inline-size' }}>
          <ul style={{ listStyle: 'none', padding: '0 20px' }}>
            {${JSON.stringify(EVENTOS)}.map(({ id, evento, menu, voy = !menu, ...p }) => <RenglonEvento key={id} evento={{ ...${JSON.stringify(EVENTO)}, id, ...evento }} boton={voy ? boton('evento') : undefined} accion={menu && <MenuExposicion titulo={id} onResponder={() => {}} />} {...p} />)}
            {${JSON.stringify(LUGARES)}.map((l) => <RenglonLugar key={l.id} lugar={{ nombre: 'Museo del Ferrocarril', tipo: 'museo', direccion: 'Sierra Leona 550', portada: null, privado: false, ...l }} boton={boton('lugar')} />)}
            <RenglonArtista artista={${JSON.stringify(ARTISTA)}} boton={boton('artista')} />
          </ul>
        </main>
      );`,
    },
    plugins: [{
      name: "dobles",
      setup(b) {
        b.onResolve({ filter: /.*/ }, (a) => (a.path in mocks ? { path: a.path, namespace: "mock" } : undefined));
        b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "js", resolveDir: root }));
      },
    }],
  });
  const assets = new Map([
    ["/", ["text/html", '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.css"><style>:root{--fuente-bricolage:Arial}</style><div id="root"></div><script src="/app.js"></script>']],
    ["/app.js", ["text/javascript", await readFile(join(dir, "app.js"))]],
    ["/app.css", ["text/css", await readFile(join(dir, "app.css"))]],
  ]);
  server = createServer((req, res) => {
    const a = assets.get(req.url);
    res.writeHead(a ? 200 : 404, { "Content-Type": `${a?.[0] ?? "text/plain"}; charset=utf-8` });
    res.end(a?.[1] ?? "");
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  origin = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((r) => server.close(r));
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function abrir(t, ancho, letra) {
  const context = await browser.newContext({ viewport: { width: ancho, height: 1400 }, timezoneId: ZONA });
  t.after(() => context.close());
  const p = await context.newPage();
  await p.clock.setFixedTime(AHORA);
  await p.goto(origin);
  await p.locator("li").first().waitFor();
  if (letra) await p.evaluate((l) => (document.documentElement.style.fontSize = l), letra);
  if (process.env.FOTOS) await p.screenshot({ path: join(process.env.FOTOS, `linea-${ancho}${letra ? "-letra" : ""}.png`), fullPage: true });
  return p;
}

/** Cada línea del cuándo, como se ve: sus piezas (las del cuándo y, en gris, las de después) con el renglón en que cae cada una, sus puntos, el icono. */
async function lineas(t, ancho, letra) {
  return medir(await abrir(t, ancho, letra));
}
async function medir(p) {
  return Object.fromEntries(
    await p.locator("li").evaluateAll((lis) =>
      lis.map((li) => {
        const linea = [...li.querySelectorAll("small > span")].find((s) => s.querySelector(":scope > b"));
        const caja = linea.getBoundingClientRect();
        const estilo = getComputedStyle(linea);
        const alto = parseFloat(estilo.lineHeight);
        const fila = (y) => Math.floor((y - caja.top) / alto);
        const deTexto = (n) => { // solo la letra, sin el icono ni el fondo del sello
          const r = document.createRange(), w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), todos = [];
          while (w.nextNode()) { r.selectNodeContents(w.currentNode); todos.push(...r.getClientRects()); }
          return todos.filter((q) => q.width > 0);
        };
        const piezas = [...linea.querySelectorAll(":scope > b, :scope > span:not([class])")].map((s) => {
          const r = deTexto(s);
          return {
            t: s.textContent,
            gris: s.tagName === "SPAN",
            filas: [...new Set(r.map((q) => fila(q.top + q.height / 2)))],
            x: Math.round(Math.min(...r.map((q) => q.left)) - caja.left),
            fin: Math.max(...r.map((q) => q.right)) - caja.left,
            // Cortada con «…», y cuánto mediría entera.
            cortada: s.scrollWidth > s.clientWidth,
            entera: s.scrollWidth,
            fuera: s.scrollWidth > s.clientWidth ? 0 : r.filter((q) => q.right > caja.right + 0.5 || q.left < caja.left - 0.5 || q.bottom > caja.bottom + 2).length,
          };
        });
        // Cada punto: cuánto ocupa (nada, si cayó al borde de un renglón) y si las dos piezas que separa comparten renglón.
        const puntos = [...linea.querySelectorAll(":scope > i")].map((i) => {
          const antes = deTexto(i.previousElementSibling).at(-1), despues = deTexto(i.nextElementSibling)[0];
          return { ancho: i.getBoundingClientRect().width / parseFloat(estilo.fontSize), juntas: fila(antes.top + antes.height / 2) === fila(despues.top + despues.height / 2), pinta: getComputedStyle(i, "::before").content, color: getComputedStyle(i).color };
        });
        const icono = linea.querySelector(":scope > svg, :scope > b > svg").getBoundingClientRect();
        return [li.querySelector("a").getAttribute("href").split("/").pop(), {
          texto: piezas.filter((x) => !x.gris).map((x) => x.t).join(" "),
          despues: piezas.filter((x) => x.gris).map((x) => x.t),
          filas: Math.round(caja.height / alto),
          cabe: linea.clientWidth - parseFloat(estilo.paddingLeft),
          sangria: Math.round(parseFloat(estilo.paddingLeft)),
          piezas,
          puntos,
          gris: getComputedStyle(linea.querySelector(":scope > span:not([class])") ?? linea).color,
          icono: { fila: fila(icono.top + icono.height / 2), x: Math.round(icono.left - caja.left) },
          boton: li.querySelector("button").getBoundingClientRect().left >= caja.right - 0.5,
        }];
      }),
    ),
  );
}
const ANCHOS = [[430], [390], [375], [360], [320], [390, "200%"]];
const en = (id, ancho, letra) => `${id} a ${ancho}${letra ? ` con la letra al ${letra}` : ""}`;

test("a ningún ancho se corta la fecha o la hora, ni con la letra al doble; el texto es el de siempre", async (t) => {
  for (const [ancho, letra] of ANCHOS) {
    const l = await lineas(t, ancho, letra);
    assert.deepEqual(Object.keys(l), ["hora", "dia", "interesa", "cancelado", "va", "horario", "libre", "ceart", "periodo", "taller", "proximo", "expo", "artista"]);
    for (const [id, x] of Object.entries(l)) {
      assert.equal(x.piezas.reduce((n, q) => n + q.fuera, 0), 0, `${en(id, ancho, letra)}: algo queda fuera de su línea`);
      assert.ok(x.piezas.filter((q) => !q.gris).every((q) => !q.cortada), `${en(id, ancho, letra)}: el cuándo no se corta nunca`);
      assert.ok(x.boton, `${en(id, ancho, letra)}: la línea no llega al botón`);
      assert.equal(x.icono.fila, x.piezas[0].filas[0], `${en(id, ancho, letra)}: el icono va con su fecha`);
    }
    assert.equal(l.hora.texto, "8:00 pm");
    assert.equal(l.dia.texto, "vie 22 de ene de 2027 8:00–9:30 pm");
    assert.equal(l.cancelado.texto, "Se canceló mié 9 de dic 8:00–9:30 pm");
    assert.equal(l.proximo.texto, "Próximo: mié 27 de ene de 2027 10:30 am");
    assert.equal(l.expo.texto, "Exposición hasta el mié 24 de feb de 2027");
    assert.equal(l.artista.texto, "Próximo: dom 24 de ene de 2027 9:00 pm");
    assert.deepEqual(l.va.despues, ["1 va"]);
    assert.deepEqual(l.horario.despues, ["Horario por confirmar"]);
    assert.deepEqual(l.taller.despues, ["Sesión 1 de 3", "$350", "2 van"]);
    assert.deepEqual(l.artista.despues, ["Teatro de la Paz"]);
  }
});

test("lo de después se ve entero o baja a su renglón: nunca se aplasta contra el borde (OL-562)", async (t) => {
  for (const [ancho, letra] of ANCHOS) {
    for (const [id, x] of Object.entries(await lineas(t, ancho, letra))) {
      for (const q of x.piezas.filter((q) => q.gris)) {
        // Con la letra grande nada se corta: lo que no cabe sigue en el renglón de abajo.
        if (letra) assert.equal(q.cortada, false, `${en(id, ancho, letra)}: «${q.t}» se corta`);
        // Si no, solo se corta lo que ni solo cabe en un renglón, y nada se parte en dos.
        else assert.deepEqual([q.cortada, q.filas.length], [q.entera > Math.ceil(x.cabe), 1], `${en(id, ancho)}: «${q.t}» mide ${q.entera} y caben ${x.cabe}`);
      }
    }
  }
  // Lo que se veía en producción a 390 y a 375: «· 1 va», «· Horario p…», «· En…».
  for (const ancho of [390, 375]) {
    const { va, horario, libre, ceart, taller } = await lineas(t, ancho);
    for (const x of [va, horario, libre, taller]) assert.ok(x.piezas.every((q) => !q.cortada), `${x.texto} a ${ancho}: todo se lee entero`);
    assert.ok(ceart.piezas.at(-1).cortada, "un precio de 53 letras no cabe ni solo: ese sí se corta, en su renglón");
    assert.equal(ceart.piezas.at(-1).x, ceart.sangria, "y empieza donde la fecha");
  }
});

test("ningún renglón empieza ni termina en « · »: el punto solo se ve entre dos piezas del mismo renglón", async (t) => {
  let alBorde = 0;
  for (const [ancho, letra] of ANCHOS) {
    for (const [id, x] of Object.entries(await lineas(t, ancho, letra))) {
      for (const [i, punto] of x.puntos.entries()) {
        assert.equal(punto.pinta, '"·"');
        assert.equal(punto.ancho > 0, punto.juntas, `${en(id, ancho, letra)}: el punto ${i + 1} ${punto.juntas ? "no se ve entre dos piezas juntas" : "se queda al borde de un renglón"}`);
        if (punto.juntas) assert.ok(punto.ancho > 0.4 && punto.ancho < 0.75, `${en(id, ancho, letra)}: el punto ${i + 1} ocupa ${punto.ancho} letras`);
        else alBorde++;
      }
    }
  }
  assert.ok(alBorde > 20, "la prueba pasa por renglones partidos");
});

test("mientras cabe es una línea, con sus puntos; lo de después va en gris, y su punto también", async (t) => {
  for (const ancho of [430, 390, 375, 360, 320]) {
    const { hora } = await lineas(t, ancho);
    assert.equal(hora.filas, 1, `«8:00 pm · $100» a ${ancho}`);
    assert.ok(hora.puntos.every((q) => q.juntas && q.ancho > 0));
  }
  const { va } = await lineas(t, 390);
  assert.equal(va.puntos.at(-1).color, va.gris, "el punto que precede a lo gris es gris");
  assert.notEqual(va.puntos[0].color, va.gris, "y el que separa dos piezas del cuándo, del color del cuándo");
});

test("lo que baja, baja entero y alineado con la fecha", async (t) => {
  for (const ancho of [390, 375, 360, 320]) {
    for (const [id, x] of Object.entries(await lineas(t, ancho))) {
      if (id === "interesa") continue; // con la etiqueta delante, la sangría es la de la etiqueta (abajo)
      const primeras = Object.values(Object.groupBy(x.piezas, (q) => q.filas[0])).map((fila) => fila[0]);
      // La primera pieza de «Se canceló» es su sello, que trae su propio relleno: las demás empiezan en la sangría.
      for (const q of primeras.filter((q) => q !== x.piezas[0] || id !== "cancelado")) assert.equal(q.x, x.sangria, `${en(id, ancho)}: «${q.t}» empieza su renglón donde la fecha`);
      assert.ok(x.icono.x < x.sangria, `${en(id, ancho)}: el icono, a la izquierda de la fecha`);
    }
  }
});

test("en un teléfono angosto el año baja con lo que sigue: un renglón menos", async (t) => {
  const { dia, proximo, artista, expo, libre } = await lineas(t, 360);
  assert.equal(dia.filas, 2);
  for (const x of [proximo, artista]) assert.deepEqual(x.piezas.slice(0, 2).map((q) => [q.t, q.filas]), [[x.piezas[0].t, [0]], ["de 2027", [1]]], x.texto);
  assert.equal(proximo.filas, 2);
  assert.deepEqual(libre.piezas.map((q) => q.t), ["Últimos días", "hasta el dom 3 de ene", "de 2027", "Entrada libre"]);
  // Sin nada detrás, el año no se suelta: la fecha parte por dentro, repartida, y «2027» no se queda solo.
  assert.deepEqual(expo.piezas.map((q) => [q.t, q.filas]), [["Exposición hasta el mié 24 de feb de 2027", [0, 1]]]);
});

test("«Te interesa» y «Se canceló» van delante, y la fecha y la hora bajan enteras", async (t) => {
  const { interesa, cancelado } = await lineas(t, 360);
  for (const x of [interesa, cancelado]) {
    assert.ok(x.filas <= 3, x.texto);
    assert.ok(x.piezas.every((q) => q.filas.length === 1), `${x.texto}: ninguna pieza parte por dentro`);
  }
  assert.deepEqual(cancelado.piezas.map((q) => q.t), ["Se canceló", "mié 9 de dic", "8:00–9:30 pm", "$100"]);
});
