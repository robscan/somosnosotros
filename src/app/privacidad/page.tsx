import type { Metadata } from "next";
import Barra from "@/components/ui/Barra";
import plantilla from "@/components/ui/Plantilla.module.css";
import styles from "./legal.module.css";
import { MARCA, tituloDePagina } from "@/lib/marca";

export const metadata: Metadata = { title: tituloDePagina("Aviso de privacidad") };

/** Quién responde por los datos y por dónde se le escribe (correo personal del founder, decidido el 2026-09-14: el dominio no recibe correo). */
export const RESPONSABLE = { nombre: MARCA, contacto: "oscar@agenciaparadigma.com" };

/**
 * Aviso de privacidad (Ley Federal de Protección de Datos Personales en Posesión de los Particulares).
 * En llano y corto: qué datos, para qué, con quién se comparten y cómo pedir que se corrijan o se borren.
 * Borrador de la revisión del 2026-09-14; conviene que lo revise alguien de derecho antes de invitar por correo.
 */
export default function Privacidad() {
  return (
    <main className={plantilla.pagina}>
      <Barra volver={{ href: "/", texto: "Volver" }} />
      <div className={styles.texto}>
        <h1 className="titulo">Aviso de privacidad</h1>
        <p className="subtitulo">Última actualización: 26 de diciembre de 2026.</p>

        <h2>Quién responde por tus datos</h2>
        <p>
          {RESPONSABLE.nombre}, responsable del sitio somosnosotros.org, una plataforma para que la gente conozca los lugares culturales, los artistas y la agenda de su ciudad. Puedes escribirnos a {RESPONSABLE.contacto}.
        </p>

        <h2>Qué datos guardamos</h2>
        <ul>
          <li>Al entrar: tu correo. Con él te mandamos el código de acceso y, cuando exista, el boletín. Si entras con Apple o con Google, ellos nos dan tu correo y tu nombre (Google, también tu foto de perfil); los cambias en «Mi perfil». Si en Apple eliges ocultar tu correo, guardamos la dirección que Apple te da y nuestros correos te llegan a través de Apple.</li>
          <li>Tu perfil, si lo llenas: nombre, foto, colonia y una línea sobre ti. El nombre y la foto son públicos: aparecen en «quién va» a un evento.</li>
          <li>Lo que haces en la app: a qué eventos dices «Voy» o «Me interesa», y qué lugares y artistas sigues. Quien abre tu perfil puede ver los eventos próximos a los que vas.</li>
          <li>Lo que contestas para ordenar tu Inicio: a qué exposición o taller dices «Ya fui» y qué quitas con «No me interesa». Solo lo ves tú: no sale en tu perfil ni en «quién va». Con cuenta se guarda en ella y se borra con ella; sin cuenta se queda en tu teléfono.</li>
          <li>Si activas avisos en el teléfono: la suscripción que nos da tu navegador para mandarte notificaciones. No es tu número.</li>
          <li>Qué avisos quieres («Mis planes», «Lo que sigo», «Mi fin de semana») y la ciudad que eliges para ellos. Si enciendes «Mi fin de semana», también los tres planes que te mandamos cada jueves: los guardamos 30 días, para que al tocar el aviso veas los mismos y para no repetírtelos mientras tanto. Solo lo ves tú, en Ajustes y en Inicio, y se borra con tu cuenta. De los avisos de «Lo que sigo» guardamos 30 días qué eventos llevaban, para no repetírtelos; también se borra con tu cuenta.</li>
          <li>El último día que abriste la app: solo el día, no la hora ni qué miraste. Lo ve solo la administración, para saber si la gente vuelve.</li>
          <li>Tu ubicación, solo cuando la pides con un toque (por ejemplo «Cerca de mí» o al buscar una dirección al publicar un lugar o evento): sirve para ordenar la lista, centrar el mapa o acercar la búsqueda de direcciones. Vive en tu teléfono, aproximada y por poco tiempo; puede viajar a Mapbox para esa búsqueda, pero nunca se guarda en nuestra base ni queda asociada a tu cuenta.</li>
          <li>Cuántas veces se abre la ficha de un evento: una por persona al día, sin tu nombre, tu cuenta ni tu IP. Sirve para que lo más visto salga en Destacados. A quien publicó el evento y a la administración no se les cuenta.</li>
          <li>Contamos cuántos avisos se abren, por tipo y por día, sin saber quién: no se guarda tu cuenta, tu teléfono ni de qué evento era.</li>
          <li>Lo que publicas: lugares, eventos, artistas, fotos y enlaces. Es público por definición.</li>
        </ul>

        <h2>Para qué</h2>
        <ul>
          <li>Para que entres sin contraseña y para que lo que publicas lleve tu nombre.</li>
          <li>Para avisarte en el teléfono, si lo pediste, de eventos nuevos de lo que sigues, de cambios de fecha o lugar, del día de un evento al que vas y, si lo enciendes, de tres planes para tu fin de semana. En Ajustes eliges cuáles.</li>
          <li>El correo de avisos viene encendido al crear tu cuenta, pero no te mandamos nada por correo hasta que exista el boletín. Lo apagas con el enlace de baja que trae cada correo.</li>
          <li>Para que la administración pueda revisar reportes, contactarte si reclamas una ficha y escribirte si hace falta por tu cuenta o por lo que publicaste. Tu correo solo lo ve la administración.</li>
        </ul>

        <h2>Fichas tomadas de catálogos públicos</h2>
        <p>
          Parte de las fichas de artistas y lugares se trajeron del Catálogo de Artistas Potosinos de la Dirección de Cultura Municipal: nombre, disciplina, descripción y redes públicas. No copiamos fotos. Los correos de contacto de ese catálogo se guardan aparte, nadie los ve en el sitio, y se usan una sola vez para invitar a cada artista a reclamar su ficha. Si es tu ficha y quieres cambiarla o que se quite, tócala y elige «Reclamar esta ficha», o escríbenos.
        </p>

        <h2>Con quién se comparten</h2>
        <p>
          Con las empresas que hacen funcionar el sitio, y solo para eso: Supabase (base de datos y acceso), Vercel (servidor), Resend (correos), Mapbox (mapa y direcciones) y Anthropic (lectura automática del cartel de un evento, solo la imagen que subes).
        </p>
        <p>
          Para saber cómo se usa la app medimos con Vercel Analytics y Google Analytics qué páginas se ven y acciones sin nombre, como que se publicó un evento o que alguien dijo «Voy». Sin sus cookies y sin identificar a nadie: no se manda tu nombre, tu correo, lo que escribes al buscar ni tu ubicación. A la administración no se le miden páginas ni acciones. Si la app no pudo cargar, la siguiente vez que se abre anota que pasó y si fue la red o el servidor, sin datos tuyos. Con Vercel Speed Insights medimos además cuánto tarda en cargar cada pantalla, también sin cookies y sin identificar a nadie; esa medida sí incluye a la administración.
        </p>
        <p>
          Si eliges entrar con Apple o con Google, ellos confirman quién eres y saben que entraste a {MARCA}; no les mandamos nada más. No vendemos ni cedemos tus datos a nadie más.
        </p>

        <h2>Tus derechos</h2>
        <p>
          Puedes ver y cambiar tus datos en «Mi perfil», apagar los avisos en Ajustes, y borrar tu cuenta con un toque: se borra tu correo, tu perfil con su foto, lo que sigues, a qué vas y lo que contestaste («Ya fui», «No me interesa»). Lo que publicaste (lugares, eventos) se queda para la comunidad, sin tu nombre. Para acceder, rectificar, cancelar u oponerte al uso de tus datos (derechos ARCO), escríbenos a {RESPONSABLE.contacto} y te respondemos en un máximo de 20 días hábiles.
        </p>

        <h2>Cookies</h2>
        <p>Usamos la cookie de sesión que te mantiene dentro y, mientras entras con Apple o con Google, otra que dura 10 minutos y comprueba que la vuelta es tuya. Si no has entrado y abres la ficha de un evento, una más que dura un día: un número al azar para no contar dos veces tu visita. No dice quién eres y no sale del sitio. Si llegas por un enlace nuestro en Instagram o Facebook, anotamos con esa visita de cuál red vino, nada más. Ninguna cookie de rastreo ni de publicidad.</p>

        <h2>Cambios</h2>
        <p>Si este aviso cambia, lo verás aquí con la fecha nueva. Si el cambio afecta a cómo usamos tus datos, te lo diremos por correo.</p>

        <small>Reglas de uso: <a href="/reglas">somosnosotros.org/reglas</a></small>
      </div>
    </main>
  );
}
