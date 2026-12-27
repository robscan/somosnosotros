import comun from "@/components/Lista.module.css";
import Boton from "@/components/ui/Boton";
import { contarCon } from "@/lib/filtros";
import { hrefLista, NOMBRES_LISTA, puestosDeLista, vacioDe, type Lista, type SeccionPanel } from "@/lib/panel";

/** Una lista de Administración sin nada: por qué y, con un filtro puesto, el botón que lo quita con cuánto aparece (OL-550; en el front, `Resultados`). */
export default function VacioLista({ seccion, lista, conteos }: { seccion: SeccionPanel; lista: Lista; conteos: Record<string, number> | null }) {
  const [puesto] = puestosDeLista(seccion, lista.filtro);
  const n = conteos && puesto ? conteos[puesto.sin] : null;
  return (
    <div className={comun.vacio}>
      <p>{vacioDe(seccion, lista.filtro, lista.q)}</p>
      {puesto && n !== 0 && (
        <Boton href={hrefLista(seccion, { ...lista, filtro: puesto.sin, n: undefined })} variante="secundario" forma="pildora" alto="control" ancho="contenido" scroll={false} replace>
          Quitar {puesto.etiqueta}
          {n !== null && ` · ${contarCon(n, NOMBRES_LISTA[seccion])}`}
        </Boton>
      )}
    </div>
  );
}
