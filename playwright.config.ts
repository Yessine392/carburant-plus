// Tests de bout en bout sur mobile (Android et iPhone), lancés après chaque mise en ligne
// par GitHub Actions, contre le site déployé (variable URL_A_TESTER).
import { defineConfig, devices } from "@playwright/test";

const URL_A_TESTER = process.env.URL_A_TESTER ?? "https://carburant-plus.vercel.app";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 20_000 },
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: URL_A_TESTER,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    // Position fixe (Lyon) : les tests ne dépendent pas de l'endroit où tourne GitHub.
    geolocation: { latitude: 45.764, longitude: 4.8357 },
    permissions: ["geolocation"],
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // En local, réutilise le Chromium déjà installé si on l'indique.
    launchOptions: process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
  },
  projects: [
    { name: "android", use: { ...devices["Pixel 7"] } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
  ],
});
