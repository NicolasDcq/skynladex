/*
 * Sert l'application et garde la collection, sur ce PC :
 *   http://localhost:5173        ce PC uniquement
 *   https://<adresse du PC>:8443 les téléphones du même réseau, une fois autorisés par QR code
 *   https://<nom du PC>.ts.net   les téléphones partout, par Tailscale (tailscale serve), idem
 * Les données sont dans donnees/ : collection, copies quotidiennes, certificat, appareils.
 */
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { createSocket } from "node:dgram";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createServer as createSecureServer } from "node:https";
import { extname, join, normalize, sep } from "node:path";
import selfsigned from "selfsigned";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { BINDER_SETTINGS, cleanCollection, EMPTY } from "../src/lib/collectionData.js";

const ROOT = join(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");
const DATA = process.env.CLASSEURS_DONNEES ?? join(ROOT, "donnees");
const PORT = Number(process.env.CLASSEURS_PORT ?? 5173);
const SECURE_PORT = Number(process.env.CLASSEURS_PORT_HTTPS ?? 8443);
const SECURE_HOST = process.env.CLASSEURS_HOTE ?? "0.0.0.0";
const DAY = 864e5;
const MAX_BODY = 20e6;
const file = (name) => join(DATA, name);
const hash = (text) => createHash("sha256").update(text).digest("hex");
const secret = () => randomBytes(24).toString("base64url");

await mkdir(file("copies"), { recursive: true });

/** Lit un fichier JSON ; `fallback` seulement s'il n'existe pas. S'il est abîmé, on s'arrête. */
async function readJson(name, fallback) {
  let content;
  try {
    content = await readFile(file(name), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
  try {
    return JSON.parse(content);
  } catch {
    console.error(`Le fichier ${file(name)} est abîmé. Remplace-le par une copie de ${file("copies")}.`);
    process.exit(1);
  }
}

/** Écrit à côté puis remplace : une coupure ne laisse jamais un fichier à moitié écrit. */
async function writeJson(name, value) {
  await writeFile(file(`${name}.tmp`), JSON.stringify(value));
  await rename(file(`${name}.tmp`), file(name));
}

/* ---------- Collection ---------- */

let store = await readJson("collection.json", { server: secret(), rev: 0, received: [], collection: EMPTY });
if (!cleanCollection(store.collection)) {
  console.error(`Le fichier ${file("collection.json")} ne contient pas de collection valide.`);
  process.exit(1);
}
const watchers = new Set();

/** Copie la version de la veille avant la première modification du jour ; garde 60 copies. */
async function keepCopy() {
  const name = `collection-${new Date().toLocaleDateString("sv")}.json`;
  const copies = await readdir(file("copies"));
  if (store.rev === 0 || copies.includes(name)) return;
  await copyFile(file("collection.json"), join(file("copies"), name));
  const old = copies.filter((c) => /^collection-[\d-]{10}\.json$/.test(c)).sort().slice(0, -59);
  for (const c of old) await unlink(join(file("copies"), c));
}

let queue = Promise.resolve();
function update({ id, rev, collection }) {
  const work = queue.then(async () => {
    if (rev !== store.rev) return false;
    await keepCopy();
    const next = { ...store, rev: rev + 1, received: [...store.received, id].slice(-300), collection };
    await writeJson("collection.json", next);
    store = next;
    for (const res of watchers) res.write(`data: ${store.rev}\n\n`);
    return true;
  });
  queue = work.catch(() => {});
  return work;
}

/* ---------- Accès ---------- */

const devices = await readJson("appareils.json", []);
let pairing = null; // { code, until }

const LOCAL_NAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);
const LOCAL_ADDRESSES = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

function hostOf(value) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** Page ouverte sur ce PC même (et non un autre site qui se ferait passer pour lui). */
const isThisPc = (req) =>
  !req.socket.encrypted &&
  LOCAL_ADDRESSES.has(req.socket.remoteAddress) &&
  !req.headers["x-forwarded-for"] &&
  LOCAL_NAMES.has(hostOf(`http://${req.headers.host}`)?.hostname);

/** Demande transmise par Tailscale, qui a déjà chiffré la connexion (et ajoute ces en-têtes). */
const isTailscale = (req) =>
  !req.socket.encrypted &&
  LOCAL_ADDRESSES.has(req.socket.remoteAddress) &&
  Boolean(req.headers["x-forwarded-for"]) &&
  req.headers["x-forwarded-proto"] === "https" &&
  Boolean(hostOf(`https://${req.headers.host}`)?.hostname.endsWith(".ts.net"));

function isPaired(req) {
  const token = /(?:^|;\s*)classeurs=([\w-]+)/.exec(req.headers.cookie ?? "")?.[1];
  return Boolean(token) && devices.some((d) => d.token === hash(token));
}

/** Refuse les modifications demandées par un autre site. */
function isOwnPage(req) {
  const origin = hostOf(req.headers.origin);
  if (!origin) return false;
  if (origin.host === req.headers.host) return true;
  return isThisPc(req) && origin.host === "localhost:5174"; // npm run dev
}

/** Adresse de ce PC sur le réseau (aucun paquet n'est envoyé). */
const lanAddress = () =>
  new Promise((ok) => {
    const socket = createSocket("udp4");
    const done = (address) => {
      socket.close();
      ok(address);
    };
    socket.once("error", () => done("127.0.0.1"));
    socket.connect(53, "192.0.2.1", () => done(socket.address().address));
  });

/* ---------- Tailscale ---------- */

const run = promisify(execFile);
const [TAILSCALE, ...TAILSCALE_ARGS] = process.env.CLASSEURS_TAILSCALE
  ? JSON.parse(process.env.CLASSEURS_TAILSCALE) // pour les essais
  : [process.platform === "win32" ? "C:\\Program Files\\Tailscale\\tailscale.exe" : "tailscale"];

async function askTailscale(...args) {
  const { stdout } = await run(TAILSCALE, [...TAILSCALE_ARGS, ...args, "--json"], {
    timeout: 8000, windowsHide: true, maxBuffer: 20e6,
  });
  return JSON.parse(stdout || "{}");
}

/** { state: "absent" | "stopped" | "unset" | "ready", host } */
async function tailscale() {
  try {
    if ((await askTailscale("status")).BackendState !== "Running") return { state: "stopped" };
    const { Web } = await askTailscale("serve", "status");
    const site = Object.entries(Web ?? {}).find(([, { Handlers }]) =>
      [`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`].includes(Handlers?.["/"]?.Proxy?.replace(/\/$/, "")),
    );
    return site ? { state: "ready", host: site[0].replace(/:443$/, "") } : { state: "unset" };
  } catch (error) {
    return { state: error.code === "ENOENT" ? "absent" : "stopped" };
  }
}

/* ---------- Réponses ---------- */

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > MAX_BODY) return null;
    parts.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    return null;
  }
}

