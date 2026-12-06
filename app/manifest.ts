// Manifeste de la PWA (application installable).
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Carburant +",
    short_name: "Carburant +",
    description: "La station la moins chère autour de vous ou sur votre trajet. Gratuit, sans publicité, sans pistage.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#05070d",
    theme_color: "#05070d",
    categories: ["travel", "navigation", "utilities"],
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icones/icone-masquable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icone.svg", sizes: "any", type: "image/svg+xml" },
    ],
    shortcuts: [
      { name: "Autour de moi", url: "/", icons: [{ src: "/icones/icone-192.png", sizes: "192x192" }] },
      { name: "Sur mon trajet", url: "/trajet", icons: [{ src: "/icones/icone-192.png", sizes: "192x192" }] },
    ],
  };
}
