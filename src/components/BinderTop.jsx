import { euros } from "../lib/format.js";

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

const EYE = "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z";
const EYE_OFF =
  "M10 5.7a9 9 0 0 1 2-.2c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.6 7.1A16.5 16.5 0 0 0 2.5 12S6 18.5 12 18.5a9.3 9.3 0 0 0 4.5-1.2M10 10a2.8 2.8 0 0 0 4 4M4 4l16 16";
export const PENCIL = "M4 20l1-4.5L16.5 4a2 2 0 0 1 3 0l.5.5a2 2 0 0 1 0 3L8.5 19 4 20zM14.5 6l3.5 3.5";

/**
 * En-tête d'un classeur : son nom, ses chiffres et le choix d'affichage. Sur grand écran (wide),
 * il montre aussi les pages ouvertes et les réglages (children) ; sur téléphone, ils sont en bas.
 */
export default function BinderTop({ title, region, cards, filled, size, value, views, view, onView, wide, page, hideEmpty, onHideEmpty, onEdit, children }) {
  const other = views && views.find((v) => v.id !== view);
  const emptyToggle = onHideEmpty && (
    <button
      className="round toggle"
      type="button"
      aria-pressed={hideEmpty}
      aria-label="Masquer les pages vides"
      title={hideEmpty ? "Montrer les pages vides" : "Masquer les pages vides"}
      onClick={onHideEmpty}
    >
      <Icon d={hideEmpty ? EYE_OFF : EYE} />
    </button>
  );
  return (
    <header className={wide ? "binder-top wide" : "binder-top"}>
      <a className="round" href="#classeurs" aria-label="Tous les classeurs">
        <Icon d="M15 5l-7 7 7 7" />
      </a>
      <div className="binder-title">
        <h1>
          {title}
          {wide ? region && <small> {region}</small> : <Icon d={PENCIL} />}
        </h1>
        {wide ? page && <p>{page}</p> : region && <p role="status">{hideEmpty ? "Pages vides masquées" : region}</p>}
        {!wide && <button type="button" aria-label="Modifier ce classeur" onClick={onEdit} />}
      </div>
      {wide ? (
        <div className="binder-tools">
          {children}
          {emptyToggle}
          {views && (
            <div className="order" role="group" aria-label="Affichage">
              {views.map((v) => (
                <button key={v.id} type="button" aria-pressed={v.id === view} aria-label={v.label} title={v.label} onClick={() => onView(v.id)}>
                  <Icon d={v.icon} />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="binder-tools">
          {emptyToggle}
          {other && (
            <button className="round" type="button" aria-label={other.label} title={other.label} onClick={() => onView(other.id)}>
              <Icon d={other.icon} />
            </button>
          )}
        </div>
      )}
      {cards > 0 && (
        <dl>
          <div>
            <dt>{cards > 1 ? "Cartes" : "Carte"}</dt>
            <dd>{cards}</dd>
          </div>
          {size && (
            <div>
              <dt>Pokémon</dt>
              <dd>
                {filled}
                <small>/{size}</small>
              </dd>
            </div>
          )}
          <div title="Tendance Cardmarket, sans tenir compte de l'état des cartes">
            <dt>{!value.pending && value.missing > 0 ? `${value.missing} sans cote` : "Cote estimée"}</dt>
            <dd>{value.date ? euros(value.total) : "…"}</dd>
          </div>
        </dl>
      )}
    </header>
  );
}
