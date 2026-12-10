// Parcours essentiels sur téléphone, avec les vraies données.
import { expect, type Page, test } from "@playwright/test";

/** Premier lancement : choix du carburant, puis attente de la liste autour de Lyon. */
async function demarrer(page: Page) {
  await page.goto("/");
  await page.getByRole("radio", { name: /^Gazole/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/station/);
  await expect(page.locator("ol li").first()).toBeVisible();
}

test("premier lancement : stations autour de moi, prix et carte", async ({ page }) => {
  await demarrer(page);
  // Un prix au format français (1,789) est visible dans la liste.
  await expect(page.locator("ol li").first()).toContainText(/\d,\d{2,3}/);
  await expect(page.locator(".maplibregl-canvas")).toBeVisible();
  // La moyenne de la zone est affichée.
  await expect(page.getByText("Moyenne")).toBeVisible();
});

test("fiche station : prix, horaires et bouton « Y aller »", async ({ page }) => {
  await demarrer(page);
  await page.locator("ol li button").first().click();
  await expect(page.getByRole("link", { name: /Y aller/ })).toBeVisible();
  await expect(page.getByText("Tous les carburants")).toBeVisible();
  await page.getByRole("button", { name: "Retour à la liste" }).click();
  await expect(page.locator("ol li").first()).toBeVisible();
});

test("recherche d'une ville", async ({ page }) => {
  await demarrer(page);
  await page.getByRole("button", { name: "Chercher une ville ou une adresse" }).click();
  await page.getByRole("combobox").fill("Marseille");
  await page.getByRole("option", { name: /Marseille/ }).first().click();
  await expect(page.getByText(/Marseille/).first()).toBeVisible();
  await expect(page.locator("ol li").first()).toBeVisible();
});

test("filtres : le bouton indique le nombre de filtres actifs", async ({ page }) => {
  await demarrer(page);
  await page.getByRole("button", { name: /^Filtres/ }).click();
  await page.getByRole("switch", { name: /Automate/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Filtres \(1 actif\)/ })).toBeVisible();
});

test("mode trajet : stations le long de Lyon → Valence", async ({ page }) => {
  await demarrer(page);
  await page.getByRole("tab", { name: "Trajet" }).click();
  await page.getByRole("combobox", { name: "Arrivée" }).fill("Valence");
  await page.getByRole("option", { name: /Valence/ }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/station/, { timeout: 40_000 });
  await expect(page.getByText(/de détour/).first()).toBeVisible();
});

test("onglet Recharge : bornes électriques", async ({ page }) => {
  await demarrer(page);
  await page.getByRole("tab", { name: "Recharge" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/borne/);
  await expect(page.locator("ol li").first()).toContainText("kW");
});

test("ouverture suivante : les derniers résultats s'affichent tout de suite", async ({ page }) => {
  await demarrer(page);
  await page.reload();
  // Avant même la nouvelle réponse du serveur, la liste mémorisée est là.
  await expect(page.locator("ol li").first()).toBeVisible({ timeout: 3_000 });
});

test("tendance et données du jour disponibles", async ({ request }) => {
  const rep = await request.get("/api/tendance?carburant=gazole&dep=59");
  expect(rep.ok()).toBeTruthy();
  const json = await rep.json();
  expect(json.jours.length).toBeGreaterThanOrEqual(20);
  expect(json.frontaliers[0].code).toBe("BE");
});

test("liste en plein écran : la carte ne se voit plus à travers", async ({ page }) => {
  await demarrer(page);
  await page.getByRole("button", { name: "Agrandir la liste" }).click();
  const panneau = page.locator('section[aria-label="Liste des stations"]');
  await expect(panneau).toHaveAttribute("data-position", "plein");
  // Fond opaque : plus de pastilles de prix visibles par-dessus la liste.
  const fond = await panneau.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(fond).not.toMatch(/rgba\(.*,\s*0?\.\d+\)$/);
});

test("fiche station : prix sur 30 jours et signalement d'un prix faux", async ({ page }) => {
  await demarrer(page);
  await page.locator("ol li button").first().click();
  await expect(page.getByRole("heading", { name: "Prix sur 30 jours" })).toBeVisible();
  await expect(page.getByText("Plus bas", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Signaler un prix faux/ })).toHaveAttribute(
    "href",
    "https://www.prix-carburants.gouv.fr/contact/",
  );
});

test("mode trajet avec autonomie : arrêt conseillé en tête de liste", async ({ page }) => {
  await demarrer(page);
  await page.getByRole("tab", { name: "Trajet" }).click();
  await page.locator("#autonomie").fill("100");
  await page.getByRole("combobox", { name: "Arrivée" }).fill("Marseille");
  await page.getByRole("option", { name: /Marseille/ }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/station/, { timeout: 40_000 });
  await expect(page.getByText(/plein(s)? conseillé|Faites le plein avant le km/).first()).toBeVisible();
  await expect(page.locator("ol li").first()).toContainText(/Arrêt (conseillé|1 sur)/);
});
