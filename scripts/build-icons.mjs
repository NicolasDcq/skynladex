/* Icônes PNG tirées de public/icone.svg : écran d'accueil du téléphone et installation. */
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const at = (name) => new URL(`../public/${name}`, import.meta.url);
const svg = readFileSync(at("icone.svg"), "utf8");
const square = svg.replace(' rx="15"', ""); // le téléphone arrondit lui-même
// Android peut découper en rond : dessin réduit, fond prolongé jusqu'aux bords.
const inner = square.replace(/^<svg[^>]*>|<\/svg>\s*$/g, "").replace(/ clip-path="[^"]*"/, "").replace(/<path d="M0 0h[^>]*>/g, "");
const round = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M0 0h64v64H0z" fill="#17181c"/><path d="M0 0h18v64H0z" fill="#3a3f4c"/><g transform="translate(7.7 7.7) scale(.76)">${inner}</g></svg>`;
const save = async (source, size, name) =>
  writeFileSync(at(name), await sharp(Buffer.from(source), { density: 900 }).resize(size).png().toBuffer());

await save(square, 180, "icone-180.png");
await save(svg, 192, "icone-192.png");
await save(svg, 512, "icone-512.png");
await save(round, 512, "icone-ronde-512.png");
