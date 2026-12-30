import { useState } from "react";
import ThemeToggle from "../components/ThemeToggle.jsx";
import { signIn } from "../lib/sync.js";

const ERRORS = {
  401: "Ce n'est pas le bon mot de passe.",
  429: "Trop d'essais. Attends un quart d'heure avant de recommencer.",
  "base-absente": "Le site ne voit pas la base. Relie-la au projet dans Vercel, puis relance le déploiement.",
  "base-en-panne": "La base ne répond pas. Réessaie dans un instant.",
  "mot-de-passe-absent": "Le site ne voit pas MOT_DE_PASSE. Ajoute-le dans Vercel, puis relance le déploiement.",
  "mot-de-passe-court": "Le mot de passe choisi dans Vercel est trop court : il faut au moins 10 caractères. Change-le, puis relance le déploiement.",
  500: "Le site a rencontré une erreur. Le détail est dans Vercel, onglet Logs.",
  reseau: "Connexion impossible. Vérifie ton réseau, puis réessaie.",
};

/** Version en ligne : demandé une fois par appareil, puis retenu un an. */
export default function LoginPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const code = await signIn(new FormData(e.target).get("password"));
    setBusy(false);
    if (code !== "ok") setError(ERRORS[code] ?? ERRORS[500]);
  };

  return (
    <main className="login">
      <ThemeToggle />
      <form onSubmit={submit}>
        <img src={`${import.meta.env.BASE_URL}icone.svg`} alt="" width="72" height="72" />
        <h1>SkynlaDex</h1>
        <p>Entre ton mot de passe pour ouvrir ta collection.</p>
        {/* Pour que le gestionnaire de mots de passe sache quoi enregistrer. */}
        <input type="text" name="username" autoComplete="username" defaultValue="SkynlaDex" hidden readOnly />
        <input className="field" type="password" name="password" aria-label="Mot de passe" placeholder="Mot de passe" autoComplete="current-password" required />
        <button className="add" type="submit" disabled={busy}>
          {busy ? "Connexion…" : "Ouvrir"}
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}
