import qrcode from "qrcode-generator";
import { useState } from "react";
import { isHosted, signOut, syncNow, useSyncStatus } from "../lib/sync.js";

const onPc = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

const MESSAGES = {
  wait: "Connexion à la collection partagée…",
  ok: "Collection à jour sur tous tes appareils connectés.",
  offline:
    "Connexion impossible pour l'instant. Tu peux continuer : tes changements sont gardés ici et partiront dès son retour.",
  unpaired:
    "Ce téléphone n'est pas encore relié à ta collection. Sur le PC, ouvre Collection, puis « Connecter un téléphone ».",
  error: "La synchronisation a échoué. Ta collection reste enregistrée sur cet appareil.",
};

function QrCode({ text }) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let path = "";
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  return (
    <svg className="qr" viewBox={`-4 -4 ${size + 8} ${size + 8}`} role="img" aria-label="QR code de connexion">
      <path d={path} />
    </svg>
  );
}

const SERVE = '& "C:\\Program Files\\Tailscale\\tailscale.exe" serve --bg 5173';

/** Étapes pour relier le téléphone, selon que Tailscale est prêt ou non. */
function Steps({ tailscale }) {
  if (tailscale === "ready") {
    return (
      <ol>
        <li>Sur le téléphone, active Tailscale, avec le même compte que sur ce PC.</li>
        <li>Scanne ce code avec l'appareil photo du téléphone.</li>
        <li>Garde cette adresse en favori : elle marche partout, chez toi comme dehors.</li>
      </ol>
    );
  }
  return (
    <ol>
      <li>Mets le téléphone sur le même Wi-Fi que ce PC.</li>
      <li>Scanne ce code avec l'appareil photo du téléphone.</li>
      <li>
        Le navigateur signale une connexion non privée : c'est normal, le certificat vient de ton
        propre PC. Choisis les options avancées, puis continue.
      </li>
    </ol>
  );
}

function OutsideHelp({ tailscale }) {
  if (tailscale === "ready") return null;
  return (
    <div className="confirm">
      <p>
        <b>Ce code ne marche que chez toi.</b>{" "}
        {tailscale === "absent" && "Pour l'utiliser dehors, installe Tailscale sur ce PC et sur le téléphone."}
        {tailscale === "stopped" && "Tailscale est installé mais pas connecté : ouvre-le sur ce PC et connecte-toi."}
        {tailscale === "unset" && "Tailscale est connecté. Il reste à lancer cette commande une seule fois dans PowerShell :"}
      </p>
      {tailscale === "unset" && <code>{SERVE}</code>}
      <p>Ensuite, crée un nouveau code.</p>
    </div>
  );
}

/** État de la collection partagée et, sur le PC, connexion d'un téléphone. */
export default function Devices() {
  const status = useSyncStatus();
  const [link, setLink] = useState(null);
  const [failed, setFailed] = useState(false);
  const [stuck, setStuck] = useState(false);
  if (status === "none") return null;

  const pair = async () => {
    setFailed(false);
    try {
      const r = await fetch("api/appairage", { method: "POST" });
      if (!r.ok) throw new Error();
      setLink(await r.json());
    } catch {
      setFailed(true);
    }
  };

  return (
    <section className="block panel">
      <h2>Mes appareils</h2>
      <p role="status">{MESSAGES[status]}</p>
      {isHosted() && status === "ok" && (
        <p>Sur un autre appareil, ouvre {window.location.host} et entre ton mot de passe.</p>
      )}
      {link && (
        <div className="pairing">
          <QrCode text={link.url} />
          <Steps tailscale={link.tailscale} />
          <p>Ce code marche 10 minutes. Ne le partage pas : il donne accès à ta collection.</p>
          <OutsideHelp tailscale={link.tailscale} />
        </div>
      )}
      <div className="actions">
        {onPc && !isHosted() && status !== "wait" && (
          <button className="add" type="button" onClick={pair}>
            {link ? "Créer un nouveau code" : "Connecter un téléphone"}
          </button>
        )}
        {isHosted() && status === "ok" && (
          <button className="plain" type="button" onClick={async () => setStuck(!(await signOut()))}>
            Se déconnecter
          </button>
        )}
        {(status === "offline" || status === "error") && (
          <button className="plain" type="button" onClick={syncNow}>
            Réessayer
          </button>
        )}
      </div>
      {stuck && <p role="alert">Déconnexion impossible pour l'instant. Réessaie avec du réseau.</p>}
      {failed && <p role="alert">Impossible de créer le code. Vérifie que l'application tourne sur ce PC.</p>}
    </section>
  );
}
