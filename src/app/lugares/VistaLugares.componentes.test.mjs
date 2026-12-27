/** OL-279: HTML y hydrateRoot de la Vista, Lista, Hoja, Cabecera y memoria reales. Solo se dobla Mapbox y los servicios externos.
 * Extras controlados, sin cuenta/red reales: encuadre tardío, sesión, revalidación sin remontar, filtros (OL-550: viven en la dirección, un toque los
 * pone y un toque los quita), ficha, ciudad y regreso.
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { build } from 'esbuild';
const root = fileURLToPath(new URL('../../../', import.meta.url));
let browser, server, dir, origin;
const comunes = `
import React,{useState} from 'react';
import VistaLugares from './src/app/lugares/VistaLugares';import './src/app/globals.css';
export const ciudad={slug:'san-luis-potosi',nombre:'San Luis Potosí',centro:{lat:22.14,lng:-100.97},zoom:13,zona:'America/Mexico_City'};
export const lugares=Array.from({length:25},(_,i)=>({id:'l'+i,slug:'espacio-'+String(i).padStart(2,'0'),nombre:'Espacio '+String(i).padStart(2,'0'),tipo:i%2?'galeria':'museo',direccion:'Calle de prueba 123',lat:22.14+i*0.004,lng:-100.97,portada:null,proximo:null,privado:false}));
const pendientes=()=>new Promise(()=>{});
export const props={lugares,ciudad,ciudades:[{...ciudad,lugares:25,eventos:0}],extras:pendientes(),hoy:'2026-10-07',abrirFicha:async(id)=>{window.qa.fichas.push(id);return {cuerpo:<div data-cuerpo><ul data-datos><li>Datos públicos de prueba</li></ul><div style={{height:900}}>Contenido de la ficha</div></div>,opciones:null,seguir:null}}};
`;
const mocks = {
  'next/image': "import React from 'react';export default function Image({quality,fill,priority,unoptimized,...p}){return React.createElement('img',p)}",
  'next/link': "import React from 'react';export function useLinkStatus(){return {pending:false}}export default function Link(p){return React.createElement('a',p)}",
  // Como en Next: quien cambia la dirección con history.replaceState hace que useSearchParams se entere.
  'next/navigation': `import {useMemo,useSyncExternalStore} from 'react';
    const oyentes=new Set(),suscribir=o=>{oyentes.add(o);return()=>oyentes.delete(o)};
    if(typeof window!=='undefined'){const poner=history.replaceState.bind(history);history.replaceState=(...a)=>{poner(...a);oyentes.forEach(o=>o())}}
    export const useSearchParams=()=>{const q=useSyncExternalStore(suscribir,()=>location.search,()=>'');return useMemo(()=>new URLSearchParams(q),[q])};
    export const useRouter=()=>({push(url){window.qa.rutas.push(url)},replace(){}});export const usePathname=()=>'/lugares';`,
  '@/components/Mapa': `import React,{useEffect} from 'react';export default function Mapa(p){
    useEffect(()=>{window.qa.montajes++;return ()=>window.qa.desmontajes++},[]);
    window.qa.mapa=p;window.qa.encuadres.push(p.encuadre);
    return <div data-mapa-prueba style={{height:'100%'}}/>;
  }`,
  '@/app/lugares/acciones': "export async function cambiarSeguimiento(id,valor){window.qa.seguir.push({id,valor});return true}",
  '@/app/artistas/acciones': "export async function cambiarSeguimientoArtista(){return true}",
  '@/lib/useAvisosTelefono': "export function usePlataforma(){return null} export function useEstadoPush(){return [null,()=>{}]} export function useInstalarApp(){return {puede:false,instalar:async()=>false}}",
  '@/lib/pushCliente': "export function disponibilidadPush(){return 'no-soportado'} export async function suscribirPush(){return {ok:false,motivo:'fallo'}}",
  '@/app/avisos/acciones': "export async function elegirAvisos(){return true}",
  '@/app/perfil/acciones': "export async function guardarSuscripcionPush(){return true}",
  './HojaInstalar': 'export default function HojaInstalar(){return null}',
};
const plugin={name:'dobles',setup(b){b.onResolve({filter:/.*/},a=>a.path in mocks?{path:a.path,namespace:'mock'}:undefined);b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:mocks[a.path],loader:'tsx',resolveDir:root}));}};
before(async()=>{
  dir=await mkdtemp(join(tmpdir(),'vista-lugares-ssr-'));
  await build({absWorkingDir:root,bundle:true,outfile:join(dir,'ssr.cjs'),platform:'node',format:'cjs',jsx:'automatic',stdin:{resolveDir:root,loader:'tsx',contents:comunes+`import {renderToString} from 'react-dom/server';export const pintar=()=>renderToString(<VistaLugares {...props}/>);`},plugins:[plugin]});
  const require=createRequire(import.meta.url);const html=require(join(dir,'ssr.cjs')).pintar();
  assert.equal((html.match(/href="\/lugares\/espacio-/g)||[]).length,20,'HTML real, antes de hidratar');
  await build({absWorkingDir:root,bundle:true,outfile:join(dir,'app.js'),jsx:'automatic',stdin:{resolveDir:root,loader:'tsx',contents:comunes+`
    import {hydrateRoot} from 'react-dom/client';
    window.qa={rutas:[],fichas:[],seguir:[],montajes:0,desmontajes:0,encuadres:[],errores:[]};
    function App(){const [p,setP]=useState(props);const [vez,setVez]=useState(0);
      window.qa.resolver=(conSesion=true)=>setP(x=>({...x,extras:Promise.resolve({conSesion,seguidos:conSesion?['l0']:null,avisos:conSesion?{cuenta:'cuenta-prueba',preguntado:true,correo:'p...@example.com',llavePush:''}:null,destacados:[{id:'l24'}]})}));
      window.qa.ciudad=()=>setP(x=>({...x,ciudad:{...ciudad,slug:'otra-ciudad',nombre:'Otra ciudad',centro:{lat:21,lng:-102}},lugares:[{...lugares[1],id:'otra',slug:'otro-espacio',nombre:'Otro espacio',lat:21,lng:-102}]}));
      window.qa.volver=()=>setVez(v=>v+1);
      return <VistaLugares key={vez} {...p}/>;
    }
    hydrateRoot(document.getElementById('root'),<App/>,{onRecoverableError:e=>window.qa.errores.push(String(e))});
  `},plugins:[plugin]});
  const assets=new Map([
    ['/', ['text/html', `<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.css"><style>:root{--fuente-bricolage:Arial;--barra-flujo:0px;--nav-abajo:0px}</style><div id="root">${html}</div><script src="/app.js"></script>`]],
    ['/app.js',['text/javascript',await readFile(join(dir,'app.js'))]],['/app.css',['text/css',await readFile(join(dir,'app.css'))]],
  ]);
  server=createServer((req,res)=>{const a=assets.get(req.url.split('?')[0]);res.writeHead(a?200:404,{'Content-Type':`${a?.[0]??'text/plain'}; charset=utf-8`});res.end(a?.[1]??'');});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));origin=`http://127.0.0.1:${server.address().port}`;
  const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright-core');
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE});
});
after(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));if(dir)await rm(dir,{recursive:true,force:true});});
async function abrir(width=390,consulta=''){const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});const page=await ctx.newPage();page.setDefaultTimeout(8000);const errores=[];page.on('pageerror',e=>errores.push(e.message));await page.goto(origin+'/'+consulta);await page.waitForFunction(()=>window.qa?.resolver&&(innerWidth>=792||document.querySelector('[data-hoja]')));return {ctx,page,errores};}
const lista=page=>page.locator('section[aria-label="Lugares"]');
async function resolver(page,conSesion=true){await page.evaluate(v=>window.qa.resolver(v),conSesion);await page.locator('[data-mapa-prueba]').waitFor();}
async function filtros(page){await page.getByRole('button',{name:'Filtros',exact:true}).click();return page.getByRole('dialog',{name:'Filtros'});}

