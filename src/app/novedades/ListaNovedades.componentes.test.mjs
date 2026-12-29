// OL-549 (bitácora 582): abrir Novedades la da por vista y la vuelve a pintar sin nada por ver; lo que era nuevo al abrir sigue arriba y con su punto
// mientras dura la visita, también al volver de una ficha. Componente real (`ListaNovedades`) en Chrome, con `next/link` y `next/navigation` de mentira.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../../../', import.meta.url));
let dir, server, browser, origin;
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ol549-componentes-'));
  const mocks = {
    'next/navigation': "export function usePathname(){return '/novedades'} export function useSearchParams(){return new URLSearchParams()}",
    'next/link': "import React from 'react';export default function Link(p){return React.createElement('a',p)}",
  };
  await build({ absWorkingDir: root, bundle: true, outfile: join(dir, 'app.js'), jsx: 'automatic', stdin: { resolveDir: root, loader: 'tsx', contents: `
    import React from 'react';import {createRoot} from 'react-dom/client';import {flushSync} from 'react-dom';
    import ListaNovedades from './src/app/novedades/ListaNovedades';
    const n = (clave, orden, fecha, tipo = 'nuevo') => ({ clave, tipo, que: 'Nuevo en Teatro de la Paz', eventoId: clave, eventoSlug: clave, titulo: clave, cuando: 'vie 9', inicio: '2026-10-10T02:00:00Z', fecha, orden });
    const LISTA = [n('b', 2, '2026-10-07T14:00:00Z'), n('a', 1, '2026-10-05T14:00:00Z'), n('visto', 3, '2026-10-07T13:00:00Z'), n('juntos', undefined, '2026-10-06T20:00:00Z', 'juntos')];
    let raiz;
    /** Pinta la lista como la manda el servidor en ese momento, con esas claves por ver. */
    window.pintar = (nuevas, ahora) => flushSync(() => (raiz ??= createRoot(document.getElementById('root'))).render(<ListaNovedades ahora={ahora} lista={LISTA.map((x) => ({ ...x, nueva: nuevas.includes(x.clave) }))}/>));
    window.salir = () => { raiz.unmount(); raiz = null; };
  ` }, plugins: [{ name: 'dobles', setup(b) {
    b.onResolve({ filter: /^next\/(navigation|link)$/ }, a => ({ path: a.path, namespace: 'doble' }));
    b.onLoad({ filter: /.*/, namespace: 'doble' }, a => ({ contents: mocks[a.path], loader: 'tsx', resolveDir: root }));
  } }] });
  const js = await readFile(join(dir, 'app.js'));
  const css = await readFile(join(dir, 'app.css'));
  server = createServer((req, res) => {
    if (req.url === '/app.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); res.end(js); return; }
    if (req.url === '/app.css') { res.writeHead(200, { 'Content-Type': 'text/css' }); res.end(css); return; }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<meta charset="utf-8"><link rel="stylesheet" href="/app.css"><div id="root"></div><script src="/app.js"></script>');
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright-core');
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
});
after(async () => { await browser?.close(); if (server) await new Promise(r => server.close(r)); if (dir) await rm(dir, { recursive: true, force: true }); });

/** Los grupos con sus renglones; los que llevan punto, con «•». */
const ver = (page) => page.locator('section').evaluateAll((ss) => ss.map((s) => `${s.querySelector('h2').textContent}: ${[...s.querySelectorAll('li > a')].map((a) => (getComputedStyle(a, '::after').width === '9px' ? '•' : '') + a.querySelectorAll('span')[1].textContent).join(' ')}`));
const ABIERTA = ['Nuevo de lo que sigues: •a •b', 'Hoy: visto', 'Ayer: •juntos'];
const POR_DIA = ['Hoy: b visto', 'Ayer: juntos', 'Esta semana: a'];

test('lo nuevo al abrir se queda arriba y con su punto cuando ya consta como visto, y al volver de una ficha', async t => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  t.after(() => context.close());
  const page = await context.newPage();
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  await page.goto(origin);
  const pintar = (nuevas, ahora) => page.evaluate(([n, a]) => window.pintar(n, a), [nuevas, ahora]);
  await pintar(['a', 'b', 'juntos'], '2026-10-07T15:00:00Z');
  assert.deepEqual(await ver(page), ABIERTA);
  await pintar([], '2026-10-07T15:00:01Z'); // `MarcarVistas` la dio por vista y Next la volvió a pintar
  assert.deepEqual(await ver(page), ABIERTA);
  await page.evaluate(() => window.salir());
  await pintar([], '2026-10-07T15:20:00Z'); // al volver de una ficha
  assert.deepEqual(await ver(page), ABIERTA);
  await page.evaluate(() => window.salir());
  await pintar([], '2026-10-07T15:31:00Z'); // otra visita
  assert.deepEqual(await ver(page), POR_DIA);
  assert.deepEqual(errores, []);
});

test('otra visita enseña lo suyo, sin lo de la anterior', async t => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  t.after(() => context.close());
  const page = await context.newPage();
  await page.goto(origin);
  const pintar = (nuevas, ahora) => page.evaluate(([n, a]) => window.pintar(n, a), [nuevas, ahora]);
  await pintar(['a'], '2026-10-07T08:00:00Z');
  await page.evaluate(() => window.salir());
  await pintar(['b'], '2026-10-07T15:00:00Z');
  assert.deepEqual(await ver(page), ['Nuevo de lo que sigues: •b', 'Hoy: visto', 'Ayer: juntos', 'Esta semana: a']);
});
