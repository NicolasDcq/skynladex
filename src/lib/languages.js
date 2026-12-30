/*
 * Langue d'une carte. Le catalogue est français : la langue n'est notée dans la clé de la carte
 * que si elle diffère de celle de sa fiche (« swsh3-136~r@en » : reverse en anglais).
 */
export const LANGUAGES = [
  { id: "fr", label: "Français" },
  { id: "en", label: "Anglais" },
  { id: "ja", label: "Japonais", asian: true },
  { id: "de", label: "Allemand" },
  { id: "es", label: "Espagnol" },
  { id: "it", label: "Italien" },
  { id: "pt", label: "Portugais" },
  { id: "ko", label: "Coréen", asian: true },
  { id: "zh", label: "Chinois", asian: true },
  { id: "nl", label: "Néerlandais" },
  { id: "pl", label: "Polonais" },
  { id: "ru", label: "Russe" },
];
const find = (id) => LANGUAGES.find((l) => l.id === id);

/** Langue de la fiche : quelques cartes ne sont connues qu'en anglais. */
export const nativeLang = (card) => (card.set?.endsWith("(en anglais)") ? "en" : "fr");

export const langName = (id) => find(id)?.label ?? id;

/** Nom de la langue quand elle mérite d'être signalée : rien pour une carte française. */
export const foreignName = (card) => (!card.lang || card.lang === "fr" ? "" : langName(card.lang));

/** Étiquette courte, « EN » ; rien pour une carte française. */
export const langBadge = (card) => (!card.lang || card.lang === "fr" ? "" : card.lang.toUpperCase());

/** Les cartes asiatiques se vendent à part : la cote des autres ne vaut pas pour elles. */
export const hasPrice = (lang) => !find(lang)?.asian;

const WITH_IMAGES = ["fr", "en", "de", "es", "it", "pt"];
/** Image dans la langue de la carte ; sans elle, celle du catalogue. */
export const imageIn = (card) =>
  WITH_IMAGES.includes(card.lang) && card.lang !== nativeLang(card)
    ? card.img?.replace(/^(https:\/\/assets\.tcgdex\.net\/)[a-z]{2}\//, `$1${card.lang}/`)
    : card.img;