async function api(req, res, path) {
  if (!isThisPc(req) && !isPaired(req)) return sendJson(res, 401, { error: "Appareil non autorisé" });
  if (req.method !== "GET" && !isOwnPage(req)) return sendJson(res, 403, { error: "Origine refusée" });

  if (path === "/api/collection" && req.method === "GET") return sendJson(res, 200, store);

  if (path === "/api/collection" && req.method === "PUT") {
    const body = await readBody(req);
    const collection = body && cleanCollection(body.collection);
    if (!collection || !/^[0-9a-f]{24}$/.test(body.id) || !Number.isInteger(body.rev))
      return sendJson(res, 400, { error: "Collection invalide" });
    // Page restée ouverte sur une version qui ne connaît pas ces réglages : ne pas les effacer.
    for (const part of ["boxes", ...BINDER_SETTINGS]) if (!body.collection[part]) collection[part] = store.collection[part] ?? {};
    const saved = await update({ id: body.id, rev: body.rev, collection });
    return sendJson(res, saved ? 200 : 409, { rev: store.rev });
  }

  if (path === "/api/changements" && req.method === "GET") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
    res.write(`retry: 3000\ndata: ${store.rev}\n\n`);
    watchers.add(res);
    const beat = setInterval(() => res.write(": ok\n\n"), 25000);
    res.on("close", () => {
      clearInterval(beat);
      watchers.delete(res);
    });
    return;
  }

  if (path === "/api/appairage" && req.method === "POST" && isThisPc(req)) {
    const { state, host } = await tailscale();
    if (state !== "ready") await secure(); // l'adresse du PC a pu changer depuis le démarrage
    pairing = { code: secret(), until: Date.now() + 10 * 60000 };
    const site = host ?? `${await lanAddress()}:${SECURE_PORT}`;
    return sendJson(res, 200, { url: `https://${site}/connexion?code=${pairing.code}`, tailscale: state });
  }
  sendJson(res, 404, { error: "Inconnu" });
}

async function connect(req, res, code) {
  const page = (status, text) => {
    res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(`<!doctype html><html lang="fr"><meta name="viewport" content="width=device-width"><title>SkynlaDex</title><body style="font:18px/1.5 system-ui;padding:32px"><p>${text}</p>`);
  };
  if (!req.socket.encrypted && !isTailscale(req)) return page(400, "Ouvre l'adresse en https.");
  if (!pairing || Date.now() > pairing.until || hash(code) !== hash(pairing.code))
    return page(403, "Ce code a expiré. Sur le PC, crée un nouveau code dans Collection, puis scanne-le.");
  const token = secret();
  devices.push({ token: hash(token), date: new Date().toISOString() });
  await writeJson("appareils.json", devices);
  res.writeHead(303, {
    location: "/",
    "cache-control": "no-store",
    "set-cookie": `classeurs=${token}; Path=/; Max-Age=34560000; HttpOnly; Secure; SameSite=Strict`,
  });
  res.end();
}

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".bin": "application/octet-stream", ".woff2": "font/woff2",
  ".svg": "image/svg+xml", ".png": "image/png",
};

