#!/bin/zsh
# Capturas de tienda de un tirón (OL-526, bitácora 560).
#
# Toma las capturas del App Store (ranura de 6,5": 1284 × 2778, iPhone 13 Pro Max) en un simulador propio y
# saca de ellas las de Google Play (1080 × 2337, proporción 2,16:1, dentro del tope de 2,3:1 de Play).
# Las capturas NO van al repo (es público y llevan datos del día): salen a privado/ios/capturas-<versión>/.
#
# Uso (desde cualquier carpeta):
#   apps/ios/scripts/capturas-tienda.sh <App.app de simulador> <versión> "<nombre>=<ruta>" ...
# Ejemplo:
#   apps/ios/scripts/capturas-tienda.sh "$DD/Build/Products/Debug-iphonesimulator/App.app" 1.0.2 \
#     "1-inicio=/" "2-evento=/eventos/<slug con cartel>" "3-lugares=/lugares?tipo=museo" \
#     "4-lugar=/lugares/teatro-de-la-paz" "5-artista=/artistas/<slug>"
#
# La app de simulador debe llevar sus entitlements (enlaces universales): compilarla con firma ad hoc,
#   xcodebuild … -destination "generic/platform=iOS Simulator" CODE_SIGN_IDENTITY=- CODE_SIGNING_REQUIRED=YES build
# Sin ellos `simctl openurl` abre las rutas en Safari y la captura sale con «◀ Safari» (no sirve).
#
# Variables opcionales: SIM (nombre del simulador, por omisión «ol526-tienda-65»), ESPERA (segundos tras abrir
# cada ruta, por omisión 8), SALIDA (carpeta de salida).
set -euo pipefail

APP=${1:?falta la ruta de App.app}
VERSION=${2:?falta la versión, p. ej. 1.0.2}
shift 2
(( $# > 0 )) || { echo "faltan las pantallas: nombre=/ruta" >&2; exit 1; }

SIM=${SIM:-ol526-tienda-65}
ESPERA=${ESPERA:-8}
SALIDA=${SALIDA:-$HOME/Proyectos/somosnosotros/privado/ios/capturas-$VERSION}
BUNDLE=org.somosnosotros.app
SITIO=https://somosnosotros.org

# Nunca el simulador de otro proyecto.
[[ $SIM == *FLOWYA* ]] && { echo "ese simulador no es de este proyecto" >&2; exit 1; }

# El simulador propio: se crea si no existe (iPhone 13 Pro Max = 1284 × 2778, la ranura de 6,5").
UDID=$(xcrun simctl list devices -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
print(next((x['udid'] for v in d.values() for x in v if x['name']=='$SIM' and x['isAvailable']),''))")
if [[ -z $UDID ]]; then
  RUNTIME=$(xcrun simctl list runtimes -j | python3 -c "
import json,sys
r=[x for x in json.load(sys.stdin)['runtimes'] if x['platform']=='iOS' and x['isAvailable']]
print(r[-1]['identifier'])")
  UDID=$(xcrun simctl create "$SIM" com.apple.CoreSimulator.SimDeviceType.iPhone-13-Pro-Max "$RUNTIME")
fi
echo "simulador $SIM ($UDID)"

xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b >/dev/null
xcrun simctl ui "$UDID" appearance light
xcrun simctl status_bar "$UDID" override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 \
  --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100

xcrun simctl install "$UDID" "$APP"
# Safari y la app cerrados; la app se abre desde cero y queda al frente antes de la primera ruta.
xcrun simctl terminate "$UDID" com.apple.mobilesafari 2>/dev/null || true
xcrun simctl terminate "$UDID" "$BUNDLE" 2>/dev/null || true
xcrun simctl launch "$UDID" "$BUNDLE" >/dev/null
sleep "$ESPERA"

mkdir -p "$SALIDA/app-store" "$SALIDA/google-play"
for par in "$@"; do
  nombre=${par%%=*}
  ruta=${par#*=}
  xcrun simctl openurl "$UDID" "$SITIO$ruta"
  sleep "$ESPERA"
  # Si la ruta se abrió en Safari, la captura no sirve: se avisa y se para.
  if xcrun simctl spawn "$UDID" launchctl list 2>/dev/null | grep -q "UIKitApplication:com.apple.mobilesafari"; then
    echo "«$ruta» se abrió en Safari (falta el enlace universal en la compilación): captura descartada" >&2
    exit 2
  fi
  xcrun simctl io "$UDID" screenshot --type=png "$SALIDA/app-store/$nombre.png" >/dev/null 2>&1
  # Sin canal alfa (Play lo exige: «24-bit PNG (no alpha)»; Apple tampoco acepta transparencia) y, para
  # Google Play, el mismo cuadro a 1080 de ancho (1080 × 2337). Necesita Pillow (python3 -m pip install pillow).
  python3 - "$SALIDA/app-store/$nombre.png" "$SALIDA/google-play/$nombre.png" <<'PY'
import sys
from PIL import Image
tienda, play = sys.argv[1], sys.argv[2]
im = Image.open(tienda).convert("RGB")
im.save(tienda, optimize=True)
im.resize((1080, round(im.height * 1080 / im.width)), Image.LANCZOS).save(play, optimize=True)
PY
  echo "$nombre: $(sips -g pixelWidth -g pixelHeight "$SALIDA/app-store/$nombre.png" | awk '/pixel/{printf "%s ", $2}')→ $ruta"
done

xcrun simctl status_bar "$UDID" clear
echo "listo: $SALIDA (abre y mira cada una antes de subirla)"
