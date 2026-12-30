/** Chargement de la reconnaissance, ou échec avec nouvel essai. */
export default function EngineStatus({ failed, retry }) {
  if (!failed) return <p className="empty">Préparation de la reconnaissance…</p>;
  return (
    <div className="empty">
      <b>La reconnaissance n'a pas pu se charger.</b>
      <p>Vérifie ta connexion, puis réessaie.</p>
      <button className="add" type="button" onClick={retry}>
        Réessayer
      </button>
    </div>
  );
}
