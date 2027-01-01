/*
 * État d'une carte, avec l'échelle de Cardmarket (la même que sur Vinted). Noté à la fin de la clé :
 * « swsh3-136~r@en#EX ». Near Mint est l'état de départ : il n'est pas noté, une clé sans état est donc NM.
 */
export const DEFAULT_CONDITION = "NM";

// part : valeur par rapport à une Near Mint, d'après les décotes courantes des guides (aucun prix par état n'est public).
export const CONDITIONS = [
  { id: "MT", label: "Mint", hint: "parfaite", part: 1 },
  { id: "NM", label: "Near Mint", hint: "comme neuve", part: 1 },
  { id: "EX", label: "Excellent", hint: "légères traces", part: 0.8 },
  { id: "GD", label: "Good", hint: "traces visibles", part: 0.6 },
  { id: "LP", label: "Light Played", hint: "un peu jouée", part: 0.45 },
  { id: "PL", label: "Played", hint: "jouée", part: 0.3 },
  { id: "PO", label: "Poor", hint: "abîmée", part: 0.15 },
];

/** Cote d'une carte dans son état ; la cote de départ est comptée pour une Near Mint. */
export const priceIn = (price, state) =>
  price && Math.max(0.01, price * (CONDITIONS.find((c) => c.id === state)?.part ?? 1));

export const conditionName = (id) => CONDITIONS.find((c) => c.id === id)?.label ?? id ?? "";
