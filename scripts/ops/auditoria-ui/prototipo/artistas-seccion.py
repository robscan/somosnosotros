#!/usr/bin/env python3
"""Arma el prototipo «Artistas vuelve a la barra» (OL-528, bitácora 562; números por confirmar con el gestor).

Sobre las pantallas REALES de producción que guarda `artistas-seccion-pantallas.mjs` (Inicio y Artistas del sábado 12 de diciembre de 2026):
el CSS que se sirvió y el cuerpo de Artistas tal cual; encima, con el marcado y las clases de producción, las piezas que ya existen en la app:
el carril de tarjetas de «Recién anunciado» (`Destacados` + `inicio/TarjetaEvento`, la misma tarjeta mediana que usaba «Artistas destacadxs»),
el renglón de artista con su próxima fecha (`ui/Renglon`, como en el directorio), el grupo con su cuenta (`ui/Grupo`), el plegado vigente
(`ui/Plegado`, como «Siguen abiertas» de Inicio) y la barra de secciones (`NavSecciones`) con un destino más. El avatar redondo de «Artistas de la
semana» (`inicio/TarjetaAvatar`) ya no se sirve en ninguna pantalla: su CSS se copia de `src/` con nombres propios.

Los datos son públicos (fichas de artista y de evento de somosnosotros.org) y están escritos aquí, con la fecha en que se leyeron. Los artistas
destacados son un EJEMPLO: la tira que elige la administración no es pública; se eligieron tres artistas con foto sin fechas esta semana.

    node scripts/ops/auditoria-ui/prototipo/artistas-seccion-pantallas.mjs <carpeta>
    python3 scripts/ops/auditoria-ui/prototipo/artistas-seccion.py <carpeta>
"""
import base64
import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, "../../../.."))
SALIDA = os.path.join(RAIZ, "docs/rediseno/prototipos/artistas-seccion.html")
BASE = os.environ.get("BASE", "https://somosnosotros.org")
ALMACEN = "https://viesoxgrfvftkgpjbnml.supabase.co/storage/v1/object/public/fotos/artistas/"

if len(sys.argv) < 2:
    sys.exit("uso: artistas-seccion.py <carpeta-de-pantallas>")
MAQ = sys.argv[1]


def leer(nombre):
    with open(os.path.join(MAQ, nombre + ".html"), encoding="utf-8") as f:
        return re.sub(r"access_token=[A-Za-z0-9_.-]+", "access_token=", f.read())


# 1. El CSS: cada hoja una sola vez (por su ruta), de Artistas y de Inicio (Inicio trae las tarjetas, el carril y el plegado).
hojas = {}
for nombre in ("artistas", "inicio"):
    h = leer(nombre)
    css = h[h.index("<style>") + 7 : h.index("</style>")]
    trozos = re.split(r"\n/\* ([^ ]+) \*/\n", css)
    for i in range(1, len(trozos), 2):
        clave = "inline:%d" % len(trozos[i + 1]) if trozos[i] == "inline" else trozos[i]
        hojas.setdefault(clave, trozos[i + 1])
CSS = "".join("\n/* %s */\n%s" % kv for kv in hojas.items()).replace("</style", "<\\/style")

# Las clases que se usan deben existir en el CSS servido: así nunca se inventa una.
USADAS = """XUODnW_lista XUODnW_frente XUODnW_foto XUODnW_redonda q5sj2G_aparte q5sj2G_titulo q5sj2G_lista J3o2mW_destacados J3o2mW_cabecera
J3o2mW_carril J3o2mW_cartelMediana J3o2mW_avatar Dghieq_tarjeta Dghieq_mediana Dghieq_cartel Dghieq_chip Dghieq_nuevo Dghieq_ceja Dghieq_titulo
Dghieq_cuando Dghieq_lugar IAwj_a_chip IAwj_a_sello _0QrZ8a_plegado _0QrZ8a_vigente _trgOq_nav _trgOq_destino _trgOq_activo _trgOq_icono
_trgOq_perfil fBn7Pa_boton fBn7Pa_control _2UmZGa_tira XOpm9W_conteo""".split()
for c in USADAS:
    if "." + c not in CSS:
        sys.exit("clase desconocida en el CSS servido: " + c)

