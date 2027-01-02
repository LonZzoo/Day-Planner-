import type { MetadataRoute } from "next";

/** Lets phones install the planner as an app (icon on the home screen, no browser bar). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "My Day Planner",
    short_name: "Planner",
    description: "A personal day planner: timeline, top three, focus timer, habits and notes.",
    start_url: "/",
    display: "standalone",
    background_color: "#5b4bdb",
    theme_color: "#5b4bdb",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
