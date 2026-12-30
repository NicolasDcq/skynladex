/*
 * Mode clair ou sombre. Tant que rien n'est choisi, l'application suit le réglage de l'appareil.
 * index.html applique le choix enregistré avant le premier affichage, pour éviter un éclair blanc.
 */
const KEY = "theme";
const device = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();

function read() {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "";
  } catch {
    return "";
  }
}

let chosen = read();

function apply() {
  document.documentElement.style.colorScheme = chosen;
  // La barre du navigateur suit aussi.
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.dataset.media ??= meta.media;
    meta.media = !chosen ? meta.dataset.media : meta.dataset.media.includes(chosen) ? "all" : "not all";
  }
  listeners.forEach((f) => f());
}

export const isDark = () => (chosen ? chosen === "dark" : device.matches);

export function toggleTheme() {
  chosen = isDark() ? "light" : "dark";
  try {
    localStorage.setItem(KEY, chosen);
  } catch {
    // Choix non retenu : il vaut jusqu'à la fermeture.
  }
  apply();
}

export const subscribeTheme = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

device.addEventListener("change", apply);
// Changé dans un autre onglet.
window.addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  chosen = read();
  apply();
});
apply();
