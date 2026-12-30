/** Couleurs proposées pour un classeur. "" est le noir d'origine. */
export const COVERS = [
  { color: "", label: "Noir" },
  { color: "#6b7280", label: "Gris" },
  { color: "#f1f2f4", label: "Blanc" },
  { color: "#b3262e", label: "Rouge" },
  { color: "#e0701f", label: "Orange" },
  { color: "#f2c230", label: "Jaune" },
  { color: "#1f7a4a", label: "Vert" },
  { color: "#148f94", label: "Turquoise" },
  { color: "#2458ba", label: "Bleu" },
  { color: "#6b3fb3", label: "Violet" },
  { color: "#d9508c", label: "Rose" },
  { color: "#6d4529", label: "Marron" },
];

/** Couleur de la couverture, avec une encre noire ou blanche selon ce qui se lit le mieux. */
export function coverStyle(color) {
  if (!color) return undefined;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(color.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2;
  return {
    "--cover": color,
    "--cover-ink": light ? "#17181c" : "#fff",
    "--cover-edge": "inset 0 0 0 1px rgb(128 128 128 / 0.35)",
  };
}
