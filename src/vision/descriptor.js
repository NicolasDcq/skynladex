/*
 * Empreinte visuelle d'une carte, commune au script de préparation (Node) et à l'application.
 * On part d'une vignette RVB de 32 × 44 et on garde les basses fréquences de la luminance et
 * des deux chrominances : stable face au flou, au bruit et aux petits défauts de cadrage.
 */
export const THUMB_W = 32;
export const THUMB_H = 44;

// Coefficients gardés par canal : [largeur, hauteur]
const BANDS = [
  [10, 12],
  [6, 7],
  [6, 7],
];
export const DIMS = BANDS.reduce((sum, [w, h]) => sum + w * h - 1, 0);

const cosines = (size, count) =>
  Array.from({ length: count }, (_, k) =>
    Float32Array.from({ length: size }, (_, i) => Math.cos((Math.PI * k * (i + 0.5)) / size)),
  );
const COS_X = cosines(THUMB_W, 10);
const COS_Y = cosines(THUMB_H, 12);

/** pixels : RVB entrelacé, 32 × 44. Renvoie DIMS valeurs, normalisées par canal. */
export function rawDescriptor(pixels) {
  const count = THUMB_W * THUMB_H;
  const planes = [new Float32Array(count), new Float32Array(count), new Float32Array(count)];
  for (let i = 0; i < count; i++) {
    const r = pixels[i * 3];
    const g = pixels[i * 3 + 1];
    const b = pixels[i * 3 + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    planes[0][i] = y;
    planes[1][i] = b - y;
    planes[2][i] = r - y;
  }
  const out = new Float32Array(DIMS);
  let at = 0;
  BANDS.forEach(([bw, bh], channel) => {
    const plane = planes[channel];
    const start = at;
    let energy = 0;
    const rows = new Float32Array(THUMB_H);
    for (let kx = 0; kx < bw; kx++) {
      const cx = COS_X[kx];
      for (let y = 0; y < THUMB_H; y++) {
        let sum = 0;
        for (let x = 0; x < THUMB_W; x++) sum += plane[y * THUMB_W + x] * cx[x];
        rows[y] = sum;
      }
      for (let ky = 0; ky < bh; ky++) {
        if (kx === 0 && ky === 0) continue; // luminosité moyenne : dépend de l'éclairage
        const cy = COS_Y[ky];
        let sum = 0;
        for (let y = 0; y < THUMB_H; y++) sum += rows[y] * cy[y];
        out[at++] = sum;
        energy += sum * sum;
      }
    }
    const scale = 1 / Math.sqrt(energy + 1e5);
    for (let i = start; i < at; i++) out[i] *= scale;
  });
  return out;
}

/** Retire ce que toutes les cartes ont en commun (le cadre), puis met à la longueur 1. */
export function whiten(raw, mean, std) {
  const out = new Float32Array(DIMS);
  let norm = 0;
  for (let i = 0; i < DIMS; i++) {
    out[i] = (raw[i] - mean[i]) / std[i];
    norm += out[i] * out[i];
  }
  const scale = 1 / (Math.sqrt(norm) || 1);
  for (let i = 0; i < DIMS; i++) out[i] *= scale;
  return out;
}
