/*
 * Devine si une carte photographiée est une reverse, en la comparant à l'image normale de la même
 * carte. Deux indices, réglés sur de vraies photos de classeur :
 *  - le motif brillant rend le bas de la carte bien plus contrasté que sur l'image ;
 *  - depuis Écarlate et Violet, le bord gris des reverses brille : sa teinte et sa clarté varient.
 * Un « non » ne prouve rien : sans reflet au moment de la photo, une reverse ressemble à une normale.
 */
export const FOIL_W = 360;
export const FOIL_H = 504;

/** Cartes à bord gris, dont le bord des reverses brille. */
const SILVER = /^(sv|me)/;

/** Moyenne [r, v, b] d'un rectangle donné en part de la carte. */
function mean(px, x0, y0, x1, y1) {
  const sum = [0, 0, 0];
  let count = 0;
  for (let y = Math.floor(y0 * FOIL_H); y < y1 * FOIL_H; y++) {
    for (let x = Math.floor(x0 * FOIL_W); x < x1 * FOIL_W; x++) {
      const i = (y * FOIL_W + x) * 4;
      for (let c = 0; c < 3; c++) sum[c] += px[i + c];
      count++;
    }
  }
  return sum.map((v) => v / count);
}
const light = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;

/** Contraste du bas de la carte, en ignorant les extrêmes (texte, petit reflet). */
function bodySpread(px) {
  const values = [];
  for (let y = 0.52; y < 0.805; y += 0.016) {
    for (let x = 0.1; x < 0.88; x += 0.022) values.push(light(mean(px, x, y, x + 0.022, y + 0.016)));
  }
  values.sort((a, b) => a - b);
  const at = (p) => values[Math.floor(values.length * p)];
  return (at(0.85) - at(0.15)) / Math.max(1, at(0.5));
}

/**
 * Cassures nettes dans le bas de la carte, absentes de l'image normale : le motif d'une reverse a
 * des contours, alors qu'un reflet sur la pochette est un dégradé.
 */
function bodyBreaks(px, normal) {
  const steps = [];
  for (let y = 0.52; y < 0.805; y += 0.016) {
    let last = null;
    for (let x = 0.1; x < 0.88; x += 0.022) {
      const box = [x, y, x + 0.022, y + 0.016];
      const now = Math.log((light(mean(px, ...box)) + 8) / (light(mean(normal, ...box)) + 8));
      if (last !== null) steps.push(Math.abs(now - last));
      last = now;
    }
  }
  steps.sort((a, b) => a - b);
  return steps[Math.floor(steps.length * 0.8)] * 100;
}

/** Variations le long des bords gauche et droit : teinte et clarté, en %. */
function edgeChanges(px) {
  let tint = 0;
  let shine = 0;
  let count = 0;
  for (const [x0, x1] of [[0.016, 0.032], [0.968, 0.984]]) {
    let last = null;
    for (let k = 0; k < 24; k++) {
      const [r, g, b] = mean(px, x0, 0.08 + k * 0.035, x1, 0.08 + (k + 1) * 0.035);
      const s = Math.max(1, (r + g + b) / 3);
      const now = [(r - g) / s, (b - g) / s, Math.log(s)];
      if (last) {
        tint += Math.hypot(now[0] - last[0], now[1] - last[1]);
        shine += Math.abs(now[2] - last[2]);
        count++;
      }
      last = now;
    }
  }
  return { tint: (tint / count) * 100, shine: (shine / count) * 100 };
}

function turned(px) {
  const out = new Uint8ClampedArray(px.length);
  const last = px.length / 4 - 1;
  for (let i = 0; i <= last; i++) for (let c = 0; c < 4; c++) out[i * 4 + c] = px[(last - i) * 4 + c];
  return out;
}

/** Ressemblance grossière, pour savoir si la carte est à l'envers. */
function likeness(a, b) {
  let sum = 0;
  const grid = (px) => {
    const v = [];
    for (let y = 0; y < 10; y++) for (let x = 0; x < 8; x++) v.push(light(mean(px, x / 8, y / 10, (x + 1) / 8, (y + 1) / 10)));
    const m = v.reduce((s, n) => s + n, 0) / v.length;
    const d = Math.sqrt(v.reduce((s, n) => s + (n - m) ** 2, 0)) || 1;
    return v.map((n) => (n - m) / d);
  };
  const other = grid(b);
  grid(a).forEach((v, i) => (sum += v * other[i]));
  return sum;
}

export function foilSigns(photo, normal) {
  const upside = turned(photo);
  const px = likeness(upside, normal) > likeness(photo, normal) ? upside : photo;
  return { body: bodySpread(px), bodyNormal: bodySpread(normal), breaks: bodyBreaks(px, normal), ...edgeChanges(px), tintNormal: edgeChanges(normal).tint };
}

/** photo et normal : pixels RGBA de la carte redressée et de son image, en FOIL_W x FOIL_H. */
export function looksReverse(photo, normal, cardId) {
  const { body, bodyNormal, breaks, tint, shine, tintNormal } = foilSigns(photo, normal);
  if (body >= 0.3 && body >= 2.2 * bodyNormal && breaks >= 5.5) return true;
  return SILVER.test(cardId) && tintNormal < 3 && tint >= 5.5 && shine >= 4.5;
}