for(const ancho of [320,390,1280])test(`HTML hidratado a ${ancho}: extras pendientes, después sesión y encuadre, sin remontar lista/mapa`,async()=>{
  const {ctx,page,errores}=await abrir(ancho);
  assert.equal(await lista(page).count(),1);assert.ok(await lista(page).locator('a[href^="/lugares/"]').count()>=20);
  assert.equal(await page.getByRole('button',{name:/^(Seguir|Sigues) —/}).count(),0);
  assert.equal(await page.locator('[data-mapa-prueba]').count(),0);
  await page.evaluate(()=>window.qa.lista=document.querySelector('section[aria-label="Lugares"]'));
  await resolver(page);
  assert.equal(await page.getByRole('button',{name:'Sigues — Espacio 00',exact:true}).count(),1);
  assert.equal(await page.evaluate(()=>window.qa.lista===document.querySelector('section[aria-label="Lugares"]')),true);
  assert.equal(await page.evaluate(()=>window.qa.mapa.encuadre.puntos.some(p=>p.id==='l24')),true,'destacado lejano incluido al primer encuadre');
  await page.evaluate(()=>window.qa.resolver(false));
  await page.getByRole('button',{name:'Seguir — Espacio 00',exact:true}).waitFor({state:'attached'});
  assert.deepEqual(await page.evaluate(()=>[window.qa.montajes,window.qa.desmontajes]),[1,0]);
  assert.equal(await page.evaluate(()=>window.qa.lista===document.querySelector('section[aria-label="Lugares"]')),true);
  assert.deepEqual(await page.evaluate(()=>window.qa.errores),[]);assert.deepEqual(errores,[]);
  await ctx.close();
});

