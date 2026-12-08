"use server";

import { localAIso, ZONA_INICIAL } from "@/lib/fechas";
import { esUuid } from "@/lib/formulario";
import { clienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import { HORAS_CAMPANA } from "./campanaSemana";

/**
 * OL-527 (bitácora 561): «Quitar» y «Mover» un lugar de la campaña «Tu año» desde su hoja en la pestaña «Semana». Solo la administración: se
 * comprueba aquí y la base lo vuelve a comprobar (`instagram_campana_quitar`, `instagram_campana_mover`). Lo que ya salió (o se está
 * publicando) no se cambia.
 */

export type HechoCampana = { ok: true } | { ok: false; mensaje: string };

const SOLO_ADMIN: HechoCampana = { ok: false, mensaje: "Solo la administración maneja la campaña." };
const NO_SE_PUDO: HechoCampana = { ok: false, mensaje: "No se pudo guardar. Intenta de nuevo." };

async function sesionAdmin() {
  const actual = await usuarioActual();
  if (!actual || actual.perfil.rol !== "admin") return null;
  return clienteServidor();
}

const frase = (e: { code?: string; message?: string } | null): HechoCampana =>
  e?.code === "55000"
    ? { ok: false, mensaje: "Ya salió en Instagram (o se está publicando): ya no se cambia." }
    : e?.code === "23505"
      ? { ok: false, mensaje: "Esa hora ya la tiene otro lugar de la campaña." }
      : e?.code === "22023"
        ? { ok: false, mensaje: "Esa hora ya pasó: elige otra." }
        : NO_SE_PUDO;

export async function quitarDeCampana(id: string): Promise<HechoCampana> {
  const s = esUuid(id) ? await sesionAdmin() : null;
  if (!s) return SOLO_ADMIN;
  const { error } = await s.rpc("instagram_campana_quitar", { p_id: id });
  return error ? frase(error) : { ok: true };
}

/** Mueve el lugar a otro día y hora (de San Luis) de la campaña; uno quitado vuelve a quedar programado. */
export async function moverEnCampana(id: string, fecha: string, hora: string): Promise<HechoCampana> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !(HORAS_CAMPANA as readonly string[]).includes(hora)) return NO_SE_PUDO;
  const cuando = localAIso(`${fecha}T${hora}`, ZONA_INICIAL);
  const s = cuando && esUuid(id) ? await sesionAdmin() : null;
  if (!s) return cuando ? SOLO_ADMIN : NO_SE_PUDO;
  const { error } = await s.rpc("instagram_campana_mover", { p_id: id, p_cuando: cuando });
  return error ? frase(error) : { ok: true };
}