# 2. El cuerpo de Artistas: la barra de arriba, la cabecera (ciudad y Filtros), la tira de letras y el directorio, que se recorta a sus primeros
#    renglones (el prototipo no necesita los 996).
A = leer("artistas")
HTML_TAG = re.search(r"<html[^>]*>", A).group(0)
cuerpo = A[A.index(">", A.index("<body")) + 1 : A.rindex("</body>")]
i_main = cuerpo.index("<main")
i_tira = cuerpo.index('<div role="group" aria-label="Ir a una letra"')
f_tira = cuerpo.index("</div>", i_tira) + 6
i_conteo = cuerpo.index('<p class="XOpm9W_conteo">')
f_conteo = cuerpo.index("</p>", i_conteo) + 4
i_nav = cuerpo.index('<nav class="_trgOq_nav"')
f_nav = cuerpo.index("</nav>", i_nav) + 6
TIRA = cuerpo[i_tira:f_tira]
CONTEO = cuerpo[i_conteo:f_conteo]
NAV_HOY = cuerpo[i_nav:f_nav]
fin_lista = cuerpo.rindex("</section>", 0, i_nav) + len("</section>")
CIERRES = cuerpo[fin_lista:i_nav]  # lo que cierra el main tras el directorio
directorio = cuerpo[f_conteo:fin_lista]
# Recorte: los primeros 14 renglones, cerrando sus grupos.
cortes = [m.start() for m in re.finditer(r'<li class="XUODnW_lista">', directorio)]
if len(cortes) > 14:
    corte = cortes[14]
    abiertos = directorio[:corte].count("<section") - directorio[:corte].count("</section>")
    directorio = directorio[:corte] + "</ul></section>" * abiertos + '<p class="pv-resto">… y 982 artistas más, de la A a la Z.</p>'
ANTES = cuerpo[:f_conteo]  # barra, cabecera con la tira y el conteo, como hoy
DESPUES_NAV = cuerpo[f_nav:]
# Cabecera sin la tira ni el conteo (en la propuesta bajan con el directorio, bajo su título).
ARRIBA_SIN_TIRA = cuerpo[:i_tira] + cuerpo[f_tira:i_conteo]
DIRECTORIO = directorio + CIERRES

# 3. Las imágenes: las de la pantalla guardada se quedan como estaban (data URI) y se sacan a una lista; las fotos nuevas se piden a la app
#    por su optimizador (/_next/image), como las sirve ella.
IMAGENES = []
indice = {}


def a_lista(texto):
    def cambiar(m):
        uri = m.group(0)
        if uri not in indice:
            indice[uri] = len(IMAGENES)
            IMAGENES.append(uri)
        return "__IMG_%d__" % indice[uri]

    return re.sub(r"data:image/[a-z+]+;base64,[A-Za-z0-9+/=]+", cambiar, texto)


def foto(archivo, ancho=384):
    """`archivo`: el nombre en el almacén de fotos de artistas, o None (la imagen de la app sin foto)."""
    if archivo is None:
        url = BASE + "/sin-foto.png"
    else:
        url = BASE + "/_next/image?url=" + urllib.parse.quote(ALMACEN + archivo, safe="") + "&w=%d&q=75" % ancho
    peticion = urllib.request.Request(url, headers={"User-Agent": "prototipo-somosnosotros"})
    with urllib.request.urlopen(peticion, timeout=60) as r:
        tipo = r.headers.get("Content-Type", "image/png").split(";")[0]
        datos = r.read()
    return a_lista("data:%s;base64,%s" % (tipo, base64.b64encode(datos).decode()))