test('sesión: seguir, Solo lo que sigo, ficha y enlace modificado conservan su contrato',async()=>{
  const {ctx,page,errores}=await abrir();await resolver(page);
  await (await filtros(page)).getByRole('button',{name:'Solo lo que sigo 1'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('section[aria-label="Lugares"] a[href^="/lugares/"]').length===1);
  assert.equal(new URL(page.url()).search,'?filtro=siguiendo');
  await page.getByRole('button',{name:'Quitar Solo lo que sigo'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('section[aria-label="Lugares"] a').length>=20);
  const link=lista(page).locator('a[href="/lugares/espacio-00"]');
  assert.equal(await link.evaluate(a=>{
    let interceptado;
    // Después del handler real de React, contener la navegación nativa solo para mantener el navegador de prueba aquí.
    document.addEventListener('click',e=>{interceptado=e.defaultPrevented;e.preventDefault()},{once:true});
    a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:true}));
    return interceptado;
  }),false,'click modificado no se intercepta');
  assert.deepEqual(await page.evaluate(()=>window.qa.fichas),[]);
  await link.click();await page.getByRole('article',{name:'Ficha de Espacio 00'}).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.qa.fichas),['espacio-00']);
  await page.getByRole('button',{name:'Cerrar la ficha'}).click();await page.locator('[data-ficha-hoja]').waitFor({state:'detached'});
  await page.evaluate(()=>window.qa.mapa.onGesto());
  await page.waitForFunction(()=>document.querySelector('[data-hoja]').dataset.hoja==='recogida');
  await (await filtros(page)).getByRole('button',{name:'Galería 12'}).click();
  await page.waitForFunction(()=>document.querySelector('[data-hoja]').dataset.hoja==='asoma');
  assert.equal(await lista(page).locator('a').count(),12);assert.equal(new URL(page.url()).searchParams.get('tipo'),'galeria');
  await page.getByRole('button',{name:'Quitar Galería'}).click();await page.waitForFunction(()=>location.search==='');
  await page.getByRole('button',{name:'Seguir — Espacio 01',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>window.qa.seguir),[{id:'l1',valor:true}]);assert.deepEqual(await page.evaluate(()=>window.qa.rutas),[]);
  assert.deepEqual(errores,[]);await ctx.close();
});

test('sin sesión: un enlace con «Solo lo que sigo» no vacía la lista ni enseña su chip; Seguir lleva a Entrar',async()=>{
  const {ctx,page}=await abrir(390,'?filtro=siguiendo&tipo=museo');await resolver(page,false);
  await page.getByRole('button',{name:'Seguir — Espacio 00',exact:true}).waitFor({state:'attached'});
  assert.equal(await lista(page).locator('a').count(),13,'los museos: el otro filtro del enlace sí cuenta');
  assert.equal(await page.getByRole('button',{name:'Quitar Museo'}).count(),1);assert.equal(await page.getByText('Solo lo que sigo').count(),0);
  const dlg=await filtros(page);assert.equal(await dlg.getByText('Solo lo que sigo').count(),0);await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Seguir — Espacio 00',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.qa.rutas.at(-1)),'/entrar?siguiente=%2Flugares%2Fl0%3Faccion%3Dseguir');
  assert.deepEqual(await page.evaluate(()=>window.qa.seguir),[]);await ctx.close();
});

