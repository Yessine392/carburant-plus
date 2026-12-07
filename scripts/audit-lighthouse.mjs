// Audit Lighthouse (profil mobile) de l'adresse donnée. Échoue si l'accessibilité, les
// bonnes pratiques ou le référencement passent sous 95 ; la performance (qui varie selon
// la machine de test) est signalée sous 90 sans faire échouer.
// Usage : node scripts/audit-lighthouse.mjs https://carburant-plus.vercel.app
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "https://carburant-plus.vercel.app";
const SEUILS = { accessibility: 95, "best-practices": 95, seo: 95 };
const SEUIL_PERF = 90;

// Lighthouse a besoin d'un Chrome : on prend celui installé par Playwright.
process.env.CHROME_PATH ||= chromium.executablePath();
execFileSync(
  "npx",
  [
    "--yes",
    "lighthouse@12",
    url,
    "--quiet",
    "--chrome-flags=--headless=new --no-sandbox",
    "--output=json",
    "--output=html",
    "--output-path=./lighthouse",
  ],
  { stdio: "inherit" },
);

const rapport = JSON.parse(readFileSync("./lighthouse.report.json", "utf8"));
let echec = false;
for (const [cle, c] of Object.entries(rapport.categories)) {
  const score = Math.round(c.score * 100);
  const seuil = SEUILS[cle];
  const ok = seuil ? score >= seuil : score >= SEUIL_PERF;
  console.log(`${ok ? "✓" : seuil ? "✗" : "!"} ${c.title} : ${score}`);
  if (!ok) {
    for (const ref of c.auditRefs) {
      const a = rapport.audits[ref.id];
      if (ref.weight > 0 && a.score !== null && a.score < 0.9) console.log(`    – ${a.title}`);
    }
    if (seuil) echec = true;
  }
}
// Copie lisible pour les artefacts.
execFileSync("cp", ["./lighthouse.report.html", "./lighthouse.html"]);
process.exit(echec ? 1 : 0);
