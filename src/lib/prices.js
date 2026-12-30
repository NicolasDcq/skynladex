/*
 * Cotes Cardmarket, lues dans les fiches TCGdex. Cardmarket vend souvent la normale et la reverse
 * sous la même fiche : les champs « -holo » sont alors le prix de la reverse, les autres celui de
 * la version de base. On prend la tendance, sinon la moyenne sur 30 puis 7 jours.
 */
import { fetchDetails } from "./cards.js";
import { versionsOf } from "./versions.js";

const pick = (cm, suffix = "") =>
  ["trend", "avg30", "avg7"].map((k) => cm?.[k + suffix]).find((v) => v > 0) ?? null;

/** Cote de chaque version : { "": 0.14, r: 0.39 }. Une version sans cote sûre est absente. */
export function pricesOf(details) {
  if (!details) return {};
  const main = details.pricing?.cardmarket;
  const { list } = versionsOf(details);
  const base = list[0].variants.map((v) => v.pricing?.cardmarket).find(Boolean) ?? main;
  const prices = { "": pick(base) };
  for (const { id, foil, variants } of list.slice(1)) {
    const sold = variants.map((v) => v.pricing?.cardmarket).filter(Boolean);
    if (id === "r" || foil) {
      // Jamais le prix de la version de base si la fiche est partagée.
      const cm = sold[0] ?? (id === "r" ? main : null);
      prices[id] = pick(cm, "-holo") ?? (cm?.idProduct !== base?.idProduct ? pick(cm) : null);
    } else if (id === "h" || id === "e") {
      prices[id] = pick(sold[0]);
    } else {
      // Plusieurs tirages sous le même nom : on ne sait pas lequel, donc pas de cote.
      const own = new Map(sold.filter((cm) => cm.idProduct !== base?.idProduct).map((cm) => [cm.idProduct, cm]));
      const [cm] = own.size === 1 ? own.values() : [];
      prices[id] = /^reverse/i.test(variants[0].type) ? (pick(cm, "-holo") ?? pick(cm)) : pick(cm);
    }
  }
  return Object.fromEntries(Object.entries(prices).filter(([, price]) => price !== null));
}

/* ---------- Cotes de toute la collection, gardées un jour sur l'appareil ---------- */

const KEY = "cotes-cardmarket-2";
const DAY = 24 * 3600 * 1000;
const PARALLEL = 8;

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}

let state = { cards: read(), pending: 0, failed: false }; // cards : { id: { t, p } }
let running = 0;
let timer;
const queue = new Set();
const listeners = new Set();

/** Prévient l'écran au plus quatre fois par seconde, même pour des centaines de cartes. */
function publish() {
  timer ??= setTimeout(() => {
    timer = undefined;
    state = { ...state, cards: { ...state.cards }, pending: queue.size + running };
    try {
      localStorage.setItem(KEY, JSON.stringify(state.cards));
    } catch {
      // Stockage plein : les cotes seront redemandées la prochaine fois.
    }
    listeners.forEach((f) => f());
  }, 250);
}

async function work() {
  running++;
  for (const id of queue) {
    queue.delete(id);
    try {
      const p = pricesOf(await fetchDetails(id)); // avant d'écrire : `state` change pendant l'attente
      state.cards[id] = { t: Date.now(), p };
    } catch {
      state.failed = true; // l'ancienne cote, s'il y en a une, reste affichée
    }
    publish();
  }
  running--;
  publish();
}

export function loadPrices(ids) {
  for (const id of ids) if (!(Date.now() - state.cards[id]?.t < DAY)) queue.add(id);
  if (!queue.size) return;
  state = { ...state, failed: false, pending: queue.size + running };
  listeners.forEach((f) => f());
  while (running < Math.min(PARALLEL, queue.size + running)) work();
}

export const subscribePrices = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const getPrices = () => state;
