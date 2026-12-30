import { euros } from "../lib/format.js";

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

/**
 * En-tête d'un classeur : son nom, ses chiffres et le choix d'affichage. Sur grand écran (wide),
 * il montre aussi les pages ouvertes et les réglages (children) ; sur téléphone, ils sont en bas.
 */
export default function BinderTop({ title, region, cards, filled, size, value, views, view, onView, wide, page, children }) {
  const other = views && views.find((v) => v.id !== view);
  return (
    <header className={wide ? "binder-top wide" : "binder-top"}>
      <a className="round" href="#classeurs" aria-label="Tous les classeurs">
        <Icon d="M15 5l-7 7 7 7" />
      </a>
      <div className="binder-title">
        <h1>
          {title}
          {wide && region && <small> {region}</small>}
        </h1>
        {wide ? page && <p>{page}</p> : region && <p>{region}</p>}
      </div>
      {wide ? (
        <div className="binder-tools">
          {children}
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
      ) : other ? (
        <button className="round" type="button" aria-label={other.label} title={other.label} onClick={() => onView(other.id)}>
          <Icon d={other.icon} />
        </button>
      ) : (
        <span />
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