# 4. Los datos públicos (leídos el sábado 12 de diciembre de 2026, hora de San Luis Potosí). `foto`: el archivo en el almacén, desde la ficha.
def ficha_foto(slug):
    with urllib.request.urlopen(urllib.request.Request(BASE + "/artistas/" + slug, headers={"User-Agent": "prototipo-somosnosotros"}), timeout=60) as r:
        h = r.read().decode("utf-8")
    m = re.search(r'property="og:image" content="([^"]+)"', h)
    if not m or ALMACEN not in m.group(1):
        return None
    return m.group(1).split(ALMACEN, 1)[1].split("?")[0]


# Con fecha esta semana (sáb 12 a vie 18 de dic) y ya ligados a su evento. `cuando` es lo que dice la línea violeta.
SEMANA = [
    {"slug": "yanel-villarreal", "nombre": "Yanel Villarreal", "cuando": "Mañana · 11:00 am", "que": "Taller «El encanto de la Navidad»", "donde": "Museo Francisco Cossío"},
    {"slug": "tres60-teatro-musical", "nombre": "TRES60 Teatro Musical", "cuando": "Mañana · 6:00 pm", "que": "«Sueño de Navidad»", "donde": "CEART San Luis"},
    {"slug": "cristina-neumann", "nombre": "Cristina Neumann", "cuando": "Últimos días · hasta el mar 15 de dic", "que": "Improntas de la memoria", "donde": "Departamento de Arte y Cultura de la UASLP"},
    {"slug": "colectivo-cal-y-canto", "nombre": "Colectivo Cal y Canto", "cuando": "jue 17 de dic · 7:00 pm", "que": "«Bendito diciembre»", "donde": "Museo Federico Silva"},
]
# Exposiciones abiertas que no cierran ni abrieron en estos 7 días: plegadas, como «Siguen abiertas» en Inicio.
SIGUEN = [
    {"slug": "carlos-alejandro-guevara-requena", "nombre": "Carlos Alejandro Guevara Requena", "cuando": "Hasta el dom 24 de ene", "que": "Luz interior", "donde": "Caja Real"},
    {"slug": "joca", "nombre": "JoCa", "cuando": "Hasta el dom 24 de ene", "que": "Invisibilis", "donde": "Caja Real"},
    {"slug": "gerardo-pontierr", "nombre": "Gerardo Pontiérr", "cuando": "Hasta el lun 1 de feb", "que": "LÚDICO", "donde": "Museo de Arte Contemporáneo"},
    {"slug": "oscar-formacio", "nombre": "Oscar Formacio", "cuando": "Hasta el dom 28 de feb", "que": "Mirar debajo de los pies", "donde": "ACHE Galería"},
]
# Si cada evento de esta semana ligara a su artista: los que ya tienen ficha y no están ligados, y los que no tienen ficha (sin foto).
SEMANA_LIGADA = [
    {"slug": None, "nombre": "Ed Barb", "cuando": "Hoy · 7:00 pm", "que": "«Hotel Fantasía»", "donde": "Foro Sombra"},
    {"slug": None, "nombre": "Carlos Cuevas", "cuando": "Hoy · 8:00 pm", "que": "En concierto", "donde": "Cineteca Alameda"},
    SEMANA[0],
    SEMANA[1],
    {"slug": None, "nombre": "The Fortunate Sons México", "cuando": "Mañana · 8:00 pm", "que": "Tributo a Creedence", "donde": "Cineteca Alameda"},
    {"slug": None, "nombre": "Cuenteros del Grupo Guachichila", "cuando": "lun 14 de dic · 7:30 pm", "que": "Palique: «Narraciones decembrinas»", "donde": "Casa Museo Manuel José Othón"},
    {"slug": None, "nombre": "Jorge Peña", "cuando": "lun 14 de dic · 7:30 pm", "que": "Presentación de «Elodia»", "donde": "Casa de Cultura de San Miguelito"},
    SEMANA[2],
    {"slug": None, "nombre": "Academia Meine Musik", "cuando": "mar 15 de dic · 7:00 pm", "que": "Piezas navideñas y canciones populares", "donde": "Museo Federico Silva"},
    SEMANA[3],
    {"slug": None, "nombre": "Juan Genaro Ruiz Castellanos", "cuando": "Últimos días · hasta el vie 18 de dic", "que": "Hierro entre cenizas", "donde": "Teatro de la Paz"},
]
SIGUEN_LIGADA = SIGUEN + [
    {"slug": "grupo-abbaco", "nombre": "Grupo ABBACO", "cuando": "Hasta el jue 31 de dic", "que": "«Sala Emergente»", "donde": "Teatro de la Paz"},
    {"slug": "jaime-galan", "nombre": "Jaime Galán", "cuando": "Hasta el vie 29 de ene", "que": "Altares", "donde": "Museo Leonora Carrington"},
    {"slug": None, "nombre": "Mari Carmen Hernández", "cuando": "Hasta el vie 29 de ene", "que": "Crea Ando", "donde": "Museo Leonora Carrington"},
    {"slug": None, "nombre": "Azucena Germán", "cuando": "Hasta el dom 31 de ene", "que": "Daisies, Emilies and Lilies", "donde": "CEART San Luis"},
    {"slug": "franco-mendez-calvillo", "nombre": "Franco Méndez Calvillo", "cuando": "Hasta el vie 12 de feb", "que": "El rostro del paisaje es una máscara", "donde": "MUNI Museo Universitario"},
]
# EJEMPLO de destacados: tres artistas con foto y sin fechas esta semana (la tira real la elige la administración y no es pública).
DESTACADOS = [
    {"slug": "hutch", "nombre": "Hutch", "ceja": "Música", "gris": "DJ de post-punk y darkwave", "chip": "Nuevo video"},
    {"slug": "laura-rucoba", "nombre": "Laura Rucoba", "ceja": "Artes visuales", "gris": "Escultura", "chip": None},
    {"slug": "sayuri-navarro", "nombre": "Sayuri Navarro", "ceja": "Teatro", "gris": "Solista", "chip": None},
]

