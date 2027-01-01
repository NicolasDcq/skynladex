/*
 * Master set : chaque version d'une carte (normale, reverse, holo, motif Poké Ball…) est une carte à part.
 * card.versions vient de public/reconnaissance/versions.json (scripts/build-versions.mjs). Les tirages
 * hors boosters (Cosmos, tampon, 1re édition…) n'en font pas partie ; ils s'y ajoutent quand on les possède.
 */

/** Exemplaires par carte puis par version, toutes langues et tous classeurs confondus. */
export function countOwned(cards) {
  const owned = new Map();
  for (const { id, version, n } of cards) {
    if (!owned.has(id)) owned.set(id, new Map());
    owned.get(id).set(version, (owned.get(id).get(version) ?? 0) + n);
  }
  return owned;
}

/** Les versions d'une carte, chacune avec son nombre d'exemplaires n. */
export function entriesOf(card, owned) {
  const mine = owned.get(card.id);
  const versions = card.versions ?? [""];
  const extra = mine ? [...mine.keys()].filter((v) => !versions.includes(v)) : [];
  return [...versions, ...extra].map((version) => ({ ...card, version, n: mine?.get(version) ?? 0 }));
}

/** Avancement d'une extension : { have, total }. */
export function progressOf(set, owned) {
  let have = 0;
  let total = 0;
  for (const { id, versions } of set.cards) {
    total += versions.length;
    const mine = owned.get(id);
    if (!mine) continue;
    have += mine.size;
    for (const v of mine.keys()) if (!versions.includes(v)) total++;
  }
  return { have, total };
}
