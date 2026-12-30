/* Compare une carte photographiée aux empreintes de toutes les cartes. */
import { cardsOfCatalog } from "../lib/cards.js";
import { DIMS, rawDescriptor, THUMB_H, THUMB_W, whiten } from "./descriptor.js";
import { findQuads, quadArea } from "./detect.js";

/** Au-dessous, on ne propose rien : une carte Dresseur, absente des empreintes, monte à 0,55. */
export const MIN_SCORE = 0.58;
const MIN_FIRST = 0.3; // au tri rapide, avant affinage

// Carte redressée avec une marge, pour rattraper un cadrage un peu trop serré ou trop large.
const CARD_W = 128;
const CARD_H = 176;
const MARGIN = 0.08;

// Recadrages essayés : [échelle, décalage x, décalage y], en part de la carte.
const CROPS = [];
for (const s of [0.95, 0.985, 1.02, 1.06]) CROPS.push([s, 0, 0]);
for (const [x, y] of [[0.02, 0], [-0.02, 0], [0, 0.02], [0, -0.02]]) CROPS.push([1, x, y]);

/** catalog : contenu de cartes.json ; vectors : Int8Array d'empreintes.bin */
export function createIndex(catalog, vectors) {
  const { mean, std } = catalog;
  const cards = cardsOfCatalog(catalog);
  return { cards, vectors, mean, std };
}

function warp(cv, src, quad) {
  const w = Math.round(CARD_W * (1 + 2 * MARGIN));
  const h = Math.round(CARD_H * (1 + 2 * MARGIN));
  const mx = CARD_W * MARGIN;
  const my = CARD_H * MARGIN;
  const from = cv.matFromArray(4, 1, cv.CV_32FC2, quad.flatMap((p) => [p.x, p.y]));
  const to = cv.matFromArray(4, 1, cv.CV_32FC2, [
    mx, my, mx + CARD_W, my, mx + CARD_W, my + CARD_H, mx, my + CARD_H,
  ]);
  const m = cv.getPerspectiveTransform(from, to);
  const out = new cv.Mat();
  cv.warpPerspective(src, out, m, new cv.Size(w, h), cv.INTER_LINEAR, cv.BORDER_REPLICATE);
  [from, to, m].forEach((x) => x.delete());
  return out;
}

/** Pixels RGBA de la carte seule, redressée. */
export function straighten(cv, src, quad, w, h) {
  const from = cv.matFromArray(4, 1, cv.CV_32FC2, quad.flatMap((p) => [p.x, p.y]));
  const to = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, w, 0, w, h, 0, h]);
  const m = cv.getPerspectiveTransform(from, to);
  const out = new cv.Mat();
  cv.warpPerspective(src, out, m, new cv.Size(w, h), cv.INTER_AREA);
  const pixels = new Uint8ClampedArray(out.data);
  [from, to, m, out].forEach((x) => x.delete());
  return pixels;
}

function thumbnail(cv, card, [s, dx, dy], flipped) {
  const w = CARD_W * s;
  const h = CARD_H * s;
  const x = Math.max(0, Math.round(card.cols / 2 + dx * CARD_W - w / 2));
  const y = Math.max(0, Math.round(card.rows / 2 + dy * CARD_H - h / 2));
  const roi = card.roi(
    new cv.Rect(x, y, Math.min(Math.round(w), card.cols - x), Math.min(Math.round(h), card.rows - y)),
  );
  const small = new cv.Mat();
  cv.resize(roi, small, new cv.Size(THUMB_W, THUMB_H), 0, 0, cv.INTER_AREA);
  const count = THUMB_W * THUMB_H;
  const pixels = new Uint8Array(count * 3);
  for (let i = 0; i < count; i++) {
    const at = (flipped ? count - 1 - i : i) * 3;
    pixels[at] = small.data[i * 4];
    pixels[at + 1] = small.data[i * 4 + 1];
    pixels[at + 2] = small.data[i * 4 + 2];
  }
  roi.delete();
  small.delete();
  return pixels;
}

function similarity(query, vectors, n) {
  let sum = 0;
  for (let i = 0, at = n * DIMS; i < DIMS; i++) sum += query[i] * vectors[at + i];
  return sum / 400;
}

const SHORTLIST = 150;

/** Tri rapide : un seul recadrage contre toutes les cartes, dans les deux sens. */
function firstLook(cv, card, index) {
  const { cards, vectors, mean, std } = index;
  const looks = [false, true].map((flipped) => {
    const query = whiten(rawDescriptor(thumbnail(cv, card, [1, 0, 0], flipped)), mean, std);
    const scores = new Float32Array(cards.length);
    let top = 0;
    for (let n = 0; n < cards.length; n++) {
      scores[n] = similarity(query, vectors, n);
      if (scores[n] > top) top = scores[n];
    }
    return { flipped, scores, top };
  });
  return { looks, top: Math.max(looks[0].top, looks[1].top) };
}