fotos = {}
for a in SEMANA + SIGUEN + SEMANA_LIGADA + SIGUEN_LIGADA + DESTACADOS:
    s = a["slug"]
    if s in fotos:
        continue
    archivo = ficha_foto(s) if s else None
    fotos[s] = foto(archivo, 384 if any(d["slug"] == s for d in DESTACADOS) else 192)
    print(("%-34s" % (s or "(sin ficha)")), "con foto" if archivo else "sin foto", file=sys.stderr)

# 5. Las piezas, con el marcado de producción.
E = html.escape
SVG = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'
CAL = '<svg %s width="15" height="15"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path></svg>' % SVG
PIN = '<svg %s width="15" height="15"><path d="M12 21s-6-5.2-6-10a6 6 0 0 1 12 0c0 4.8-6 10-6 10z"></path><circle cx="12" cy="11" r="2.2"></circle></svg>' % SVG
SEGUIR = '<svg %s width="22" height="22"><circle cx="10" cy="8" r="3.5"></circle><path d="M3.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M19 7.5v6M16 10.5h6"></path></svg>' % SVG
CHEVRON = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>'
ESTRELLA = '<svg %s width="26" height="26"><path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9L3.5 9.2l5.9-.8z"></path></svg>' % SVG


def renglon(a):
    return (
        '<li class="XUODnW_lista"><a class="XUODnW_frente" href="#" aria-label="%s">'
        '<img alt="" width="56" height="56" class="XUODnW_foto XUODnW_redonda" src="%s"><b>%s</b>'
        "<small><span>%s<b>%s</b></span><span>%s<span>%s · %s</span></span></small></a>"
        '<button type="button" aria-pressed="false" aria-label="Seguir — %s" class="fBn7Pa_boton fBn7Pa_control">%s</button></li>'
    ) % (E(a["nombre"]), fotos[a["slug"]], E(a["nombre"]), CAL, E(a["cuando"]), PIN, E(a["que"]), E(a["donde"]), E(a["nombre"]), SEGUIR)


