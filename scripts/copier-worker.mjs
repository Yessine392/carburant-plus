// Copie le « worker » de MapLibre dans public/ : il est chargé à part par le navigateur,
// et le chemin calculé par la bibliothèque ne survit pas au regroupement des fichiers.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dossier = dirname(require.resolve("maplibre-gl/package.json"));
mkdirSync("public/maplibre", { recursive: true });
copyFileSync(join(dossier, "dist/maplibre-gl-worker.mjs"), "public/maplibre/maplibre-gl-worker.mjs");
console.log("Worker MapLibre copié dans public/maplibre/");
