// OL-544 (bitácora 579): carteles y fotos DIBUJADOS para guardar pantallas donde la red no alcanza Supabase Storage (una sesión en la nube: los
// carteles públicos de `imagenes.json` no se pueden pedir). `maqueta-pantalla.mjs` los sirve con `MAQUETA_CARTELES=dibujados` en lugar de cada
// imagen de fuera. Son formas de colores, sin letras (así se ven igual en cualquier teléfono) y siempre las mismas para la misma dirección.
//   cartelDibujado(url)  →  un SVG (texto)
// Un cartel de evento es vertical (4:5); la foto de un lugar (`…/importadas/<lugar>.jpg`), horizontal (3:2), con una fachada de arcos.

/** Fondo, forma grande, forma chica, acento. Tonos de cartel impreso: ninguno es el morado de la app, para que no se confunda con un control. */
const PALETAS = [
  ["#1f3a5f", "#f2c14e", "#f78154", "#f4f1de"],
  ["#7a1f2b", "#e9b949", "#f4e3c1", "#2b2d42"],
  ["#123b4a", "#f4d35e", "#ee964b", "#f8f4e3"],
  ["#f2e8cf", "#bc4749", "#386641", "#1b1b1b"],
  ["#2d3047", "#93b7be", "#e0ca3c", "#f1f1f1"],
  ["#e76f51", "#264653", "#e9c46a", "#fff8ec"],
  ["#3d405b", "#f2cc8f", "#81b29a", "#f4f1de"],
  ["#f6bd60", "#84a59d", "#f28482", "#33312e"],
  ["#0b3954", "#bfd7ea", "#ff6663", "#fefffe"],
  ["#40531b", "#dde5b6", "#f0a202", "#fdf6e3"],
];

const numero = (texto) => { let h = 2166136261; for (const c of texto) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };

function cartel(h) {
  const [fondo, a, b, c] = PALETAS[h % PALETAS.length];
  const x = 200 + ((h >>> 4) % 400), y = 260 + ((h >>> 9) % 300), r = 170 + ((h >>> 14) % 120);
  const formas = [
    // Un sol y una franja.
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${a}"/><rect x="0" y="${640 + ((h >>> 6) % 120)}" width="800" height="90" fill="${b}"/><rect x="80" y="880" width="${260 + ((h >>> 3) % 200)}" height="22" fill="${c}"/>`,
    // Franjas en diagonal.
    `<g transform="rotate(-24 400 500)">${[0, 1, 2, 3, 4].map((i) => `<rect x="-200" y="${120 + i * 170}" width="1200" height="${60 + ((h >>> (i + 2)) % 50)}" fill="${i % 2 ? b : a}"/>`).join("")}</g><circle cx="${620 - ((h >>> 5) % 200)}" cy="230" r="90" fill="${c}"/>`,
    // Arcos desde una esquina.
    `${[5, 4, 3, 2, 1].map((i) => `<circle cx="0" cy="1000" r="${i * 170}" fill="${[a, fondo, b, fondo, c][5 - i]}"/>`).join("")}<circle cx="${560 + ((h >>> 7) % 120)}" cy="${180 + ((h >>> 11) % 120)}" r="70" fill="${a}"/>`,
    // Dos círculos que se cruzan.
    `<circle cx="${300 + ((h >>> 5) % 80)}" cy="430" r="230" fill="${a}"/><circle cx="${520 - ((h >>> 8) % 80)}" cy="560" r="230" fill="${b}" fill-opacity="0.88"/><rect x="80" y="100" width="${180 + ((h >>> 2) % 160)}" height="26" fill="${c}"/>`,
    // Una retícula de puntos y un bloque.
    `${Array.from({ length: 20 }, (_, i) => `<circle cx="${130 + (i % 4) * 180}" cy="${150 + Math.floor(i / 4) * 150}" r="${i === (h >>> 3) % 20 ? 64 : 22}" fill="${i === (h >>> 3) % 20 ? b : a}"/>`).join("")}<rect x="0" y="870" width="800" height="130" fill="${c}"/>`,
    // Un triángulo y una luna.
    `<path d="M${120 + ((h >>> 6) % 100)} 820 L400 ${200 + ((h >>> 10) % 120)} L${680 - ((h >>> 3) % 100)} 820 Z" fill="${a}"/><circle cx="600" cy="220" r="96" fill="${b}"/><circle cx="640" cy="200" r="86" fill="${fondo}"/><rect x="0" y="820" width="800" height="24" fill="${c}"/>`,
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000"><rect width="800" height="1000" fill="${fondo}"/>${formas[(h >>> 17) % formas.length]}</svg>`;
}

function fachada(h) {
  const [fondo, a, b, c] = PALETAS[(h >>> 3) % PALETAS.length];
  const arcos = 3 + ((h >>> 7) % 3), ancho = 620 / arcos;
  const puertas = Array.from({ length: arcos }, (_, i) => {
    const x = 140 + i * ancho + ancho * 0.18, w = ancho * 0.64;
    return `<path d="M${x} 470 V${300 + w / 2} a${w / 2} ${w / 2} 0 0 1 ${w} 0 V470 Z" fill="${fondo}"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600" width="900" height="600"><rect width="900" height="600" fill="${fondo}"/><circle cx="${680 - ((h >>> 5) % 420)}" cy="${120 + ((h >>> 9) % 60)}" r="64" fill="${b}"/><rect x="110" y="190" width="680" height="280" fill="${a}"/><rect x="90" y="160" width="720" height="34" fill="${c}"/>${puertas}<rect x="0" y="470" width="900" height="130" fill="${c}"/><rect x="0" y="470" width="900" height="14" fill="${b}"/></svg>`;
}

export function cartelDibujado(url) {
  const ruta = String(url).split("?")[0];
  const h = numero(ruta);
  return /\/importadas\//.test(ruta) ? fachada(h) : cartel(h);
}