test('OL-550: con dos cosas puestas, «Quitar todo» junto a la cantidad y el orden en corto; se quitan de una vez y «Deshacer» las repone',async()=>{
  const {ctx,page,errores}=await abrir(320,'?tipo=museo&filtro=siguiendo');await resolver(page);
  await page.waitForFunction(()=>document.querySelectorAll('section[aria-label="Lugares"] a[href^="/lugares/"]').length===1);
  assert.equal(await page.getByRole('button',{name:'Próximos primero'}).innerText(),'Próximos','en corto a la vista; el lector de pantalla lo oye entero');
  const historial=await page.evaluate(()=>history.length);
  await page.getByRole('button',{name:'Quitar todo'}).click();
  await page.waitForFunction(()=>location.search===''&&document.querySelectorAll('section[aria-label="Lugares"] a').length>=20);
  assert.equal(await page.getByRole('button',{name:'Próximos primero'}).innerText(),'Próximos primero');
  await page.getByText('Quitaste 2 filtros').waitFor();
  await page.getByRole('button',{name:'Deshacer'}).click();
  await page.waitForFunction(()=>location.search==='?tipo=museo&filtro=siguiendo'&&document.querySelectorAll('section[aria-label="Lugares"] a[href^="/lugares/"]').length===1);
  assert.equal(await page.evaluate(()=>history.length),historial,'filtrar no es navegar');
  assert.deepEqual(errores,[]);await ctx.close();
});

test('OL-550: con «Solo lo que sigo» en la dirección, hasta saber qué sigue la persona la hoja espera en gris y no dice que no hay ninguno',async()=>{
  const {ctx,page,errores}=await abrir(390,'?filtro=siguiendo');
  await page.getByRole('button',{name:'Quitar Solo lo que sigo'}).waitFor();
  assert.equal(await page.locator('[data-hoja] h2').innerText(),'25 lugares','la muestra solo mide: el lector de pantalla no la oye');
  assert.equal(await page.locator('[data-hoja] h2 > [aria-hidden="true"]').count(),1);assert.equal(await page.locator('[data-hoja] li[aria-hidden="true"]').count(),6);
  assert.equal(await page.getByText(/Ningún lugar|^Quitar Solo/).count(),0);assert.equal(await page.getByRole('heading',{name:/lugar/}).count(),0);
  await resolver(page);
  await page.getByRole('heading',{name:'1 lugar',exact:true}).waitFor();
  assert.equal(await lista(page).locator('a[href^="/lugares/"]').count(),1);assert.equal(await page.locator('[data-hoja] li[aria-hidden="true"]').count(),0);
  // Con tan poca lista la caja de la hoja no cambia de tamaño, y aun así toma la altura de lo que llegó: dos renglones y medio, con el título del grupo.
  await page.waitForTimeout(200);
  const [asoma,pide]=await page.evaluate(()=>{const h=document.querySelector('[data-hoja]'),li=h.querySelector('li').getBoundingClientRect();return [h.scrollTop,li.top-h.querySelector('h2').parentElement.getBoundingClientRect().bottom+2.5*li.height].map(Math.round)});
  assert.ok(Math.abs(asoma-pide)<=1,`asoma ${asoma} y su lista pide ${pide}`);
  assert.deepEqual(await page.evaluate(()=>window.qa.errores),[]);assert.deepEqual(errores,[]);await ctx.close();
});

