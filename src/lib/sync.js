import { useSyncExternalStore } from "react";
import { forgetCollection, readStored, whenEdited, writeStored } from "./collection.js";
import { cleanCollection, mergeCollections } from "./collectionData.js";

/*
 * Garde la même collection sur tous les appareils, par le serveur du PC (serveur/serveur.mjs) ou,
 * en ligne, par les fonctions de api/ (serveur/en-ligne.mjs).
 * Chaque appareil garde sa copie et continue sans réseau ; ses changements partent au retour.
 *
 * État affiché : "none" (pas de serveur : collection locale), "wait", "ok", "offline",
 * "unpaired" (téléphone pas encore autorisé), "login" (version en ligne : mot de passe demandé), "error" (stockage plein ou réponse illisible).
 */
let status = "wait";
const listeners = new Set();
const setStatus = (next) => {
  if (next === status) return;
  status = next;
  listeners.forEach((l) => l());
};
export const useSyncStatus = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => status);

let hosted = false; // servie en ligne, et non par le PC
export const isHosted = () => hosted;

const URL_API = "api/collection";
const isJson = (r) => r.headers.get("content-type")?.includes("application/json");
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const sorted = (v) =>
  v && typeof v === "object"
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])]))
    : v;

async function exchange() {
  for (let attempt = 0; attempt < 6; attempt++) {
    const r = await fetch(URL_API, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (r.status === 401) {
      hosted = isJson(r) && Boolean((await r.json()).hosted);
      return hosted ? "login" : "unpaired";
    }
    if (!isJson(r) || r.status === 404) return "none";
    if (!r.ok) return "offline";
    const remote = await r.json();
    hosted = Boolean(remote.hosted);
    const theirs = cleanCollection(remote.collection);
    if (!theirs) return "error";

    // Rien d'asynchrone entre cette lecture et l'écriture : aucune modification ne se perd.
    const { state, sync } = readStored();
    const known = sync?.server === remote.server ? sync : null;
    // Un envoi dont la réponse s'est perdue a pu arriver : ne pas le compter deux fois.
    const arrived = known?.pending && remote.received.includes(known.pending.id);
    const base = arrived ? cleanCollection(known.pending.collection) : (known?.base ?? null);
    const merged = mergeCollections(base, state, theirs);
    const settled = { server: remote.server, base: theirs };
    if (same(merged, theirs)) {
      writeStored(merged, settled);
      return "ok";
    }

    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
    writeStored(merged, { ...settled, pending: { id, collection: merged } });
    const put = await fetch(URL_API, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, rev: remote.rev, collection: merged }),
      signal: AbortSignal.timeout(15000),
    });
    if (put.status === 409) continue; // un autre appareil est passé avant : on recommence
    if (put.status === 401) return hosted ? "login" : "unpaired";
    if (!put.ok) return "error";
    writeStored(readStored().state, { server: remote.server, base: merged });
    if (same(readStored().state, merged)) return "ok";
  }
  return "offline"; // trop de modifications en même temps : on réessaiera
}

let running = false;
let again = false;
let retry;

export async function syncNow() {
  if (running) {
    again = true;
    return;
  }
  running = true;
  clearTimeout(retry);
  let result;
  do {
    again = false;
    try {
      result = navigator.locks
        ? await navigator.locks.request("collection-sync", exchange) // un onglet à la fois
        : await exchange();
    } catch (error) {
      result = error?.name === "QuotaExceededError" ? "error" : "offline";
    }
  } while (again && result === "ok");
  running = false;
  setStatus(result);
  if (result === "ok") hosted ? askLater() : listen();
  if (result === "offline") retry = setTimeout(syncNow, 8000);
}

/** En ligne, personne ne prévient : on redemande chaque minute, si la page est à l'écran. */
function askLater() {
  retry = setTimeout(() => (document.hidden ? askLater() : syncNow()), 60000);
}

/** Version en ligne. Renvoie "ok", la cause donnée par le serveur, le code de sa réponse, ou "reseau". */
export async function signIn(password) {
  try {
    const r = await fetch("api/connexion", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
      signal: AbortSignal.timeout(15000),
    });
    if (r.ok) {
      await syncNow();
      return "ok";
    }
    return (isJson(r) && (await r.json()).cause) || String(r.status);
  } catch {
    return "reseau";
  }
}

/** Oublie aussi la copie gardée ici : l'appareil peut être celui de quelqu'un d'autre. */
export async function signOut() {
  await syncNow();
  if (status !== "ok") return false;
  const r = await fetch("api/connexion", { method: "DELETE" }).catch(() => null);
  if (!r?.ok) return false;
  forgetCollection();
  window.location.reload();
  return true;
}

/** Le serveur prévient quand un autre appareil a changé quelque chose. */
let events;
function listen() {
  if (events && events.readyState !== EventSource.CLOSED) return;
  events = new EventSource("api/changements");
  events.onmessage = syncNow; // aussi à chaque reconnexion
  events.onerror = () => {
    if (status === "ok") setStatus("offline");
    clearTimeout(retry);
    retry = setTimeout(syncNow, 3000);
  };
}

export function startSync() {
  whenEdited(() => status !== "none" && syncNow());
  window.addEventListener("online", syncNow);
  document.addEventListener("visibilitychange", () => document.hidden || status === "none" || syncNow());
  syncNow();
}