def grupo(titulo, lista):
    return '<section class="q5sj2G_aparte"><h2 class="q5sj2G_titulo">%s<span>· %d</span></h2><ul class="q5sj2G_lista">%s</ul></section>' % (
        E(titulo), len(lista), "".join(renglon(a) for a in lista))


def plegado(titulo, lista, unidad):
    return '<details class="_0QrZ8a_plegado _0QrZ8a_vigente"><summary><h2>%s</h2><small>%d %s</small>%s</summary><ul>%s</ul></details>' % (
        E(titulo), len(lista), unidad if len(lista) != 1 else unidad.rstrip("s"), CHEVRON, "".join(renglon(a) for a in lista))


def carril_destacados(lista):
    tarjetas = ""
    for d in lista:
        chip = '<span class="IAwj_a_chip IAwj_a_sello Dghieq_chip Dghieq_nuevo">%s</span>' % E(d["chip"]) if d["chip"] else ""
        tarjetas += (
            '<li><a class="Dghieq_tarjeta Dghieq_mediana" href="#" aria-label="%s">'
            '<img alt="" width="384" height="480" class="Dghieq_cartel" src="%s">%s<span class="Dghieq_ceja">%s</span>'
            '<b class="Dghieq_titulo">%s</b><span class="Dghieq_lugar">%s</span></a></li>'
        ) % (E(d["nombre"]), fotos[d["slug"]], chip, E(d["ceja"]), E(d["nombre"]), E(d["gris"]))
    return ('<section class="J3o2mW_destacados" aria-label="Artistas destacadxs"><div class="J3o2mW_cabecera"><h2>Artistas destacadxs</h2></div>'
            '<ul class="J3o2mW_carril J3o2mW_cartelMediana">%s</ul></section>') % tarjetas


def carril_redondo(lista):
    caras = "".join(
        '<li><a class="pv-avatar" href="#" aria-label="%s. %s"><img alt="" class="pv-avatar-foto" src="%s"><span class="pv-avatar-nombre">%s</span>'
        '<span class="pv-avatar-nuevo">%s</span></a></li>' % (E(a["nombre"]), E(a["cuando"]), fotos[a["slug"]], E(a["nombre"]), E(a["cuando"].split(" · hasta")[0]))
        for a in lista)
    return ('<section class="J3o2mW_destacados" aria-label="Con eventos esta semana"><div class="J3o2mW_cabecera"><h2>Con eventos esta semana</h2></div>'
            '<ul class="J3o2mW_carril J3o2mW_avatar">%s</ul></section>') % caras


TODOS = '<section class="q5sj2G_aparte pv-todos"><h2 class="q5sj2G_titulo">Todos los artistas<span>· 996</span></h2></section>' + TIRA

def nav(con_artistas):
    """La barra de secciones: hoy, tres destinos y ninguno encendido en Artistas; en la propuesta, cuatro con Artistas encendido."""
    if not con_artistas:
        return NAV_HOY
    lugares_ini = NAV_HOY.index('<a class="_trgOq_destino" href="/lugares">')
    perfil_ini = NAV_HOY.index('<a class="_trgOq_destino _trgOq_perfil"')
    artistas = ('<a class="_trgOq_destino _trgOq_activo" aria-current="page" href="/artistas"><span class="_trgOq_icono">%s</span><span>Artistas</span></a>' % ESTRELLA)
    return NAV_HOY[:perfil_ini] + artistas + NAV_HOY[perfil_ini:]


