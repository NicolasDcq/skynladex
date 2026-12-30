import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Chemins relatifs : le dossier dist/ fonctionne aussi dans un sous-dossier (GitHub Pages, etc.).
  base: "./",
  // L'application elle-même est servie par serveur/serveur.mjs, sur le port 5173.
  // `npm run dev` sert à modifier le code, avec la même collection si le serveur tourne.
  server: { port: 5174, strictPort: true, proxy: { "/api": "http://localhost:5173" } },
});
