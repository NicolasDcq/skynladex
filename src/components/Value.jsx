import { euros, plural } from "../lib/format.js";

/** Valeur totale de la collection, avec ce qu'elle ne compte pas. */
export default function Value({ value: { total, missing, pending, failed, date }, copies }) {
  return (
    <section className="block panel value" aria-busy={pending > 0}>
      <h2>Valeur de ma collection</h2>
      <p className="value-total">{date ? euros(total) : pending ? "Calcul…" : "Pas encore de cote"}</p>
      <p role="status">
        {pending > 0
          ? `Lecture des cotes, encore ${plural(pending, "carte")}…`
          : `${plural(copies - missing, "carte cotée", "cartes cotées")} sur ${copies}${
              missing ? `. ${plural(missing, "carte n'a", "cartes n'ont")} pas de cote connue.` : "."
            }`}
      </p>
      {failed && !pending && <p>Certaines cotes n'ont pas pu être lues. Vérifie ta connexion, puis rouvre cette page.</p>}
      <p className="value-note">
        Tendance Cardmarket{date && ` relevée le ${date.toLocaleDateString("fr", { day: "numeric", month: "long" })}`}. Elle
        mélange toutes les langues et tous les états : elle est comptée ici pour une carte française Near Mint, puis
        réduite selon l'état de chaque carte (Excellent 80 %, Good 60 %, Light Played 45 %, Played 30 %, Poor 15 %).
      </p>
    </section>
  );
}