propuesta_semana = grupo("Con eventos esta semana", SEMANA) + plegado("Siguen en exposición", SIGUEN, "artistas")
ESTADOS = {
    "propuesta": ARRIBA_SIN_TIRA + carril_destacados(DESTACADOS) + propuesta_semana + TODOS + DIRECTORIO + nav(True),
    "sin-destacados": ARRIBA_SIN_TIRA + propuesta_semana + TODOS + DIRECTORIO + nav(True),
    "ligados": ARRIBA_SIN_TIRA + carril_destacados(DESTACADOS) + grupo("Con eventos esta semana", SEMANA_LIGADA)
               + plegado("Siguen en exposición", SIGUEN_LIGADA, "artistas") + TODOS + DIRECTORIO + nav(True),
    "redondo": ARRIBA_SIN_TIRA + carril_destacados(DESTACADOS) + carril_redondo(SEMANA) + TODOS + DIRECTORIO + nav(True),
    "hoy": ANTES + DIRECTORIO + nav(False),
}
ESTADOS = {k: a_lista(v + DESPUES_NAV) for k, v in ESTADOS.items()}

# 6. CSS propio del prototipo: la barra de cuatro (la de hoy dice tres columnas), el avatar redondo copiado de `inicio/TarjetaAvatar.module.css`
#    y el aire del título «Todos los artistas» junto a la tira de letras.
EXTRA = """
._trgOq_nav{grid-template-columns:repeat(var(--pv-destinos,3),1fr)}
body.pv-cuatro ._trgOq_nav{--pv-destinos:4}
.pv-todos{padding-bottom:0}
.pv-todos ~ section{--pegado-grupo:calc(var(--barra-vista,var(--tope)) + var(--alto-cabecera) + var(--pv-tira,0px))}
.pv-todos .q5sj2G_titulo{position:static}
.pv-todos + ._2UmZGa_tira{position:sticky;top:calc(var(--barra-vista,var(--tope)) + var(--alto-cabecera));z-index:var(--z-pegajoso);background:var(--fondo);box-shadow:inset 0 -1px 0 var(--borde)}
.pv-resto{margin:var(--espacio-5) var(--gutter) calc(var(--nav-abajo) + var(--espacio-7));color:var(--texto-suave)}
.pv-avatar{display:grid;grid-template-columns:minmax(0,1fr);grid-template-areas:"foto" "nombre" "nuevo";grid-template-rows:var(--avatar-carril) auto auto;
  justify-items:center;min-width:0;color:var(--texto);text-align:center;text-decoration:none}
.pv-avatar-foto{grid-area:foto;width:var(--avatar-carril);height:var(--avatar-carril);border-radius:50%;object-fit:cover;background:var(--fondo-miniatura)}
.pv-avatar-nombre{grid-area:nombre;max-width:100%;max-height:calc(2em * 1.25);margin-top:var(--espacio-3);overflow:hidden;font-family:var(--fuente-lista);
  font-size:var(--letra-sm);font-weight:var(--peso-lista-titulo);font-variation-settings:var(--ancho-lista-titulo);line-height:1.25;text-wrap:balance}
.pv-avatar-nuevo{grid-area:nuevo;max-width:100%;margin-top:var(--espacio-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--primario);
  font-family:var(--fuente-lista);font-size:var(--letra-lista-meta);font-variation-settings:var(--ancho-lista-meta);line-height:1.3}
"""

js = lambda x: json.dumps(x, ensure_ascii=False).replace("</", "<\\/").replace("<!--", "<\\!--")
with open(os.path.join(AQUI, "artistas-seccion.plantilla.html"), encoding="utf-8") as f:
    plantilla = f.read()
salida = plantilla.replace("/*@DATOS*/", "const HTML_TAG = %s;\n  const CSS = %s;\n  const IMAGENES = %s;\n  const ESTADOS = %s;" % (
    js(HTML_TAG), js(CSS + EXTRA), js(IMAGENES), js(ESTADOS)))
with open(SALIDA, "w", encoding="utf-8") as f:
    f.write(salida)
print("hojas %d · CSS %d KB · imágenes %d · prototipo %d KB → %s" % (len(hojas), len(CSS) // 1024, len(IMAGENES), len(salida) // 1024, os.path.relpath(SALIDA, RAIZ)))
