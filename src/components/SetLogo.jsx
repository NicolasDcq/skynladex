import { useState } from "react";

/** Logo d'une extension, ou son nom si elle n'en a pas. */
export default function SetLogo({ set }) {
  const [failed, setFailed] = useState(false);
  if (!set.logo || failed) return <span className="set-logo none">{set.name}</span>;
  return (
    <span className="set-logo">
      <img src={set.logo} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
    </span>
  );
}
