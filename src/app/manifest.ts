import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Manu Stock",
    short_name: "Manu Stock",
    description: "Gestion de stock, ventes, achats, réparations et caisse.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f5f7",
    theme_color: "#1d63e0",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Nouvelle vente", url: "/ventes", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Stock", url: "/stock", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
