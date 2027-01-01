// Ancien format de script : il ne supporte pas l'empaquetage, on le charge donc tel quel.
import opencvUrl from "@techstark/opencv-js/dist/opencv.js?url";
import { cardImage, fetchDetails } from "../lib/cards.js";
import { versionsOf } from "../lib/versions.js";
import { FOIL_H, FOIL_W, looksReverse } from "./foil.js";
import { cardAt, createIndex, recognizeAt, recognizePhoto, straighten } from "./recognize.js";

let engine;

async function read(name, type) {
  const r = await fetch(`${import.meta.env.BASE_URL}reconnaissance/${name}`);
  if (!r.ok) throw new Error(`${name} : ${r.status}`);
  return r[type]();
}

async function loadOpenCv() {
  if (!window.cv) {
    await new Promise((ok, fail) => {
      const script = document.createElement("script");
      script.src = opencvUrl;
      script.onload = ok;
      script.onerror = () => {
        script.remove();
        fail(new Error("OpenCV introuvable"));
      };
      document.head.append(script);
    });
  }
  const { cv } = window;
  if (!cv.Mat) await new Promise((ok) => (cv.onRuntimeInitialized = ok));
  return { cv }; // dans un objet : cv a une méthode then, qui piégerait await
}

/** Pixels de l'image normale d'une carte. */
async function normalPixels(card) {
  const r = await fetch(cardImage(card, "low"), { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`image : ${r.status}`);
  const bitmap = await createImageBitmap(await r.blob());
  const canvas = document.createElement("canvas");
  canvas.width = FOIL_W;
  canvas.height = FOIL_H;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0, FOIL_W, FOIL_H);
  bitmap.close();
  return context.getImageData(0, 0, FOIL_W, FOIL_H).data;
}

/** "r" : reverse classique. "motif" : seulement des reverses à motif, à choisir à la main. */
async function reverseKind(card) {
  const { list, guessed, patterned } = versionsOf(await fetchDetails(card.id));
  if (list.some((v) => v.id === "r") || guessed.has("r")) return "r";
  return patterned ? "motif" : "";
}

const FLAT = 14; // écart type de la luminosité, sur 255 ; une carte dépasse 30

/** Une table ou un mur : presque uni, il ressemblerait quand même un peu à une carte sombre. */
function isFlat(canvas, quad) {
  const [xs, ys] = [quad.map((p) => p.x), quad.map((p) => p.y)];
  const [x, y] = [Math.max(0, Math.min(...xs)), Math.max(0, Math.min(...ys))];
  const small = document.createElement("canvas");
  small.width = 24;
  small.height = 33;
  const context = small.getContext("2d", { willReadFrequently: true });
  context.drawImage(canvas, x, y, Math.max(...xs) - x, Math.max(...ys) - y, 0, 0, 24, 33);
  const { data } = context.getImageData(0, 0, 24, 33);
  const light = Array.from({ length: 24 * 33 }, (_, i) => (data[i * 4] * 299 + data[i * 4 + 1] * 587 + data[i * 4 + 2] * 114) / 1000);
  const mean = light.reduce((a, b) => a + b) / light.length;
  return Math.sqrt(light.reduce((a, b) => a + (b - mean) ** 2, 0) / light.length) < FLAT;
}

async function start() {
  const [{ cv }, catalog, bytes] = await Promise.all([
    loadOpenCv(),
    read("cartes.json", "json"),
    read("empreintes.bin", "arrayBuffer"),
  ]);
  const index = createIndex(catalog, new Int8Array(bytes));

  // Prête une image à OpenCV puis libère sa mémoire, qui n'est pas gérée par le navigateur.
  const withImage = async (canvas, work) => {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const src = cv.matFromImageData(context.getImageData(0, 0, canvas.width, canvas.height));
    try {
      return await work(src);
    } finally {
      src.delete();
    }
  };
  return {
    cards: index.cards,
    date: catalog.date,
    photo: (canvas, onProgress) =>
      withImage(canvas, (src) => recognizePhoto(cv, src, index, { onProgress })),
    /** Cette carte semble-t-elle être une reverse ? "r", "motif" ou "". Sans réseau : "". */
    reverse: async (canvas, quad, card) => {
      try {
        // Lue tout de suite : le canvas de la caméra peut resservir ensuite.
        const photo = await withImage(canvas, (src) => straighten(cv, src, quad, FOIL_W, FOIL_H));
        const [normal, kind] = await Promise.all([normalPixels(card), reverseKind(card)]);
        return kind && looksReverse(photo, normal, card.id) ? kind : "";
      } catch {
        return "";
      }
    },
    at: (canvas, point, quads) =>
      withImage(canvas, (src) => recognizeAt(cv, src, index, point, quads)),
    /** Image de caméra : cherche une carte, et essaie aussi le cadre de visée. */
    frame: (canvas, guideWidth) =>
      withImage(canvas, async (src) => {
        const center = { x: canvas.width / 2, y: canvas.height / 2 };
        const found = await recognizePhoto(cv, src, index, { extra: [cardAt(center, guideWidth)] });
        const far = (f) => Math.hypot(f.quad[0].x + f.quad[2].x - 2 * center.x, f.quad[0].y + f.quad[2].y - 2 * center.y);
        return found.filter((f) => !isFlat(canvas, f.quad)).sort((a, b) => far(a) - far(b))[0] ?? null;
      }),
  };
}

/** Charge la reconnaissance une seule fois (environ 13 Mo), à la première utilisation. */
export function loadEngine() {
  engine ??= start().catch((e) => {
    engine = undefined;
    throw e;
  });
  return engine;
}

/** Photo choisie -> canvas, redressée selon l'appareil et limitée à 2000 px. */
export async function fileToCanvas(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d", { willReadFrequently: true }).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}
