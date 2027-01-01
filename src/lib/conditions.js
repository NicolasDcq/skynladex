/*
 * État d'une carte, avec l'échelle de Cardmarket (la même que sur Vinted). Noté à la fin de la clé :
 * « swsh3-136~r@en#EX ». Near Mint est l'état de départ : il n'est pas noté, une clé sans état est donc NM.
 */
export const DEFAULT_CONDITION = "NM";

export const CONDITIONS = [
  { id: "MT", label: "Mint", hint: "parfaite" },
  { id: "NM", label: "Near Mint", hint: "comme neuve" },
  { id: "EX", label: "Excellent", hint: "légères traces" },
  { id: "GD", label: "Good", hint: "traces visibles" },
  { id: "LP", label: "Light Played", hint: "un peu jouée" },
  { id: "PL", label: "Played", hint: "jouée" },
  { id: "PO", label: "Poor", hint: "abîmée" },
];

export const conditionName = (id) => CONDITIONS.find((c) => c.id === id)?.label ?? id ?? "";
