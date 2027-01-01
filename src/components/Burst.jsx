import { useEffect, useRef, useState } from "react";
import { newKey, useFound } from "../hooks/useFound.js";
import { useVersions } from "../hooks/useVersions.js";
import { cardNumber } from "../lib/cards.js";
import { euros, plural } from "../lib/format.js";
import { versionBadge } from "../lib/versions.js";
import { CLOSE, isSure } from "../vision/recognize.js";
import Camera from "./Camera.jsx";
import CardImage from "./CardImage.jsx";
import CardPicker from "./CardPicker.jsx";
import FoundList from "./FoundList.jsx";

/* La liste survit à un changement de page ou à une fermeture : rien n'est à rescanner. */
const KEY = "scan-rafale";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)).map((i) => ({ ...i, key: newKey() }));
  } catch {
    return [];
  }
}

function keep(items) {
  try {
    if (!items.length) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(items.map(({ quad, matches, ...i }) => ({ ...i, matches: matches.slice(0, 4) }))));
  } catch {
    // Stockage plein : la liste reste à l'écran.
  }
}

const AWAY = 1200; // ms : une carte sortie du cadre aussi longtemps, puis revue, est un autre exemplaire

/** La dernière carte lue : de quoi vérifier d'un coup d'œil, et se reprendre. */
function Last({ item, onUndo }) {
  const { prices } = useVersions(item.card);
  const price = prices?.[item.version ?? ""];
  return (
    <div className="burst-last" role="status">
      <span className="burst-img">
        <CardImage card={{ ...item.card, lang: item.lang }} version={item.version} />
      </span>
      <div>
        <b>
          {item.card.name}
          {item.n > 1 && ` ×${item.n}`}
        </b>
        <span>{[item.version ? versionBadge(item.version) : "", cardNumber(item.card), price && euros(price)].filter(Boolean).join(" · ")}</span>
        {!item.sure ? (
          <span className="doubt">À vérifier à la fin</span>
        ) : item.version === null ? (
          <span className="doubt">Motif à choisir à la fin</span>
        ) : item.owned ? (
          <span>Tu l'as déjà</span>
        ) : (
          <span className="new">Nouvelle</span>
        )}
      </div>
      <button type="button" onClick={onUndo}>
        Annuler
      </button>
    </div>
  );
}

/** Scanner en rafale : les cartes passées devant la caméra s'empilent, puis s'ajoutent ensemble. */
export default function Burst({ engine }) {
  const [start] = useState(load);
  const found = useFound(engine, start);
  const { items, latest, setItems, toItem, update } = found;
  const [reviewing, setReviewing] = useState(false);
  const [last, setLast] = useState(null); // clé de la dernière carte lue
  const [editing, setEditing] = useState(null);
  const [noCamera, setNoCamera] = useState(false);
  const [message, setMessage] = useState("");
  const seen = useRef({ id: null, times: 0, held: new Set(), at: 0 });
  useEffect(() => keep(items), [items]);

  const stack = async (canvas, card) => {
    const item = await toItem(canvas, card);
    const twin = item.version !== null && latest.current.find((i) => i.card.id === item.card.id && i.version === item.version && i.lang === item.lang && i.state === item.state);
    if (twin) update(twin.key, { n: twin.n + 1 });
    else setItems((list) => [item, ...list]);
    setLast(twin ? twin.key : item.key);
    setMessage("");
    navigator.vibrate?.(40);
  };

  const onFrame = (card, canvas) => {
    const s = seen.current;
    if (!card) {
      s.id = null;
      s.times = 0;
      return;
    }
    // Les rééditions à la même image se valent d'une image à l'autre : c'est la même carte devant la caméra.
    const ids = card.matches.filter((m) => m.score > card.matches[0].score - CLOSE).map((m) => m.card.id);
    const now = Date.now();
    if (ids.some((id) => s.held.has(id))) {
      const away = now - s.at;
      s.at = now;
      if (away < AWAY) return;
      s.held = new Set();
    }
    s.times = ids[0] === s.id ? s.times + 1 : 1;
    s.id = ids[0];
    if (s.times < (isSure(card.matches) ? 2 : 4)) return;
    Object.assign(s, { id: null, times: 0, held: new Set(ids), at: now });
    stack(canvas, card);
  };

  const lastItem = items.find((i) => i.key === last);
  const undo = () => {
    if (lastItem.n > 1) update(last, { n: lastItem.n - 1 });
    else setItems((list) => list.filter((i) => i.key !== last));
    setLast(null);
  };
  const total = items.reduce((sum, i) => sum + i.n, 0);

  const confirm = () => {
    const added = found.add();
    if (!added) return;
    const left = latest.current.filter((i) => !i.checked);
    setItems(left);
    setLast(null);
    setMessage(added + (left.length ? ` ${plural(left.length, "carte reste", "cartes restent")} dans la liste.` : ""));
    if (!left.length) setReviewing(false);
  };

  const note = message && (
    <p className="note" role="status">
      {message}
    </p>
  );

  if (reviewing && items.length > 0) {
    return (
      <div className="burst">
        <h2 className="review-title">{plural(total, "carte scannée", "cartes scannées")}</h2>
        {note}
        <div className="actions">
          <button className="plain" type="button" onClick={() => setReviewing(false)}>
            Continuer à scanner
          </button>
          <button
            className="plain"
            type="button"
            onClick={() => window.confirm(`Vider la liste ? ${plural(total, "carte scannée ne sera pas ajoutée", "cartes scannées ne seront pas ajoutées")}.`) && setItems([])}
          >
            Vider la liste
          </button>
        </div>
        <FoundList found={found} onEdit={setEditing} counts />
        <button className="add confirm-add" type="button" disabled={!found.count} onClick={confirm}>
          Ajouter {plural(found.count, "carte")}
        </button>
        {editing && (
          <CardPicker
            matches={editing.matches}
            cards={engine.cards}
            onClose={() => setEditing(null)}
            onPick={(card) => {
              found.pick(editing, card);
              setEditing(null);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="burst">
      {noCamera ? (
        <>
          <p className="empty">
            <b>La caméra n'est pas disponible.</b>
            Autorise-la dans le navigateur, ou photographie plusieurs cartes d'un coup.
          </p>
          <div className="actions photo-actions">
            <button className="add" type="button" onClick={() => setNoCamera(false)}>
              Réessayer la caméra
            </button>
            <a className="plain" href="#photo">
              Ajouter par photo
            </a>
          </div>
        </>
      ) : (
        <Camera engine={engine} onFrame={onFrame} onUnavailable={() => setNoCamera(true)}>
          {total > 0 && <span className="burst-count">{plural(total, "carte")}</span>}
          {lastItem ? <Last key={`${last}-${lastItem.n}`} item={lastItem} onUndo={undo} /> : <p>Passe tes cartes une par une</p>}
        </Camera>
      )}
      {note}
      {total > 0 && (
        <button className="add burst-go" type="button" onClick={() => setReviewing(true)}>
          Vérifier et ajouter ({total})
        </button>
      )}
      {!noCamera && <p className="note">Deux fois la même carte ? Sors la première du cadre une ou deux secondes avant de montrer la suivante.</p>}
    </div>
  );
}