test('OL-550: si nada coincide, la hoja dice qué filtro quitar y cuántos aparecen',async()=>{
  const {ctx,page,errores}=await abrir(390,'?tipo=galeria&filtro=siguiendo');await resolver(page);
  await page.getByRole('heading',{name:'Ningún lugar'}).waitFor();
  const hoja=page.locator('[data-hoja]');
  assert.deepEqual(await hoja.getByRole('button').filter({hasText:/^Quitar/}).allInnerTexts(),['Quitar Solo lo que sigo · 12 lugares','Quitar Galería · 1 lugar'],'lo que más da, primero');
  assert.equal(await page.locator('button[aria-haspopup="menu"]').count(),0,'sin lista no hay orden que elegir');
  await page.waitForTimeout(200);
  assert.equal(await hoja.evaluate(h=>Math.round(innerHeight-h.querySelector('h2').parentElement.nextElementSibling.getBoundingClientRect().bottom)),0,'la hoja asoma lo justo, sin hueco debajo');
  await hoja.getByRole('button',{name:'Quitar Galería · 1 lugar'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('section[aria-label="Lugares"] a[href^="/lugares/"]').length===1);
  assert.equal(new URL(page.url()).search,'?filtro=siguiendo');
  assert.deepEqual(errores,[]);await ctx.close();
});

test('OL-550: al filtrar con la lista a pantalla completa y bajada, empieza desde arriba, pegada a la cabecera y sin huecos; al quitarlo, igual',async()=>{
  const {ctx,page,errores}=await abrir();await resolver(page);
  const como=()=>page.evaluate(()=>{const hoja=document.querySelector('[data-hoja]'),alto=(q)=>document.querySelector(q).getBoundingClientRect();
    return {hoja:hoja.dataset.hoja,entre:Math.round(alto('[data-hoja] h2').top-alto('header').bottom),primera:Math.round(alto('section[aria-label="Lugares"] li').top-alto('[data-hoja] h2').bottom)}});
  const asa=page.getByRole('button',{name:'Subir o bajar la lista'});
  while(await page.evaluate(()=>document.querySelector('[data-hoja]').dataset.hoja)!=='llena'){await asa.click();await page.waitForTimeout(100);}
  await page.waitForTimeout(200);const arriba=await como();
  await page.evaluate(()=>{const h=document.querySelector('[data-hoja]');h.scrollTop+=600});await page.waitForTimeout(200);
  assert.ok((await como()).entre<-500,'la lista va bajada');
  await (await filtros(page)).getByRole('button',{name:'Museo 13'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('section[aria-label="Lugares"] a[href^="/lugares/"]').length===13);await page.waitForTimeout(200);
  assert.deepEqual(await como(),arriba,'con una fila más en la cabecera, la hoja llena empieza donde ella acaba');
  await page.evaluate(()=>{const h=document.querySelector('[data-hoja]');h.scrollTop+=300});await page.waitForTimeout(200);
  await page.getByRole('button',{name:'Quitar Museo'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('section[aria-label="Lugares"] a[href^="/lugares/"]').length>=20);await page.waitForTimeout(200);
  assert.deepEqual(await como(),arriba);
  assert.deepEqual(errores,[]);await ctx.close();
});

test('OL-550: la dirección manda: cambiarla desde fuera (la pestaña Lugares, Atrás) filtra la lista y el mapa',async()=>{
  const {ctx,page,errores}=await abrir();await resolver(page);
  const mapa=()=>page.evaluate(()=>window.qa.mapa.lugares.length);
  await page.evaluate(()=>history.replaceState(null,'','/?tipo=galeria'));
  await page.getByRole('button',{name:'Quitar Galería'}).waitFor();assert.equal(await mapa(),12);
  await page.evaluate(()=>history.replaceState(null,'','/'));
  await page.getByRole('button',{name:'Quitar Galería'}).waitFor({state:'detached'});assert.equal(await mapa(),25);
  assert.deepEqual(errores,[]);await ctx.close();
});

test('cambio de ciudad y regreso conservan hoja, enlaces y encuadre',async()=>{
  const {ctx,page}=await abrir();await resolver(page);await page.evaluate(()=>window.qa.ciudad());
  await lista(page).locator('a[href="/lugares/otro-espacio"]').waitFor({state:'attached'});
  await page.waitForFunction(()=>window.qa.mapa.encuadre.puntos.some(p=>p.id==='otra'));
  assert.equal(await lista(page).locator('a').count(),1);assert.equal(await page.evaluate(()=>window.qa.montajes),1);
  await lista(page).locator('a').click();await page.locator('[data-ficha-hoja]').waitFor();
  await page.evaluate(()=>window.qa.volver());await page.getByRole('article',{name:'Ficha de Otro espacio'}).waitFor();
  assert.ok(await page.evaluate(()=>window.qa.fichas.every(id=>id==='otro-espacio')));
  assert.deepEqual(await page.evaluate(()=>window.qa.errores),[]);await ctx.close();
});

// OL-400: el desplegable del orden junto a «N lugares». La ubicación del navegador se dobla en la página: niega, concede o ya estaba concedida.
async function abrirConUbicacion(modo){
  const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await ctx.addInitScript(m=>{
    const geo=navigator.geolocation;
    geo.getCurrentPosition=(ok,fallo)=>setTimeout(()=>m==='niega'?fallo({code:1,PERMISSION_DENIED:1,message:'negado'}):ok({coords:{latitude:22.15,longitude:-100.97,accuracy:30}}),20);
    const q=navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query=d=>d?.name==='geolocation'?Promise.resolve({state:m==='concedida'?'granted':'prompt'}):q(d);
  },modo);
  const page=await ctx.newPage();const errores=[];page.on('pageerror',e=>errores.push(e.message));
  await page.goto(origin);await page.waitForFunction(()=>window.qa?.resolver&&document.querySelector('[data-hoja]'));await resolver(page);
  return {ctx,page,errores};
}
const botonOrden=page=>page.locator('button[aria-haspopup="menu"]');
const menuOrden=page=>page.getByRole('menu',{name:'Orden de la lista'});

test('OL-400: sin ubicación arranca en «Próximos primero»; el menú abre, marca la elegida, cambia el orden y cierra con Escape y al tocar fuera',async()=>{
  const {ctx,page,errores}=await abrirConUbicacion('niega');
  assert.equal(await botonOrden(page).textContent(),'Próximos primero');
  assert.equal(await botonOrden(page).getAttribute('aria-expanded'),'false');
  await botonOrden(page).click();await menuOrden(page).waitFor();
  await menuOrden(page).getByRole('menuitemradio',{name:'Alfabético'}).waitFor();
  assert.deepEqual(await menuOrden(page).getByRole('menuitemradio').allTextContents(),['Cercanos primero','Próximos primero','Alfabético']);
  assert.equal(await menuOrden(page).getByRole('menuitemradio',{name:'Próximos primero'}).getAttribute('aria-checked'),'true');
  // Flotando sobre todo y nunca bajo la navegación: dentro de la ventana y con un toque de 44 o más.
  const caja=await menuOrden(page).boundingBox();assert.ok(caja.y>=0&&caja.y+caja.height<=844,'el menú cabe en la pantalla');
  for(const alto of await menuOrden(page).getByRole('menuitemradio').evaluateAll(b=>b.map(x=>x.getBoundingClientRect().height)))assert.ok(alto>=44);
  await page.keyboard.press('Escape');await menuOrden(page).waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-haspopup')),'menu','el foco vuelve al botón');
  await botonOrden(page).click();await menuOrden(page).waitFor();
  await page.mouse.click(20,300);await menuOrden(page).waitFor({state:'detached'});
  await botonOrden(page).click();await menuOrden(page).getByRole('menuitemradio',{name:'Alfabético'}).click();
  await menuOrden(page).waitFor({state:'detached'});
  assert.equal(await botonOrden(page).textContent(),'Alfabético');
  // La elección vive en la memoria de pantalla: al volver a la sección sigue puesta.
  await page.evaluate(()=>window.qa.volver());await page.waitForFunction(()=>document.querySelector('button[aria-haspopup="menu"]')?.textContent==='Alfabético');
  assert.deepEqual(errores,[]);await ctx.close();
});

test('OL-400: «Cercanos primero» sin ubicación pide el permiso; negado, sigue «Próximos primero» con su línea',async()=>{
  const {ctx,page,errores}=await abrirConUbicacion('niega');
  await botonOrden(page).click();await menuOrden(page).getByRole('menuitemradio',{name:'Cercanos primero'}).click();
  await page.getByText('Sin tu ubicación no hay cercanos: siguen los próximos primero.').waitFor();
  assert.equal(await botonOrden(page).textContent(),'Próximos primero');
  assert.equal(await lista(page).getByText(/km/).count(),0);
  // Elegir otra cosa quita la línea.
  await botonOrden(page).click();await menuOrden(page).getByRole('menuitemradio',{name:'Alfabético'}).click();
  await page.getByText('Sin tu ubicación no hay cercanos',{exact:false}).waitFor({state:'detached'});
  assert.deepEqual(errores,[]);await ctx.close();
});

test('OL-400: «Cercanos primero» sin ubicación, concedida: ordena por distancia y enseña los km',async()=>{
  const {ctx,page,errores}=await abrirConUbicacion('concede');
  assert.equal(await botonOrden(page).textContent(),'Próximos primero');
  await botonOrden(page).click();await menuOrden(page).getByRole('menuitemradio',{name:'Cercanos primero'}).click();
  await page.waitForFunction(()=>document.querySelector('button[aria-haspopup="menu"]')?.textContent==='Cercanos primero');
  assert.ok(await lista(page).getByText(/km/).count()>0,'los renglones dicen los km');
  assert.equal(await page.getByText('Sin tu ubicación no hay cercanos',{exact:false}).count(),0);
  assert.deepEqual(errores,[]);await ctx.close();
});

test('OL-400: con el permiso ya concedido arranca en «Cercanos primero»',async()=>{
  const {ctx,page,errores}=await abrirConUbicacion('concedida');
  await page.waitForFunction(()=>document.querySelector('button[aria-haspopup="menu"]')?.textContent==='Cercanos primero');
  assert.deepEqual(errores,[]);await ctx.close();
});
