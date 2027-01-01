import { useEffect, useRef, useState } from "react";
import CardImage from "../components/CardImage.jsx";
import CardPicker from "../components/CardPicker.jsx";
import DestinationSelect from "../components/DestinationSelect.jsx";
import EngineStatus from "../components/EngineStatus.jsx";
import { ConditionBadge } from "../components/Condition.jsx";
import Flag from "../components/Flag.jsx";
import VersionList from "../components/VersionList.jsx";
import { useDestination } from "../hooks/useDestination.js";
import { useEngine } from "../hooks/useEngine.js";
import { useVersions } from "../hooks/useVersions.js";
import { cardNumber } from "../lib/cards.js";
import { isBox, locationsOf, ownedWhere, placeOf, slotLabel, useCollection, whereName } from "../lib/collection.js";
import { euros, plural } from "../lib/format.js";
import { getPokemon } from "../lib/pokedex.js";
import { langName } from "../lib/languages.js";
import { versionBadge } from "../lib/versions.js";
import { fileToCanvas } from "../vision/engine.js";
import { CLOSE, isSure } from "../vision/recognize.js";

const FRAME = 900; // plus grand côté analysé
const GUIDE = 0.62; // largeur du cadre de visée, en part de la largeur de l'image

/** Caméra : analyse en continu, et rend une carte vue deux fois de suite. */
function Camera({ engine, onFound, onUnavailable }) {
  const videoRef = useRef(null);
  const callbacks = useRef({});
  callbacks.current = { onFound, onUnavailable };

  useEffect(() => {
    let active = true;
    let stream;
    let timer;
    let last = null;
    const canvas = document.createElement("canvas");

    const look = async () => {
      const video = videoRef.current;
      if (!active || !video) return;
      if (video.videoWidth && !document.hidden) {
        const scale = Math.min(1, FRAME / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        canvas
          .getContext("2d", { willReadFrequently: true })
          .drawImage(video, 0, 0, canvas.width, canvas.height);
        const guide = Math.min(canvas.width * GUIDE, (canvas.height * 0.86 * 63) / 88);
        const found = await engine.frame(canvas, guide);
        if (!active) return;
        const id = found?.matches[0].card.id ?? null;
        if (id && id === last) {
          callbacks.current.onFound(found, canvas);
          return;
        }
        last = id;
      }
      timer = setTimeout(look, 120);
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 960 } },
        });
        if (!active) return stream.getTracks().forEach((t) => t.stop());
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        look();
      } catch {
        if (active) callbacks.current.onUnavailable();
      }
    })();
    return () => {
      active = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [engine]);

  return (
    <div className="camera">
      <video ref={videoRef} muted playsInline />
      <div className="aim" aria-hidden="true" />
      <p>Place la carte dans le cadre</p>
    </div>
  );
}

/** Prix de la version reconnue, puis des autres versions existantes. */
function ScanPrice({ prices, versions, foil }) {
  if (!prices) return <p className="scan-price">Lecture du prix…</p>;
  const priced = versions.filter((v) => prices[v.id]);
  if (!priced.length) return <p className="scan-price">Pas de cote connue</p>;
  // Reverse à motif : le prix dépend du motif, on ne met donc aucune version en avant.
  const main = foil === "motif" ? null : priced.find((v) => v.id === foil);
  const others = priced.filter((v) => v !== main);
  return (
    <div className="scan-price">
      {main && (
        <p>
          <b>{euros(prices[main.id])}</b> {main.label}
        </p>
      )}
      {others.map((v) => (
        <p key={v.id}>
          {v.label} : <strong>{euros(prices[v.id])}</strong>
        </p>
      ))}
    </div>
  );
}

