import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EdgeQC Analyse",
  description: "Analyse vidéo de hockey par IA : prise de décision, positionnement et comparaison aux pros.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr-CA">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Barlow:wght@400;500;600&display=swap"
        />
      </head>
      <body>
        <header className="bandeau">
          <span className="bandeau__marque">EdgeQC</span>
          <span className="bandeau__produit">Analyse vidéo</span>
        </header>
        {children}
      </body>
    </html>
  );
}
