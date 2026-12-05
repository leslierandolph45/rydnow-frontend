import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rydnow — rides, parcels and waste pickup",
    short_name: "Rydnow",
    description: "Book an okada, send a parcel or get your waste collected in Ghana. Riders: go online and earn.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#1739a8",
    lang: "en-GB",
    categories: ["travel", "navigation", "business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Book an okada", url: "/book?service=okada", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Send a parcel", url: "/book?service=parcel", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Rider home", url: "/rider", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
