import SetLogo from "./SetLogo.jsx";

/** Une extension en ligne : son logo, sa jauge et son avancement. */
export default function SetRow({ set, have, total }) {
  // Jamais 100 % tant qu'il en manque une, ni 0 % dès la première.
  const percent = have === total ? 100 : have && Math.min(99, Math.max(1, Math.round((have / total) * 100)));
  return (
    <li>
      <a className="set-row" href={`#serie-${set.id}`} aria-label={`${set.name}, ${have} sur ${total}`}>
        <SetLogo set={set} />
        <span className="set-row-text">
          <b>{set.name}</b>
          <i className="set-bar" style={{ "--part": percent / 100 }} />
        </span>
        <span className="set-row-count">
          <b>{percent} %</b>
          {have} / {total}
        </span>
      </a>
    </li>
  );
}
