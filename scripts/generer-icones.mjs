// Génère les icônes PNG de la PWA à partir de public/icone.svg (à relancer si le logo change).
import sharp from "sharp";
import { readFileSync } from "node:fs";

const svg = readFileSync("public/icone.svg", "utf8");
// Version « maskable » : fond plein et logo réduit dans la zone de sécurité (80 %).
const masquable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#0f766e"/><g transform="translate(6.4 6.4) scale(.8)">${svg.replace(/<\/?svg[^>]*>/g, "").replace('rx="18"', 'rx="0"')}</g></svg>`;

const sorties = [
  { f: "public/icones/icone-192.png", t: 192, s: svg },
  { f: "public/icones/icone-512.png", t: 512, s: svg },
  { f: "public/icones/icone-masquable-512.png", t: 512, s: masquable },
  { f: "public/icones/apple-touch-icon.png", t: 180, s: masquable },
];
for (const { f, t, s } of sorties) {
  await sharp(Buffer.from(s)).resize(t, t).png().toFile(f);
  console.log("✓", f);
}
