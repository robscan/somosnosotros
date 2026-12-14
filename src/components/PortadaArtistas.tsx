"use client";

import { topeDeSemana, type PortadaArtistas as Portada, type RenglonSemana } from "@/lib/portadaArtistas";
import Destacados from "./Destacados";
import RenglonArtista from "./RenglonArtista";
import type { EstadoBotonRenglon } from "./ui/BotonRenglon";
import CargarMas from "./ui/CargarMas";
import Grupo from "./ui/Grupo";
import Plegado from "./ui/Plegado";

type Props = {
  portada: Portada;
  /** El botón de Seguir de cada renglón (el de la lista, `useSeguirEnLista`). */
  boton: (id: string, nombre: string) => EstadoBotonRenglon | undefined;
  /** «Siguen en exposición» abierto: lo recuerda la memoria de pantalla de Artistas. */
  siguenAbierto: boolean;
  onSiguen: (abierto: boolean) => void;
  /** «Con eventos esta semana» entera (tras «Ver N más»): también la recuerda la memoria de pantalla. */
  semanaAbierta: boolean;
  onSemana: () => void;
};

/**
 * Lo de arriba de Artistas (OL-528, prototipo firmado «Artistas vuelve a la barra», bitácora 562), con piezas que ya existen:
 * - **Artistas destacadxs**: el carril con la tarjeta mediana de un artista (`Destacados` forma `artista`, OL-372 E9), en el orden de la tira; un
 *   destacado con fecha esta semana la lleva en violeta en la tarjeta.
 * - **Con eventos esta semana · N**: un renglón por artista con cuándo y dónde (`RenglonArtista` con `cita`), por fecha. A la vista, como mucho
 *   `TOPE_SEMANA` (`topeDeSemana`: con foto primero); el resto, tras «Ver N más» (`ui/CargarMas`, como un día de Inicio), en la misma pantalla.
 * - **Siguen en exposición · N**: plegado (`ui/Plegado` vigente) tras la semana, como hermano y no dentro de su grupo: al abrirlo, el título pegado
 *   de la semana ya no lo acompaña (solo un título fijo a la vez).
 * Con 3 artistas o más en la semana, la semana va primero; si no, los destacados. Lo vacío no se pinta.
 */
export default function PortadaArtistas({ portada, boton, siguenAbierto, onSiguen, semanaAbierta, onSemana }: Props) {
  const renglon = ({ artista: a, cita }: RenglonSemana) => <RenglonArtista key={a.id} artista={a} boton={boton(a.id, a.nombre)} cita={{ cuando: cita.cuando, titulo: cita.evento.titulo, sitio: cita.evento.sitio }} />;
  const n = portada.semana.length;
  const { vista, resto } = semanaAbierta ? { vista: portada.semana, resto: [] } : topeDeSemana(portada.semana);
  const destacados = portada.destacados.length > 0 && <Destacados key="destacados" tarjetas={portada.destacados} forma="artista" encabezado="Artistas destacadxs" memoria="artistas-destacados" enSuOrden />;
  const semana = [
    n > 0 && (
      <Grupo key="semana" titulo="Con eventos esta semana" cuenta={n} detalle={n === 1 ? "1" : undefined} aparte={portada.semanaPrimero ? "primero" : true}>
        {vista.map(renglon)}
      </Grupo>
    ),
    resto.length > 0 && <CargarMas key="semana-mas" hayMas esqueleto={false} texto={`Ver ${resto.length} más`} onVerMas={onSemana} />,
    portada.siguen.length > 0 && (
      <Plegado key="siguen" titulo="Siguen en exposición" numero={portada.siguen.length} vigente abierto={siguenAbierto} onCambiar={onSiguen}>
        <ul>{portada.siguen.map(renglon)}</ul>
      </Plegado>
    ),
  ];
  return portada.semanaPrimero ? (
    <>
      {semana}
      {destacados}
    </>
  ) : (
    <>
      {destacados}
      {semana}
    </>
  );
}
