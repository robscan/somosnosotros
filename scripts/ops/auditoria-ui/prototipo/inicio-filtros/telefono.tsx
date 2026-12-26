/**
 * El teléfono del prototipo de OL-548 y OL-550 (bitácora 583): la app real (barra, navegación e Inicio, sus componentes y sus estilos tal cual)
 * con la agenda pública de un fin de semana. `hoy` monta el `Inicio` de producción sin tocarlo; `propuesta`, el de este prototipo. Los dos corren
 * dentro de un marco propio: el reloj, la dirección y la memoria del teléfono son de mentira (`inicio-filtros.mjs` los pone antes de este archivo).
 */
import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import Armazon from "@/components/Armazon";
import BarraApp from "@/components/BarraApp";
import Inicio from "@/components/Inicio";
import NavSecciones from "@/components/NavSecciones";
import nav from "@/components/NavSecciones.module.css";
import BotonIcono from "@/components/ui/BotonIcono";
import { IconoCampana, IconoPersona } from "@/components/ui/Iconos";
import plantilla from "@/components/ui/Plantilla.module.css";
import { SIN_FILTROS } from "@/lib/agenda";
import type { Agenda } from "@/lib/cargarAgenda";
import type { CiudadConDatos } from "@/lib/ciudad";
import { sumarDiasIso } from "@/lib/calendario";
import { diaLocal, eventoPaso } from "@/lib/fechas";
import { elegirFinDeSemana } from "@/lib/finDeSemana";
import type { FindeGuardado } from "@/lib/finDeSemanaServidor";
import { agendaDe, MOMENTOS, motivosDe, type Config } from "./personas";
import { suplentesDe } from "./finde";
import InicioPropuesta from "./InicioPropuesta";
import "@/app/globals.css";

type Datos = { agendas: Record<"llena" | "tranquila", Agenda["eventos"]> };
declare global {
  interface Window {
    __datos: Datos;
    __config: Config;
    /** Pone el reloj del teléfono. */
    __ponerAhora: (iso: string) => void;
    /** Deja la dirección y la memoria del teléfono como recién abierto. */
    __reiniciar: (direccion: string) => void;
    __configurar: (config: Config) => void;
  }
}

const ZONA = "America/Mexico_City";
const ciudad = (slug: string, nombre: string, lng: number, lat: number, eventos: number): CiudadConDatos => ({ slug, nombre, centro: { lng, lat }, zoom: 13, lugares: 40, eventos, zona: ZONA, centroConocido: true });
const CIUDADES = [ciudad("san-luis-potosi", "San Luis Potosí", -100.9764, 22.1497, 60), ciudad("ciudad-de-mexico", "Ciudad de México", -99.1332, 19.4326, 90), ciudad("queretaro", "Querétaro", -100.3899, 20.5888, 40)];

function Telefono({ config }: { config: Config }) {
  const { datos, finde, hoy, tres, suplentes } = useMemo(() => {
    const m = MOMENTOS[config.momento];
    const ahora = new Date(m.ahora);
    const eventos = window.__datos.agendas[m.agenda];
    const semana = { desde: m.viernes, hasta: sumarDiasIso(m.viernes, 2) };
    // Los tres se eligen el jueves a las 7 pm, con lo que había entonces; no cambian aunque pase el fin de semana.
    const alElegir = agendaDe(eventos.filter((e) => !eventoPaso(e.inicio, e.fin, new Date(m.eleccion), e.zona)), config.cuenta, new Date(m.eleccion));
    const planes = elegirFinDeSemana({ eventos: alElegir.eventos, semana, destacados: new Set(alElegir.destacados.map((d) => d.id)), motivos: motivosDe(alElegir), fuera: new Set(), ahora: new Date(m.eleccion) });
    const guardado: FindeGuardado | null = planes && { semana: m.viernes, planes: planes.map((plan) => ({ plan, evento: eventos.find((e) => e.id === plan.evento_id) ?? null })) };
    // Lo que ya terminó no llega: lo quita la base (`termina`).
    const vigentes = agendaDe(eventos.filter((e) => !eventoPaso(e.inicio, e.fin, ahora, e.zona)), config.cuenta, ahora);
    const tres = guardado?.planes.flatMap(({ plan, evento }) => (evento ? [{ plan, evento }] : [])) ?? [];
    const suplentes = suplentesDe({ agenda: vigentes, semana, motivos: motivosDe(vigentes), ahora }, tres);
    return { datos: vigentes, finde: Promise.resolve(guardado), hoy: diaLocal(ahora, ZONA), tres, suplentes };
  }, [config]);
  const avisos = config.cuenta ? { cuenta: "persona-del-prototipo", preguntado: true, correo: "", llavePush: "" } : null;
  const [agenda] = useState(() => Promise.resolve(datos));
  const comunes = { ciudad: CIUDADES[0], ciudades: CIUDADES, hoy, zona: ZONA, conSesion: config.cuenta, avisos };
  return (
    <Armazon
      barra={<BarraApp admin={null} sesion={config.cuenta ? <BotonIcono href="/novedades" aria-label="Novedades"><IconoCampana width={26} height={26} /></BotonIcono> : null} />}
      nav={<NavSecciones perfil={config.cuenta ? <span className={nav.avatar}>A</span> : <IconoPersona width={26} height={26} />} />}
    >
      <main className={plantilla.raiz}>
        {config.version === "hoy" ? (
          <Inicio {...comunes} agenda={agenda} finde={config.entra === "aviso" ? finde : null} filtrosIniciales={SIN_FILTROS} />
        ) : (
          <InicioPropuesta {...comunes} datos={datos} tres={tres} suplentes={suplentes} conAtajos={config.atajos} preguntar={config.cuenta && config.entra === "app"} />
        )}
      </main>
    </Armazon>
  );
}

function preparar(config: Config) {
  window.__ponerAhora(MOMENTOS[config.momento].ahora);
  window.__reiniciar(config.version === "hoy" && config.entra === "aviso" ? "/?ver=tu-fin-de-semana" : "/");
}

// Cada cambio de momento o de persona es un teléfono recién abierto: otra `key`, otro Inicio.
const raiz = createRoot(document.getElementById("root")!);
let vez = 0;
window.__configurar = (config) => {
  preparar(config);
  raiz.render(<Telefono key={vez++} config={config} />);
};
window.__configurar(window.__config);
