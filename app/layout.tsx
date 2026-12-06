import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Carburant +", template: "%s · Carburant +" },
  description:
    "Trouvez en quelques secondes la station la moins chère autour de vous ou sur votre trajet. Gratuit, sans publicité, sans pistage. Une application Code Commun.",
  applicationName: "Carburant +",
  appleWebApp: { capable: true, title: "Carburant +", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icone.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icones/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#05070d" },
    { media: "(prefers-color-scheme: light)", color: "#f3f5f9" },
  ],
};

/**
 * Script exécuté avant l'affichage pour appliquer le bon thème sans clignotement :
 * préférence enregistrée sur l'appareil, sinon réglage du système.
 */
const scriptTheme = `(function(){try{var p=JSON.parse(localStorage.getItem('carburant-plus:preferences')||'{}').theme||'systeme';var s=p==='systeme'?(matchMedia('(prefers-color-scheme: light)').matches?'clair':'sombre'):p;document.documentElement.dataset.theme=s;}catch(e){document.documentElement.dataset.theme='sombre';}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" data-theme="sombre" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTheme }} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
