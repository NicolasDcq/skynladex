import { useState } from "react";
import ThemeToggle from "../components/ThemeToggle.jsx";
import { signIn } from "../lib/sync.js";

const ERRORS = {
  401: "Ce n'est pas le bon mot de passe.",
  429: "Trop d'essais. Attends un quart d'heure avant de recommencer.",
  500: "Le site n'est pas encore bien réglé : vérifie le mot de passe et la base dans Vercel.",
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
    if (code !== 200) setError(ERRORS[code] ?? "Connexion impossible. Vérifie ton réseau, puis réessaie.");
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
