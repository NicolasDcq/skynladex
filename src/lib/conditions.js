/*
 * État d'une carte, avec l'échelle de Cardmarket (la même que sur Vinted). Noté à la fin de la clé :
 * « swsh3-136~r@en#NM ». Rien quand il n'est pas précisé : les cartes d'avant restent telles quelles.
 */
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