/** Affinage : tous les recadrages, sur les seules cartes plausibles. */
function refine(cv, card, looks, index, keep) {
  const { cards, vectors, mean, std } = index;
  const best = new Map();
  for (const { flipped, scores, top } of looks) {
    // Seuil qui laisse environ SHORTLIST cartes, sans trier les 15 000.
    const bins = new Uint32Array(101);
    for (const v of scores) if (v > 0) bins[Math.min(100, Math.floor((v / top) * 100))] += 1;
    let bin = 100;
    for (let count = bins[100]; count < SHORTLIST && bin > 0; ) count += bins[--bin];
    const list = [];
    scores.forEach((v, n) => {
      if (v > 0 && v >= (bin / 100) * top) list.push(n);
    });
    for (const crop of CROPS) {
      const query = whiten(rawDescriptor(thumbnail(cv, card, crop, flipped)), mean, std);
      for (const n of list) {
        const score = Math.max(scores[n], similarity(query, vectors, n));
        if (score > (best.get(n) ?? 0)) best.set(n, score);
      }
    }
  }
  return [...best]
    .sort((x, y) => y[1] - x[1])
    .slice(0, keep)
    .map(([n, score]) => ({ card: cards[n], score }));
}

/** Les cartes les plus ressemblantes : [{ card, score }], de 0 à 1. */
export function matchQuad(cv, src, quad, index, keep = 8) {
  const card = warp(cv, src, quad);
  const matches = refine(cv, card, firstLook(cv, card, index).looks, index, keep);
  card.delete();
  return matches;
}

const inside = (p, q) => {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i];
    const b = q[(i + 1) % 4];
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (cross !== 0 && sign !== 0 && Math.sign(cross) !== sign) return false;
    if (cross !== 0) sign = Math.sign(cross);
  }
  return true;
};
const middle = (q) => ({ x: (q[0].x + q[2].x) / 2, y: (q[0].y + q[2].y) / 2 });
const overlaps = (a, b) => inside(middle(a), b) || inside(middle(b), a);

/**
 * Toutes les cartes d'une photo : [{ quad, matches }]. Les cadres douteux ont matches vide.
 * Plusieurs cadres peuvent viser la même carte (bord, illustration…) : le plus ressemblant gagne.
 */
export async function recognizePhoto(cv, src, index, { onProgress = () => {}, extra = [] } = {}) {
  const quads = [...findQuads(cv, src), ...extra];
  const candidates = [];
  for (const [i, quad] of quads.entries()) {
    const card = warp(cv, src, quad);
    const { looks, top } = firstLook(cv, card, index);
    if (top >= MIN_FIRST) candidates.push({ quad, card, looks, top });
    else card.delete();
    onProgress((i + 1) / quads.length);
    if (i % 3 === 2) await new Promise((ok) => setTimeout(ok)); // laisse l'écran respirer
  }
  candidates.sort((a, b) => b.top - a.top);
  const kept = [];
  for (const { quad, card, looks } of candidates) {
    const rival = kept.findIndex((k) => overlaps(k.quad, quad));
    // Déjà bien reconnue avec un autre cadre : inutile d'affiner celui-ci.
    if (rival < 0 || kept[rival].matches[0].score < SURE) {
      const matches = refine(cv, card, looks, index, 8);
      if (rival < 0 && matches[0].score >= MIN_SCORE) kept.push({ quad, matches });
      else if (rival >= 0 && matches[0].score > kept[rival].matches[0].score) kept[rival] = { quad, matches };
    }
    card.delete();
  }
  return readingOrder(kept);
}

/** De gauche à droite, puis de haut en bas, comme les pochettes d'une page. */
function readingOrder(items) {
  const rows = [];
  for (const item of [...items].sort((a, b) => middle(a.quad).y - middle(b.quad).y)) {
    const height = Math.sqrt(quadArea(item.quad));
    const row = rows.find((r) => Math.abs(r.y - middle(item.quad).y) < height * 0.5);
    if (row) row.items.push(item);
    else rows.push({ y: middle(item.quad).y, items: [item] });
  }
  return rows.flatMap((r) => r.items.sort((a, b) => middle(a.quad).x - middle(b.quad).x));
}

const shift = (q, dx, dy) => q.map((p) => ({ x: p.x + dx, y: p.y + dy }));

/** Carte oubliée, même peu ressemblante : essaie des cadres autour du point touché, sur le modèle de la carte voisine. */
export function recognizeAt(cv, src, index, point, quads) {
  const far = (q) => Math.hypot(middle(q).x - point.x, middle(q).y - point.y);
  const nearest = [...quads].sort((a, b) => far(a) - far(b))[0];
  const models = nearest
    ? [shift(nearest, point.x - middle(nearest).x, point.y - middle(nearest).y)]
    : [0.35, 0.55, 0.8].map((part) => cardAt(point, Math.min(src.cols, src.rows) * part));
  let best = null;
  for (const model of models) {
    const step = Math.sqrt(quadArea(model)) * 0.07;
    for (const dx of [-step, 0, step]) {
      for (const dy of [-step, 0, step]) {
        const quad = shift(model, dx, dy);
        const matches = matchQuad(cv, src, quad, index);
        if (!best || matches[0].score > best.matches[0].score) best = { quad, matches };
      }
    }
  }
  return best;
}

/** Cadre droit d'une carte, centré sur un point. */
export function cardAt({ x, y }, width) {
  const w = width / 2;
  const h = (w * 88) / 63;
  return [
    { x: x - w, y: y - h },
    { x: x + w, y: y - h },
    { x: x + w, y: y + h },
    { x: x - w, y: y + h },
  ];
}

/** Deux cartes plus proches que ça se confondent (rééditions à la même illustration). */
export const CLOSE = 0.05;
const SURE = 0.65;

/** Assez ressemblante, et nettement devant la suivante. */
export const isSure = (matches) =>
  matches[0].score >= SURE && (!matches[1] || matches[0].score - matches[1].score >= CLOSE);