/** Fichiers compressés, gardés en mémoire : OpenCV passe de 7,7 à 2,5 Mo, utile en 4G. */
const zipped = new Map();
const COMPRESSIBLE = new Set([".html", ".js", ".css", ".json", ".svg"]);
function zip(target, version) {
  const known = zipped.get(target);
  if (known?.version === version) return known.content;
  const content = readFile(target).then(promisify(gzip));
  content.catch(() => zipped.delete(target));
  zipped.set(target, { version, content });
  return content;
}

async function serveFile(req, res, path) {
  const target = normalize(join(DIST, path === "/" ? "index.html" : path));
  const info = target.startsWith(DIST + sep) ? await stat(target).catch(() => null) : null;
  if (!info?.isFile()) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    return res.end("Introuvable");
  }
  const small = COMPRESSIBLE.has(extname(target)) && /\bgzip\b/.test(req.headers["accept-encoding"] ?? "");
  const version = `${info.size}-${Math.round(info.mtimeMs)}`;
  const etag = `"${version}${small ? "-gz" : ""}"`;
  const headers = {
    "content-type": TYPES[extname(target)] ?? "application/octet-stream",
    "cache-control": path.startsWith("/assets/") ? "max-age=31536000, immutable" : "no-cache",
    "x-content-type-options": "nosniff",
    vary: "accept-encoding",
    etag,
  };
  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, headers);
    return res.end();
  }
  if (small) {
    const content = await zip(target, version);
    res.writeHead(200, { ...headers, "content-encoding": "gzip", "content-length": content.length });
    return res.end(req.method === "HEAD" ? undefined : content);
  }
  res.writeHead(200, { ...headers, "content-length": info.size });
  if (req.method === "HEAD") return res.end();
  createReadStream(target).on("error", () => res.destroy()).pipe(res);
}

async function handle(req, res) {
  try {
    // Jamais ouvert à tout Internet, même si « tailscale funnel » est lancé par erreur.
    if (req.headers["tailscale-funnel-request"]) return sendJson(res, 403, { error: "Accès public refusé" });
    const url = new URL(req.url, "http://x");
    const path = decodeURIComponent(url.pathname);
    if (path.startsWith("/api/")) await api(req, res, path);
    else if (req.method !== "GET" && req.method !== "HEAD") sendJson(res, 405, { error: "Refusé" });
    else if (path === "/connexion") await connect(req, res, url.searchParams.get("code") ?? "");
    else await serveFile(req, res, path);
  } catch (error) {
    if (!(error instanceof URIError)) console.error(error);
    if (res.headersSent) res.destroy();
    else sendJson(res, error instanceof URIError ? 400 : 500, { error: "Erreur" });
  }
}

/* ---------- Démarrage ---------- */

/** Certificat fait maison, refait quand l'adresse du PC change ou qu'il expire bientôt. */
async function certificate() {
  const address = await lanAddress();
  let saved = await readJson("certificat.json", null);
  if (saved?.address !== address || saved.until < Date.now() + 30 * DAY) {
    const until = Date.now() + 390 * DAY;
    const pems = await selfsigned.generate([{ name: "commonName", value: "Mes classeurs" }], {
      algorithm: "sha256",
      notBeforeDate: new Date(Date.now() - DAY),
      notAfterDate: new Date(until),
      extensions: [
        { name: "basicConstraints", cA: false },
        { name: "keyUsage", digitalSignature: true, keyEncipherment: true },
        { name: "extKeyUsage", serverAuth: true },
        { name: "subjectAltName", altNames: [{ type: 7, ip: address }, { type: 7, ip: "127.0.0.1" }, { type: 2, value: "localhost" }] },
      ],
    });
    saved = { address, until, key: pems.private, cert: pems.cert };
    await writeJson("certificat.json", saved);
  }
  return saved;
}

let secureServer;
async function secure() {
  const { key, cert, address } = await certificate();
  if (secureServer) secureServer.setSecureContext({ key, cert });
  else secureServer = createSecureServer({ key, cert }, handle);
  return address;
}

const listen = (server, port, host) =>
  new Promise((ok, fail) => server.once("error", fail).listen(port, host, ok));

if (!(await stat(join(DIST, "index.html")).catch(() => null))) {
  console.error("L'application n'est pas compilée. Lance d'abord : npm run build");
  process.exit(1);
}
try {
  await listen(createServer(handle), PORT, "127.0.0.1");
} catch (error) {
  console.error(error.code === "EADDRINUSE" ? `Le port ${PORT} est occupé : l'application tourne déjà ?` : error);
  process.exit(1);
}
await listen(createServer(handle), PORT, "::1").catch(() => {}); // PC sans IPv6
console.log(`Sur ce PC : http://localhost:${PORT}`);
try {
  const address = await secure();
  await listen(secureServer, SECURE_PORT, SECURE_HOST);
  console.log(`Téléphones : https://${address}:${SECURE_PORT} (à relier depuis Collection)`);
} catch (error) {
  console.error("Accès des téléphones indisponible :", error.message);
}
