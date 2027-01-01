import { useRef, useState } from "react";
import CardPicker from "../components/CardPicker.jsx";
import EngineStatus from "../components/EngineStatus.jsx";
import FoundList from "../components/FoundList.jsx";
import { useEngine } from "../hooks/useEngine.js";
import { useFound } from "../hooks/useFound.js";
import { useMedia } from "../hooks/useMedia.js";
import { plural } from "../lib/format.js";
import { fileToCanvas } from "../vision/engine.js";
import { MIN_SCORE } from "../vision/recognize.js";

export default function PhotoPage() {
  const { engine, failed, retry } = useEngine();
  const found = useFound(engine);
  const { items, setItems, toItem, checked } = found;
  const touch = useMedia("(pointer: coarse)"); // téléphone ou tablette
  const cameraRef = useRef(null);
  const fileRef = useRef(null);
  const canvasRef = useRef(null);
  const [photo, setPhoto] = useState(null); // { url, width, height }
  const [progress, setProgress] = useState(null); // 0 à 1 pendant l'analyse
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState("");

  const analyse = async (e) => {
    const [file] = e.target.files;
    e.target.value = "";
    if (!file) return;
    setMessage("");
    setItems([]);
    setProgress(0);
    try {
      const canvas = await fileToCanvas(file);
      canvasRef.current = canvas;
      setPhoto({
        url: canvas.toDataURL("image/jpeg", 0.85),
        width: canvas.width,
        height: canvas.height,
      });
      const cards = await engine.photo(canvas, setProgress);
      setItems(await Promise.all(cards.map((c) => toItem(canvas, c))));
      if (!cards.length) {
        setMessage("Aucune carte reconnue. Touche une carte sur la photo, ou reprends-la de plus près, sans reflet.");
      }
    } catch {
      setPhoto(null);
      setMessage("Cette image n'a pas pu être lue. Essaie une photo JPEG ou PNG.");
    }
    setProgress(null);
  };

  const addMissing = async (e) => {
    if (progress !== null || e.target.closest("polygon")) return;
    const box = e.currentTarget.getBoundingClientRect();
    const point = {
      x: ((e.clientX - box.left) / box.width) * photo.width,
      y: ((e.clientY - box.top) / box.height) * photo.height,
    };
    const card = await engine.at(canvasRef.current, point, items.map((i) => i.quad));
    setMessage("");
    if (card.matches[0].score >= MIN_SCORE) {
      const item = await toItem(canvasRef.current, card);
      setItems((list) => [...list, item]);
    }
    else setEditing({ ...card, key: null }); // trop de reflet : à choisir soi-même
  };

  const confirm = () => {
    const added = found.add();
    if (!added) return;
    setMessage(added);
    setItems([]);
    setPhoto(null);
  };

  return (
    <>
      <h1 className="page-title">Ajouter par photo</h1>
      <p className="summary">
        Photographie une carte, plusieurs cartes, ou une page de classeur. Rien n'est ajouté sans
        ton accord, et la photo reste sur ton appareil.
      </p>
      {!engine ? (
        <EngineStatus failed={failed} retry={retry} />
      ) : (
        <div className="actions photo-actions">
          {touch && (
            <button
              className={photo ? "plain" : "add"}
              type="button"
              disabled={progress !== null}
              onClick={() => cameraRef.current.click()}
            >
              {photo ? "Reprendre une photo" : "Prendre une photo"}
            </button>
          )}
          <button
            className={photo || touch ? "plain" : "add"}
            type="button"
            disabled={progress !== null}
            onClick={() => fileRef.current.click()}
          >
            {touch ? "Choisir dans la galerie" : photo ? "Choisir une autre photo" : "Choisir une photo"}
          </button>
          {/* capture ouvre directement l'appareil photo, au dos du téléphone. */}
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={analyse} />
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={analyse} />
        </div>
      )}
      {message && (
        <p className="note" role="status">
          {message}
        </p>
      )}

      {photo && (
        <div className="review">
          <div>
            <div className="photo" onClick={addMissing}>
              <img src={photo.url} alt="Photo à analyser" width={photo.width} height={photo.height} />
              <svg viewBox={`0 0 ${photo.width} ${photo.height}`} aria-hidden="true">
                {items.map((item, i) => (
                  <g key={item.key} className={item.checked ? "on" : undefined}>
                    <polygon points={item.quad.map((p) => `${p.x},${p.y}`).join(" ")} />
                    <text
                      x={(item.quad[0].x + item.quad[2].x) / 2}
                      y={(item.quad[0].y + item.quad[2].y) / 2}
                      fontSize={photo.width / 16}
                    >
                      {i + 1}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
            {progress !== null ? (
              <progress value={progress} aria-label="Analyse de la photo" />
            ) : (
              <p className="note">Une carte oubliée ? Touche-la sur la photo.</p>
            )}
          </div>

          {items.length > 0 && (
            <div>
              <h2 className="review-title">{plural(items.length, "carte reconnue", "cartes reconnues")}</h2>
              <FoundList found={found} onEdit={setEditing} />
              <button className="add confirm-add" type="button" disabled={!checked.length} onClick={confirm}>
                Ajouter {plural(checked.length, "carte")}
              </button>
            </div>
          )}
        </div>
      )}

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
    </>
  );
}
