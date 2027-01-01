import type { MetadataRoute } from "next";

/** Permite instalar la app. Necesita internet: no guarda datos en el equipo. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lukandia",
    short_name: "Lukandia",
    description: "Finanzas personales, mes a mes.",
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#fafaf9",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
