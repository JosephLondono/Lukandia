import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { Analytics } from "@/components/analytics";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Lukandia", template: "%s · Lukandia" },
  description: "Finanzas personales, mes a mes.",
  appleWebApp: { title: "Lukandia" },
  // Es una app privada: no debe aparecer en buscadores.
  robots: { index: false, follow: false },
  // Demuestra a Google Search Console que el sitio es nuestro. Es pública y no
  // se puede quitar: sin ella se pierde la verificación.
  verification: { google: "HcD3s80uYmbTiuwHKjbl-E_PmPJwMtOHjWaO1U9J5Qo" },
};

export const viewport: Viewport = {
  // Usa toda la pantalla; la barra inferior respeta el borde del celular.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafaf9" },
    { media: "(prefers-color-scheme: dark)", color: "#121312" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geist.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