function Verdict({ matches, card, foil, onEdit, onNext }) {
  const collection = useCollection();
  const [box, setBox] = useDestination();
  const owned = locationsOf(collection, card);
  const where = owned.length > 0;
  // Chaque version est une carte à part : avoir la normale n'est pas avoir la reverse.
  const only = where && !owned.some((c) => c.version === (foil === "r" ? "r" : ""));
  const lacking = only && foil === "r";
  const pokemon = getPokemon(ownedWhere(collection, card) ?? card.dex[0]);
  const place = placeOf(collection, pokemon);
  const { known, certain, prices } = useVersions(card);
  const label = (id) => (id ? versionBadge(id) : known[0].label);
  const missing = certain.filter((v) => !owned.some((c) => c.version === v.id));
  // Une réédition a la même illustration : si je possède l'autre version, il faut le dire.
  const twins = matches.filter(
    (m) =>
      m.card.id !== card.id &&
      m.score > matches[0].score - CLOSE &&
      locationsOf(collection, m.card).length > 0,
  );
  return (
    <div className={where && !lacking ? "verdict yes" : "verdict no"}>
      <div className="verdict-img">
        <CardImage card={card} />
      </div>
      <div className="verdict-text">
        <p className="answer" role="status">
          {!where
            ? "Tu ne l'as pas"
            : lacking
              ? "Tu ne l'as pas en reverse"
              : only && foil !== "motif"
                ? `Tu l'as, mais en ${label(owned[0].version).toLowerCase()}`
                : "Tu l'as déjà"}
        </p>
        <h2>{card.name}</h2>
        <p>
          {card.set}, {cardNumber(card)}
        </p>
        <ScanPrice prices={prices} versions={certain} foil={foil} />
        {owned.map(({ key, version, lang, state, n, slot, where: at }) => (
          <p key={`${at}-${key}`}>
            <b>
              <Flag lang={lang} /> {label(version)}, {langName(lang).toLowerCase()} {state && <ConditionBadge state={state} />}
            </b>{" "}
            : {plural(n, "exemplaire")},{" "}
            {whereName(collection, at, "classeur")},{" "}
            {slotLabel(isBox(at) ? { from: 1 } : placeOf(collection, getPokemon(at)), slot, collection.pockets)}
          </p>
        ))}
        {!where && (
          <p>
            Sa place : {box ? whereName(collection, box) : `${whereName(collection, pokemon.num, "classeur")}, page ${place.to}`}
          </p>
        )}
        {foil && (
          <p className="twin">
            <b>Semble être une reverse.</b>{" "}
            {foil === "motif"
              ? "Regarde son motif et choisis-le ci-dessous."
              : owned.some((c) => c.version === "r")
              ? "Tu as déjà cette version."
              : "Tu n'as pas encore cette version."}
          </p>
        )}
        {where && missing.length > 0 && (
          <p className="twin">
            <b>Il te manque :</b> {missing.map((v) => v.label).join(", ")}
          </p>
        )}
        {twins.length > 0 && (
          <p className="twin">
            <b>Compare le numéro.</b> Tu as une carte très ressemblante :{" "}
            {twins.map((m) => `${m.card.set} ${cardNumber(m.card)}`).join(" ; ")}
          </p>
        )}
        {!isSure(matches) && !twins.length && (
          <p className="twin">
            <b>Reconnaissance incertaine.</b> Vérifie que l'image et le numéro correspondent.
          </p>
        )}
      </div>
      <div className="verdict-more">
        <DestinationSelect value={box} onChange={setBox} />
        <VersionList where={box || pokemon.num} card={card} />
        <div className="actions">
          <button className="add" type="button" onClick={onNext}>
            Scanner une autre carte
          </button>
          <button className="plain" type="button" onClick={onEdit}>
            Ce n'est pas la bonne
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ScannerPage() {
  const { engine, failed, retry } = useEngine();
  const fileRef = useRef(null);
  const [result, setResult] = useState(null); // { matches, card }
  const [editing, setEditing] = useState(false);
  const [noCamera, setNoCamera] = useState(false);
  const [message, setMessage] = useState("");

  const show = async ({ matches, quad }, canvas) => {
    const shown = { matches, card: matches[0].card, foil: "" };
    setMessage("");
    setResult(shown);
    // Demande l'image normale au réseau : le verdict s'affiche sans attendre.
    const foil = await engine.reverse(canvas, quad, shown.card);
    if (foil) setResult((now) => (now === shown ? { ...shown, foil } : now));
  };

  const readPhoto = async (e) => {
    const [file] = e.target.files;
    e.target.value = "";
    if (!file) return;
    setMessage("Analyse…");
    try {
      const canvas = await fileToCanvas(file);
      const found = await engine.photo(canvas);
      found.sort((a, b) => b.matches[0].score - a.matches[0].score);
      if (found.length) show(found[0], canvas);
      else setMessage("Aucune carte reconnue. Réessaie de plus près, sans reflet.");
    } catch {
      setMessage("Cette image n'a pas pu être lue.");
    }
  };

  return (
    <>
      <h1 className="page-title">Scanner</h1>
      <p className="summary">
        Montre une carte Pokémon pour savoir si tu la possèdes déjà. Les cartes Dresseur et Énergie ne
        sont pas reconnues.
      </p>
      {!engine ? (
        <EngineStatus failed={failed} retry={retry} />
      ) : result ? (
        <Verdict
          matches={result.matches}
          card={result.card}
          foil={result.foil}
          onEdit={() => setEditing(true)}
          onNext={() => setResult(null)}
        />
      ) : (
        <>
          {noCamera ? (
            <p className="empty">
              <b>La caméra n'est pas disponible.</b>
              Autorise-la dans le navigateur, ou utilise une photo.
            </p>
          ) : (
            <Camera engine={engine} onFound={show} onUnavailable={() => setNoCamera(true)} />
          )}
          <div className="actions photo-actions">
            {noCamera && (
              <button className="add" type="button" onClick={() => setNoCamera(false)}>
                Réessayer la caméra
              </button>
            )}
            <button className="plain" type="button" onClick={() => fileRef.current.click()}>
              Utiliser une photo
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={readPhoto}
            />
          </div>
          {message && (
            <p className="note" role="status">
              {message}
            </p>
          )}
        </>
      )}
      {editing && (
        <CardPicker
          matches={result.matches}
          cards={engine.cards}
          onClose={() => setEditing(false)}
          onPick={(card) => {
            // Choix confirmé à l'œil : plus de doute à signaler.
            setResult({ matches: [{ card, score: 1 }], card });
            setEditing(false);
          }}
        />
      )}
    </>
  );
}
