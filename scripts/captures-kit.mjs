// Captures d'écran pour le kit de présentation (site Code Commun).
// Usage : node scripts/captures-kit.mjs <url> <dossier>
// Position de démonstration : Paris (Hôtel de Ville). Aucun compte, aucune donnée personnelle.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const URL = process.argv[2] ?? "https://carburant-plus.vercel.app";
const DOSSIER = process.argv[3] ?? "captures-kit";
mkdirSync(DOSSIER, { recursive: true });

const PARIS = { latitude: 48.8566, longitude: 2.3522 };
const navigateur = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const commun = {
  locale: "fr-FR",
  timezoneId: "Europe/Paris",
  geolocation: PARIS,
  permissions: ["geolocation"],
  colorScheme: "dark",
};
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

async function essai(nom, fn) {
  try {
    await fn();
    console.log("OK", nom);
  } catch (e) {
    console.log("ÉCHEC", nom, String(e).split("\n")[0]);
  }
}

/** Premier lancement : choix du gazole, attente de la liste et de la carte. */
async function demarrer(page, carburant = /^Gazole/) {
  await page.goto(URL);
  await page.getByRole("radio", { name: carburant }).click();
  await page.locator("ol li").first().waitFor({ timeout: 40_000 });
  await attendre(6000); // tuiles de carte et animations
}

// ---------- Téléphone : iPhone 13/14 (390 × 844, DPR 3 → 1170 × 2532) ----------
{
  const ctx = await navigateur.newContext({
    ...commun,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  });
  const page = await ctx.newPage();
  const cap = (n) => page.screenshot({ path: `${DOSSIER}/tel-${n}.png` });

  await essai("accueil choix", async () => {
    await page.goto(URL);
    await page.getByRole("radio", { name: /^Gazole/ }).waitFor();
    await attendre(1500);
    await cap("00-choix-carburant");
  });
  await essai("accueil", async () => {
    await page.getByRole("radio", { name: /^Gazole/ }).click();
    await page.locator("ol li").first().waitFor({ timeout: 40_000 });
    await attendre(7000);
    await cap("01-accueil");
  });
  await essai("liste pleine", async () => {
    await page.getByRole("button", { name: "Agrandir la liste" }).click();
    await attendre(1500);
    await cap("02-liste");
    // Tendance / économie plus bas dans la liste
    await page.getByRole("region", { name: "Tendance des prix" }).scrollIntoViewIfNeeded().catch(() => {});
    await page.locator('[aria-label="Tendance des prix"]').scrollIntoViewIfNeeded();
    await attendre(1500);
    await cap("03-tendance");
  });
  await essai("fiche", async () => {
    await page.goto(URL);
    await page.locator("ol li").first().waitFor({ timeout: 40_000 });
    await attendre(5000);
    await page.locator("ol li button").first().click();
    await page.getByRole("link", { name: /Y aller/ }).waitFor();
    await attendre(2500);
    await cap("04-fiche");
  });
  await essai("trajet", async () => {
    await page.goto(URL);
    await page.locator("ol li").first().waitFor({ timeout: 40_000 });
    await page.getByRole("tab", { name: "Trajet" }).click();
    await page.getByRole("combobox", { name: "Arrivée" }).fill("Orléans");
    await page.getByRole("option", { name: /Orléans/ }).first().click();
    await page.getByText(/de détour/).first().waitFor({ timeout: 60_000 });
    await attendre(7000);
    await cap("05-trajet");
    await page.getByRole("button", { name: "Agrandir la liste" }).click().catch(() => {});
    await attendre(1500);
    await cap("06-trajet-liste");
  });
  await essai("recharge", async () => {
    await page.goto(URL);
    await page.locator("ol li").first().waitFor({ timeout: 40_000 });
    await page.getByRole("tab", { name: "Recharge" }).click();
    await page.getByRole("heading", { level: 1 }).filter({ hasText: /borne/ }).waitFor({ timeout: 40_000 });
    await attendre(6000);
    await cap("07-recharge");
  });
  await essai("filtres", async () => {
    await page.getByRole("tab", { name: /Autour|Carburant/ }).first().click().catch(() => {});
    await page.locator("ol li").first().waitFor({ timeout: 40_000 });
    await page.getByRole("button", { name: /^Filtres/ }).click();
    await attendre(1500);
    await cap("08-filtres");
  });
  await ctx.close();
}

// ---------- Ordinateur : 1440 × 900 ----------
for (const theme of ["dark", "light"]) {
  const ctx = await navigateur.newContext({ ...commun, colorScheme: theme, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const cap = (n) => page.screenshot({ path: `${DOSSIER}/pc-${theme}-${n}.png` });
  await essai(`pc ${theme} accueil`, async () => {
    await demarrer(page);
    await cap("1-accueil");
  });
  await essai(`pc ${theme} fiche`, async () => {
    await page.locator("ol li button").first().click();
    await page.getByRole("link", { name: /Y aller/ }).waitFor();
    await attendre(3000);
    await cap("2-fiche");
  });
  await essai(`pc ${theme} trajet`, async () => {
    await page.goto(URL);
    await page.locator("ol li").first().waitFor({ timeout: 40_000 });
    await page.getByRole("tab", { name: "Trajet" }).click();
    await page.getByRole("combobox", { name: "Arrivée" }).fill("Orléans");
    await page.getByRole("option", { name: /Orléans/ }).first().click();
    await page.getByText(/de détour/).first().waitFor({ timeout: 60_000 });
    await attendre(7000);
    await cap("3-trajet");
  });
  await ctx.close();
}

// ---------- Bannière : page d'accueil à 1200 × 630 pour composition ----------
await navigateur.close();
