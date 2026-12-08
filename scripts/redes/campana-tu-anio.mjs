#!/usr/bin/env node
// OL-527: compila con esbuild `scripts/redes/campana-tu-anio.ts` (que reutiliza src/lib) y lo corre con las variables de .env (si hay).
// Uso: node scripts/redes/campana-tu-anio.mjs <calendario.csv> [--escribir] [--ahora <ISO>]
//   Sin --escribir solo imprime la lista revisada; con --escribir la guarda (lo que ya estaba no se duplica).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

// Dentro de node_modules: el paquete compilado encuentra @supabase/supabase-js y no ensucia git.
const salida = "node_modules/.cache/redes/campana-tu-anio.mjs";
let r = spawnSync("npx", ["esbuild", "scripts/redes/campana-tu-anio.ts", "--bundle", "--platform=node", "--format=esm", "--target=node22", "--packages=external", "--alias:@=./src",
  // `cargarHistorial` trae el cliente de la sesión (next/headers): fuera de Next se resuelve con su archivo, sin usarse.
  "--alias:server-only=./node_modules/server-only/empty.js", "--alias:next/headers=next/headers.js", `--outfile=${salida}`, "--log-level=warning"], { stdio: "inherit" });
if (r.status) process.exit(r.status);
const env = existsSync(".env") ? ["--env-file=.env"] : [];
r = spawnSync(process.execPath, [...env, salida, ...process.argv.slice(2)], { stdio: "inherit" });
process.exit(r.status ?? 1);
