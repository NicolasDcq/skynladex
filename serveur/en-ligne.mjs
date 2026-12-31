/*
 * La même collection, quand l'application est hébergée en ligne (Vercel) : elle est gardée dans une
 * base Redis (Upstash) et protégée par un mot de passe. Utilisé par les fonctions du dossier api/.
 * Réglages, dans Vercel : MOT_DE_PASSE ; KV_REST_API_URL et KV_REST_API_TOKEN viennent avec la base.
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { BINDER_SETTINGS, cleanCollection, EMPTY } from "../src/lib/collectionData.js";

const KEY = "skynladex";
const YEAR = 365 * 24 * 3600;
const PASSWORD_MIN = 10;
const TRIES = 10; // par adresse et par quart d'heure
const COPIES = 60;

export const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });

/** Réglage à corriger dans Vercel : `cause` est montrée à l'écran de connexion, sans rien révéler. */
const setupError = (cause, message) => Object.assign(new Error(message), { cause });

/* ---------- Base ---------- */

async function redis(...command) {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw setupError("base-absente", "Aucune base reliée : KV_REST_API_URL et KV_REST_API_TOKEN manquent.");
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(command.map(String)),
      signal: AbortSignal.timeout(8000),
    });
    const { result, error } = await r.json();
    if (!r.ok || error) throw new Error(error ?? r.status);
    return result;
  } catch (error) {
    throw setupError("base-en-panne", `Base : ${error.message}`);
  }
}

// Compressé : une grande collection dépasserait la taille maximale d'une demande.
const pack = (store) => gzipSync(JSON.stringify(store)).toString("base64");
const unpack = (text) => JSON.parse(gunzipSync(Buffer.from(text, "base64")).toString("utf8"));

/** Remplace la collection si personne ne l'a modifiée entre-temps, et garde celle de la veille. */
const SAVE = `
if redis.call('HGET', KEYS[1], 'rev') ~= ARGV[1] then return 0 end
redis.call('HSETNX', KEYS[2], ARGV[4], redis.call('HGET', KEYS[1], 'doc'))
redis.call('HSET', KEYS[1], 'rev', ARGV[2], 'doc', ARGV[3])
return 1`;

const FIRST = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end
redis.call('HSET', KEYS[1], 'rev', '0', 'doc', ARGV[1])
return 1`;

async function readStore() {
  const doc = await redis("HGET", KEY, "doc");
  if (doc) return unpack(doc);
  // `server` identifie cette base : une base neuve n'est pas prise pour une collection vidée.
  await redis("EVAL", FIRST, 1, KEY, pack({ server: randomBytes(24).toString("base64url"), rev: 0, received: [], collection: EMPTY }));
  return unpack(await redis("HGET", KEY, "doc"));
}

async function dropOldCopies() {
  const days = (await redis("HKEYS", `${KEY}:copies`)).sort();
  if (days.length > COPIES) await redis("HDEL", `${KEY}:copies`, ...days.slice(0, -COPIES));
}

/* ---------- Accès ---------- */

let cached; // la clé est volontairement lente à calculer : une fois par démarrage suffit
function sessionKey() {
  const password = process.env.MOT_DE_PASSE ?? "";
  if (!password) throw setupError("mot-de-passe-absent", "MOT_DE_PASSE manque.");
  if (password.length < PASSWORD_MIN) throw setupError("mot-de-passe-court", `MOT_DE_PASSE fait moins de ${PASSWORD_MIN} caractères.`);
  if (cached?.password !== password) cached = { password, key: scryptSync(password, KEY, 32) };
  return cached.key;
}
const sign = (text) => createHmac("sha256", sessionKey()).update(text).digest();
const sameBytes = (a, b) => a.length === b.length && timingSafeEqual(a, b);

/** Le témoin de connexion est signé avec le mot de passe : en changer déconnecte tous les appareils. */
function isConnected(request) {
  const [, until, signature] = /(?:^|;\s*)skynladex=(\d+)\.([\w-]+)/.exec(request.headers.get("cookie") ?? "") ?? [];
  return Boolean(until) && Number(until) > Date.now() / 1000 && sameBytes(Buffer.from(signature, "base64url"), sign(`session ${until}`));
}

const cookie = (value, age) => ({ "set-cookie": `skynladex=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict` });

/** Refuse les demandes envoyées par un autre site. */
function isOwnPage(request) {
  try {
    return new URL(request.headers.get("origin")).host === request.headers.get("host");
  } catch {
    return false;
  }
}

/** Une erreur est notée dans le journal de Vercel ; le visiteur n'en voit que la cause. */
export const safely = (handler) => async (request) => {
  try {
    if (request.method !== "GET" && !isOwnPage(request)) return json(403, { error: "Origine refusée" });
    return await handler(request);
  } catch (error) {
    console.error(error);
    return json(500, { error: "Erreur", cause: typeof error.cause === "string" ? error.cause : undefined });
  }
};

export async function connect(request) {
  sessionKey(); // un réglage oublié se voit dès le premier essai
  const from = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for") ?? "inconnue";
  const tries = `${KEY}:essais:${from}`;
  const count = await redis("INCR", tries);
  if (count === 1) await redis("EXPIRE", tries, 900);
  if (count > TRIES) return json(429, { error: "Trop d'essais" });

  const { password } = await request.json().catch(() => ({}));
  const wanted = sign(process.env.MOT_DE_PASSE);
  if (typeof password !== "string" || !sameBytes(sign(password), wanted)) return json(401, { error: "Mot de passe incorrect" });
  await redis("DEL", tries);
  const until = Math.floor(Date.now() / 1000) + YEAR;
  return json(200, { ok: true }, cookie(`${until}.${sign(`session ${until}`).toString("base64url")}`, YEAR));
}

export const disconnect = () => json(200, { ok: true }, cookie("", 0));

/* ---------- Collection ---------- */

/** hosted : dit à l'application qu'il faut un mot de passe, et redemander les changements. */
const refused = () => json(401, { error: "Non connecté", hosted: true });

export async function getCollection(request) {
  if (!isConnected(request)) return refused();
  return json(200, { ...(await readStore()), hosted: true });
}

export async function putCollection(request) {
  if (!isConnected(request)) return refused();
  const body = await request.json().catch(() => null);
  const collection = body && cleanCollection(body.collection);
  if (!collection || !/^[0-9a-f]{24}$/.test(body.id) || !Number.isInteger(body.rev))
    return json(400, { error: "Collection invalide" });
  const store = await readStore();
  if (body.rev !== store.rev) return json(409, { rev: store.rev });
  // Page restée ouverte sur une version qui ne connaît pas ces réglages : ne pas les effacer.
  for (const part of ["boxes", ...BINDER_SETTINGS]) if (!body.collection[part]) collection[part] = store.collection[part] ?? {};
  const rev = store.rev + 1;
  const next = { ...store, rev, received: [...store.received, body.id].slice(-300), collection };
  const day = new Date().toLocaleDateString("sv", { timeZone: "Europe/Paris" });
  const saved = await redis("EVAL", SAVE, 2, KEY, `${KEY}:copies`, store.rev, rev, pack(next), day);
  if (!saved) return json(409, { rev: null });
  await dropOldCopies().catch(console.error); // la collection, elle, est déjà enregistrée
  return json(200, { rev });
}
