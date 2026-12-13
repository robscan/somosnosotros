"use server";

import { nombradasEnEvento } from "@/lib/artistasEnTexto";
import { indiceNombrables, TOPE_NOMBRADAS, type Nombrada } from "@/lib/fichasNombrables";
import { LIMITES_EVENTO } from "@/lib/limites";

/** La descripción de un evento importado puede pasar del tope del formulario: se lee hasta tres veces ese tope. */
const TOPE_DESCRIPCION = LIMITES_EVENTO.descripcion * 3;
const texto = (v: unknown, tope: number) => (typeof v === "string" ? v.slice(0, tope) : "");

/**
 * Las fichas de artista que nombran el título y la descripción de un evento (OL-530): «Quién» las propone listas para agregar con un toque. Solo
 * lee fichas visibles (públicas) y no liga nada: se ligan al publicar o guardar, si la persona las agregó. Un fallo da la lista vacía.
 */
export async function artistasNombrados(titulo: unknown, descripcion: unknown, ciudad: unknown): Promise<Nombrada[]> {
  const indice = await indiceNombrables();
  if (!indice) return [];
  return nombradasEnEvento(indice, texto(titulo, LIMITES_EVENTO.titulo), texto(descripcion, TOPE_DESCRIPCION), texto(ciudad, 120) || null, TOPE_NOMBRADAS);
}
