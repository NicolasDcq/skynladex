const number = new Intl.NumberFormat("fr");

const money = new Intl.NumberFormat("fr", { style: "currency", currency: "EUR" });
export const euros = (n) => money.format(n);
const round = new Intl.NumberFormat("fr", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
/** Prix court pour une pastille : « 0,14 € », « 309 € ». */
export const shortEuros = (n) => (n < 100 ? money : round).format(n);

/** « 1 carte », « 12 cartes ». En français, zéro reste au singulier. */
export const plural = (n, one, many = `${one}s`) => `${number.format(n)} ${n > 1 ? many : one}`;

export const pageLabel = ({ from, to }) => (from === to ? `Page ${from}` : `Pages ${from} à ${to}`);
