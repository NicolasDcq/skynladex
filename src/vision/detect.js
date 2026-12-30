/* Repère les cartes dans une image : des quadrilatères aux proportions d'une carte (63 × 88 mm). */

const RATIO = 63 / 88;
const WORK = 1000; // plus grand côté de l'image analysée

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const quadArea = (q) =>
  Math.abs(q.reduce((s, p, i) => s + p.x * q[(i + 1) % 4].y - q[(i + 1) % 4].x * p.y, 0)) / 2;

/** Coins dans le sens horaire, en partant d'un petit côté : la carte est alors debout ou tête en bas. */
function orient(points) {
  const cx = points.reduce((s, p) => s + p.x, 0) / 4;
  const cy = points.reduce((s, p) => s + p.y, 0) / 4;
  const q = [...points].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  const top = dist(q[0], q[1]) + dist(q[2], q[3]);
  const side = dist(q[1], q[2]) + dist(q[3], q[0]);
  return top <= side ? q : [q[1], q[2], q[3], q[0]];
}

function isCardShaped(q, imageArea) {
  const a = dist(q[0], q[1]);
  const b = dist(q[1], q[2]);
  const c = dist(q[2], q[3]);
  const d = dist(q[3], q[0]);
  const ratio = (a + c) / (b + d);
  const area = quadArea(q);
  return (
    area > imageArea * 0.006 &&
    ratio > RATIO * 0.8 &&
    ratio < RATIO * 1.2 &&
    Math.min(a, c) / Math.max(a, c) > 0.7 &&
    Math.min(b, d) / Math.max(b, d) > 0.7
  );
}

/** Cherche les quadrilatères dans une image binaire. */
function collect(cv, binary, imageArea, found) {
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  cv.findContours(binary, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
  for (let i = 0; i < contours.size(); i++) {
    const contour = contours.get(i);
    const hull = new cv.Mat();
    cv.convexHull(contour, hull);
    const hullArea = cv.contourArea(hull);
    if (hullArea > imageArea * 0.006 && hullArea < imageArea * 0.97) {
      const approx = new cv.Mat();
      const around = cv.arcLength(hull, true);
      let points = null;
      for (const tolerance of [0.02, 0.035, 0.05]) {
        cv.approxPolyDP(hull, approx, tolerance * around, true);
        if (approx.rows === 4) {
          points = Array.from({ length: 4 }, (_, k) => ({
            x: approx.data32S[k * 2],
            y: approx.data32S[k * 2 + 1],
          }));
          break;
        }
      }
      approx.delete();
      if (points && hullArea / quadArea(orient(points)) > 0.85) {
        const q = orient(points);
        if (isCardShaped(q, imageArea)) found.push(q);
      }
    }
    hull.delete();
    contour.delete();
  }
  contours.delete();
  hierarchy.delete();
}

const center = (q) => ({ x: (q[0].x + q[2].x) / 2, y: (q[0].y + q[2].y) / 2 });

/** Presque le même cadre ? */
function same(a, b) {
  const size = Math.sqrt(quadArea(a));
  return (
    dist(center(a), center(b)) < size * 0.03 &&
    Math.abs(quadArea(a) / quadArea(b) - 1) < 0.06
  );
}

/** Renvoie les cadres possibles, en coordonnées de l'image d'origine. Certains se recouvrent. */
export function findQuads(cv, src) {
  const scale = Math.min(1, WORK / Math.max(src.cols, src.rows));
  const small = new cv.Mat();
  cv.resize(src, small, new cv.Size(Math.round(src.cols * scale), Math.round(src.rows * scale)), 0, 0, cv.INTER_AREA);
  const area = small.cols * small.rows;
  const rgb = new cv.Mat();
  cv.cvtColor(small, rgb, cv.COLOR_RGBA2RGB);
  const hsv = new cv.Mat();
  cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV);
  const gray = new cv.Mat();
  cv.cvtColor(small, gray, cv.COLOR_RGBA2GRAY);
  const channels = new cv.MatVector();
  cv.split(hsv, channels);
  const saturation = channels.get(1);
  const value = channels.get(2);
  const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3));
  const binary = new cv.Mat();
  const found = [];

  for (const plane of [gray, saturation, value]) {
    const blurred = new cv.Mat();
    cv.GaussianBlur(plane, blurred, new cv.Size(5, 5), 0);
    // Contours francs, puis plus discrets
    for (const [low, high] of [[60, 160], [25, 75], [10, 30]]) {
      cv.Canny(blurred, binary, low, high);
      cv.dilate(binary, binary, kernel);
      collect(cv, binary, area, found);
    }
    // Carte claire sur fond sombre, ou l'inverse
    cv.threshold(blurred, binary, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    collect(cv, binary, area, found);
    cv.adaptiveThreshold(blurred, binary, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY, 51, 4);
    collect(cv, binary, area, found);
    blurred.delete();
  }
  [small, rgb, hsv, gray, saturation, value, channels, kernel, binary].forEach((m) => m.delete());

  const unique = [];
  for (const q of found) if (!unique.some((u) => same(u, q))) unique.push(q);
  return unique.map((q) => q.map((p) => ({ x: p.x / scale, y: p.y / scale })));
}
