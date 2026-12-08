# 560 · OL-526 · Versión 1.0.2 de las apps para App Store y Google Play

- **Fecha:** 2026-12-07
- **Quién:** operador del gestor de cambios
- **Rama:** `tiendas-1-0-2` (desde `origin/main` `06b2792e`), con `origin/respaldo-carga-nativa` (PR #630, OL-503) unida.
- **Sin migración.** No toca `src/`, producción, Vercel, App Store Connect ni Play Console. **Nada se subió a ninguna tienda.**

## Qué pidió el founder

«no olvides actualizar versiones de tiendas iOS y Android», al publicarse el Inicio nuevo (OL-521). El gestor le explicó
que las dos apps cargan el sitio en vivo (el Inicio nuevo ya se ve en ellas) y que lo viejo es la ficha del App Store
(1.0.1 del 30 de octubre, con capturas del Inicio anterior). Recomendó una 1.0.2 de iPhone con capturas y «Novedades»
nuevas que lleve también el arreglo nativo de «No se pudo cargar» (PR #630, en espera desde el 2 de noviembre), y las
mismas capturas para Google Play. El founder aceptó.

## 1. El arreglo nativo (OL-503) unido a la rama

`git merge --no-ff origin/respaldo-carga-nativa` (commit `93529e7d`). Choques:

| Archivo | Qué pasó | Cómo quedó |
|---|---|---|
| `apps/ios/ios/App/App.xcodeproj/project.pbxproj` | Se unió solo: main traía 1.0.1 (7) en las dos configuraciones; la rama, el registro de `RespaldoCarga.swift` (referencia, grupo y fase de compilación). | Los dos lados. Después, en esta pieza, 1.0.2 (8). |
| `apps/ios/capacitor.config.ts` | Se unió solo: main traía `appName` «Somos Nosotrxs»; la rama solo cambiaba el comentario de cabecera. | Los dos lados; `server.url` sigue en producción. |
| `docs/ops/OPEN_LOOPS.md` | Choque real en «Last updated» y en «Ahora». Los guiones de `scripts/ops/RESOLVER_OL.md` no aplican (suponen `HEAD` = la rama que entra). | Versión de main tal cual, con el trozo OL-503 de la rama antepuesto en «Last updated» y la línea OL-503 añadida en «Ahora» (tras OL-504). `git diff origin/main` del archivo: 2 líneas añadidas, 1 cambiada, ninguna perdida. |

`Package.resolved`: al compilar, Xcode vuelve a añadir `ion-ios-geolocation` 2.1.1 (lo pide `@capacitor/geolocation`).
La bitácora 536 lo había devuelto a como estaba, «por confirmar». **Decidido aquí: se comitea**, porque es exactamente lo
que lleva el `.ipa` de la tienda y así la compilación se repite igual. Por confirmar con el gestor.

## 2. Prueba del arreglo en el simulador

Compilación de simulador (`npm ci`, `npm i --no-save typescript`, `npx cap sync ios`, `xcodebuild -scheme App
-destination "id=<udid>" -configuration Debug CODE_SIGNING_ALLOWED=NO build`): **BUILD SUCCEEDED**, ningún aviso en
`App/App/`. La app compilada dice 1.0.2 (8). Simulador propio `ol526-prueba` (iPhone 17, iOS 27.0), creado para esto; no
se tocó ningún otro (ni «FLOWYA App Store 13 Pro Max», que ya no aparece en la lista, ni `ol503-respaldo`, ni el
«iPhone 17» encendido de otra sesión). `simctl` ya no se cuelga como en la 536.

Casos de la 536, repetidos con una **copia** de la app en el scratchpad cuyo `capacitor.config.json` apunta a
`http://127.0.0.1:8560` y un servidor chico de Python que contesta según un archivo de modo (el repo no se tocó).
Capturas reducidas en [`docs/rediseno/capturas-560/`](../../../rediseno/capturas-560/), abiertas y miradas:

| Caso | Captura | Qué se ve |
|---|---|---|
| Producción, carga normal (la compilación de verdad) | `e-produccion-carga-normal.png` | El Inicio nuevo: «Hoy» con dos tarjetas, la tarjeta «¿Te gusta Somos Nosotrxs?», la barra Inicio · Lugares · Perfil. Sin respaldo. |
| (a) Puerto cerrado al abrir | `a-red-puerto-cerrado.png` | Símbolo SN, «No se pudo cargar», «Suele arreglarse al intentar de nuevo.», botón violeta «Intentar de nuevo». |
| (b) Servidor arriba, app al fondo (Ajustes) y de vuelta | `b-recuperada-al-volver.png`, `b2-marca-en-la-web.png` | Se recupera sola en `/`. En esa primera carga la página de prueba leyó la marca antes de que llegara (`null`); en la siguiente carga se ve `{"cuando":"…","motivo":"red","app":"tienda"}`: es lo previsto en la 536 («si llegara tarde, la lee en la siguiente carga»). |
| (c) El servidor contesta 503 | `c-servidor-503.png` | «El servidor no respondió. Suele arreglarse al intentar de nuevo.»; la página del 503 no se enseña. |
| (d) El servidor no contesta | `d1-colgada-6s.png`, `d2-colgada-15s.png` | A los 6 s, blanco; a los 15 s, el respaldo (tope de 12 s). |

**No probado (igual que en la 536):** tocar «Intentar de nuevo» con el dedo (el simulador pide permiso al founder para
controlarlo; `simctl` no toca); la vuelta sola con `NWPathMonitor` (la red del simulador es la de la Mac); entrar con
Apple o Google sin que salga el respaldo. Van en la lista de pruebas del founder (abajo).

## 3. Números de versión

- **iPhone:** `MARKETING_VERSION = 1.0.2` y `CURRENT_PROJECT_VERSION = 8` en Debug y Release (las dos configuraciones del
  destino App; el proyecto no tiene más).
- **Android:** `twa-manifest.json` `appVersionCode` 2 y `appVersion` «1.0.2»; regenerado con
  `npx @bubblewrap/cli@1.28.1 update --skipVersionUpgrade` → `app/build.gradle` `versionCode 2`, `versionName "1.0.2"`,
  `manifest-checksum.txt` nuevo. Bubblewrap 1.28.1 sube además `androidbrowserhelper` de 2.6.2 a 2.8.0 (la biblioteca de
  Google que abre la TWA); se deja. Un cambio que solo añadía la licencia en comentario a `shortcuts.xml` se descartó.
  README de Android al día.

**Qué cambió en Android desde la versión de Play (código 1, 6 de octubre, compilada a las 20:49 desde `bf73bfbf`):**
solo el nombre largo de la app, de «Somos Nosotros» a «Somos Nosotrxs» (`48423ff1`, OL-435; sale en Ajustes → Apps y en
la hoja de compartir; bajo el icono sigue `SMSNSTRS`), y ahora la biblioteca 2.8.0. Todo lo demás (Inicio nuevo, respaldo
de la web OL-501) llega por la web sin versión nueva. **Por confirmar con el founder** si vale otra subida a la prueba
cerrada solo por el nombre: es poco, pero corrige la marca. El paquete queda listo por si dice que sí.

## 4. La compilación de iPhone para la tienda (sin subir)

`xcodebuild … -configuration Release -destination "generic/platform=iOS" -allowProvisioningUpdates archive` →
**ARCHIVE SUCCEEDED**; `-exportArchive` con `method app-store-connect` y **`destination export`** → **EXPORT SUCCEEDED**.
No pidió la cuenta, el llavero ni ningún diálogo. Revisión de la firma del `.ipa`:

- `CFBundleShortVersionString` 1.0.2, `CFBundleVersion` 8, `org.somosnosotros.app`, nombre «Somos Nosotrxs».
- `codesign --verify --deep --strict`: correcto. Autoridad «Apple Distribution» del equipo `AT53235M7U`.
- Perfil «iOS Team Store Provisioning Profile: org.somosnosotros.app» (vence el 15 de mayo de 2027), sin dispositivos.
- `get-task-allow` **false**; `aps-environment` production; dominios asociados presentes. El icono está en `Assets.car`.

Quedó en `~/Proyectos/somosnosotros/privado/ios/`:
`SomosNosotros-1.0.2-8.ipa`, el archivo `SomosNosotros-1.0.2-8.xcarchive` (para subir desde el Organizador de Xcode) y
`ExportOptions-1.0.2-8.plist`.

## 5. El paquete de Android (sin subir)

Según `apps/android/README.md` y el LEEME privado: `bubblewrap build` con las dos contraseñas leídas del LEEME a las
variables de entorno en el mismo comando, sin imprimirlas (el registro de la compilación no las contiene). Verificado:
`keytool -printcert -jarfile` del `.aab` y `apksigner verify` del `.apk` dan la huella de la llave de subida (la que ya está
en `assetlinks.json`); `aapt2 dump badging`: `versionCode 2`, `versionName 1.0.2`, minSdk 24, targetSdk 36, nombre
«Somos Nosotrxs», bajo el icono `SMSNSTRS`. Quedó en `~/Proyectos/somosnosotros/privado/android/salida/`:
`somosnosotros-1.0.2-vc2.aab` (el que se sube a Play) y `somosnosotros-1.0.2-vc2.apk`. Las carpetas de compilación se
borraron del árbol.

**No probado en un teléfono Android:** no hay emulador en esta Mac.

## 6. Textos de las tiendas (listos para pegar)

**App Store · «Novedades de esta versión» (español de México):**

```
• Inicio nuevo: primero lo de hoy y después los próximos días, en orden.
• Una barra más sencilla con tres secciones: Inicio, Lugares y Perfil.
• Si la app no puede cargar (por ejemplo, con mala señal), ahora te muestra «No se pudo cargar» con un botón para intentar de nuevo, en vez de quedarse en blanco.
```

**Google Play · notas de la versión (es-419, 302 de 500 caracteres):**

```
<es-419>
Inicio nuevo: primero lo de hoy y después los próximos días, en orden. La barra de abajo ahora tiene tres secciones: Inicio, Lugares y Perfil. Si la app no puede cargar por mala señal, te muestra «No se pudo cargar» con un botón para intentar de nuevo. La app ya se llama Somos Nosotrxs en tu teléfono.
</es-419>
```

(En Android el «No se pudo cargar» es el de la web, OL-501, que ya está en el sitio; en iPhone es el nativo de esta
compilación.)

## 7. Guion de capturas de tienda (preparado; las capturas se toman cuando OL-525 esté publicado)

`apps/ios/scripts/capturas-tienda.sh <App.app de simulador> <versión> "nombre=/ruta" …`:

1. Busca o crea el simulador propio `ol526-tienda-65` (iPhone 13 Pro Max, 1284 × 2778, la ranura de 6,5"); se niega a
   usar uno con «FLOWYA» en el nombre.
2. Lo enciende, aspecto claro, barra de estado fija (9:41, wifi y 4 rayas, batería llena cargada).
3. Instala la app, cierra Safari y la app, abre la app desde cero y espera.
4. Por cada pantalla: `simctl openurl https://somosnosotros.org<ruta>` con la app al frente, espera, comprueba que Safari
   no se abrió (si se abrió, para: la captura saldría con «◀ Safari»), captura, quita el canal alfa y saca la de Play.
5. Deja `privado/ios/capturas-<versión>/app-store/*.png` (1284 × 2778) y `…/google-play/*.png` (1080 × 2337), y borra la
   barra de estado fija.

**Requisito:** la app de simulador con firma ad hoc (sin ella no lleva los enlaces universales y las rutas se abren en
Safari):

```
cd apps/ios/ios/App
xcodebuild -scheme App -project App.xcodeproj -destination "generic/platform=iOS Simulator" -configuration Debug \
  -derivedDataPath "$DD" CODE_SIGN_IDENTITY=- CODE_SIGNING_REQUIRED=YES build
```

**Pantallas que propongo** (el evento y el artista se eligen el día de la toma, con cartel y foto reales y un evento
que no haya pasado):

```
apps/ios/scripts/capturas-tienda.sh "$DD/Build/Products/Debug-iphonesimulator/App.app" 1.0.2 \
  "1-inicio=/" \
  "2-evento=/eventos/<slug de un evento próximo con cartel>" \
  "3-lugares=/lugares?tipo=museo" \
  "4-lugar=/lugares/teatro-de-la-paz" \
  "5-artista=/artistas/<slug de un artista con portada>"
```

**Google Play** (documentación oficial, «Add preview assets to showcase your app», leída hoy): PNG de 24 bits **sin alfa**
o JPEG, cada lado entre 320 y 3 840 px, el lado largo como mucho **2,3 veces** el corto (no 2:1), de 2 a 8 capturas; para
poder salir en recomendaciones piden al menos 4 de 1080 px o más, en 9:16. 1284 × 2778 (2,16:1) ya entraría, pero se
exportan a **1080 × 2337** (mismo cuadro, 1080 de ancho). No son 9:16: recortarlas a 1080 × 1920 cortaría la barra o la
cabecera. **Por confirmar** si el founder quiere además versiones 9:16 para las recomendaciones.

**Prueba del guion:** una captura de la ficha del Teatro de la Paz
([`f-guion-tienda-prueba-lugar.png`](../../../rediseno/capturas-560/f-guion-tienda-prueba-lugar.png), reducida; la
original de 1284 × 2778 y la de Play de 1080 × 2337 en el scratchpad, las dos sin alfa): ficha con la foto, «Foro»,
Distancia, Eventos y Siguen, los botones, «Próximos eventos · 6» y el botón «Seguir»; barra de estado a las 9:41 y **sin
«◀ Safari»**. El simulador quedó apagado y no se borró (se usa el día de la toma).

## Verificación

- iPhone compila para simulador y para tienda con 1.0.2 (8) (arriba).
- `npm run lint && npm run typecheck && npm test` en la raíz: en verde (332 archivos, 5 246 pruebas). No se tocó la web.
- `git diff --stat origin/main...HEAD`: solo `apps/`, `docs/` (más los archivos de la 536 que trae la unión).

## Pasos que solo puede dar el founder

1. **iPhone:** subir `SomosNosotros-1.0.2-8.xcarchive` desde el Organizador de Xcode (o pedirle al gestor el
   `-exportArchive` con `destination upload`, que usa su cuenta en Xcode). Esperar a que la compilación 8 salga en
   TestFlight y probarla en su iPhone (abajo).
2. En App Store Connect: crear la versión 1.0.2, elegir la compilación 8, pegar «Novedades», subir las capturas nuevas
   (cuando estén) y **enviar a revisión**.
3. **Android:** en Play Console, prueba cerrada «Alpha» → nueva versión → subir `somosnosotros-1.0.2-vc2.aab`, pegar las
   notas, revisar y enviar. (Si decide no subirla por ahora, no pasa nada: la app ya muestra lo nuevo por la web.)
4. Ficha de Play: cambiar las capturas por las nuevas cuando estén.

**Qué probar en su iPhone con la compilación 8** (lista de la 536): modo avión al abrir → «No se pudo cargar», y al quitarlo
vuelve sola; con una pantalla cargada, modo avión → se queda como estaba; enlace a una ficha con modo avión y «Intentar de
nuevo» → abre esa ficha; entrar con Apple y con Google sin que aparezca el respaldo; deslizar para volver sin que aparezca.

## Pendiente

- Tomar las capturas de tienda cuando el gestor avise que OL-525 está publicado.
- Por confirmar: subir o no la 1.0.2 de Android (punto 3); comitear `Package.resolved` (punto 1); versiones 9:16 para Play.
