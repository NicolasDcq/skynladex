import { useEffect, useRef, useState } from "react";

const TURN = 620; // durée d'une page qui tourne, comme dans index.css
const AROUND = 2; // feuilles gardées prêtes de chaque côté

/**
 * Classeur à feuilleter, avec de vraies feuilles recto verso qui pivotent sur la reliure.
 * Une position est { turned, right } : `turned` feuilles sont tournées vers la gauche ; sur petit
 * écran on ne voit qu'un côté de la reliure, le droit (recto) si `right`, sinon le gauche (verso).
 * On tourne en glissant, au doigt ou à la souris ; les flèches sont gérées par l'appelant.
 */
export default function Book({ sheets, double, spot, previous, next, onMove, renderSide, front, back }) {
  const { turned, right } = spot;
  const inner = useRef(null);
  const drag = useRef(null);
  const dragged = useRef(false);
  const [moving, setMoving] = useState([]);
  const [shown, setShown] = useState(turned);

  // Les feuilles qui changent de côté passent au-dessus des autres pendant le mouvement.
  if (shown !== turned) {
    const from = Math.min(shown, turned);
    const count = Math.abs(shown - turned);
    setShown(turned);
    setMoving(count <= AROUND ? Array.from({ length: count }, (_, i) => from + i) : []);
  }
  useEffect(() => {
    if (!moving.length) return undefined;
    const timer = setTimeout(() => setMoving([]), TURN);
    return () => clearTimeout(timer);
  }, [moving]);

  const sideOf = (s) => (!double && s.right ? 1 : 0);

  /** Place la feuille et la vue entre deux positions ; part va de 0 (ici) à 1 (là-bas). */
  const place = (target, part, held) => {
    const from = sideOf(spot);
    inner.current.style.setProperty("--side", from + (sideOf(target) - from) * part);
    inner.current.classList.toggle("held", held);
    if (target.turned === turned) return null;
    const k = Math.min(turned, target.turned);
    const leaf = inner.current.querySelector(`[data-leaf="${k}"]`);
    leaf?.style.setProperty("--a", `${target.turned > turned ? -180 * part : -180 + 180 * part}deg`);
    leaf?.classList.toggle("held", held);
    return k;
  };

  const move = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (!d.target) {
      if (Math.abs(dx) < 8) return;
      d.forward = dx < 0;
      d.target = d.forward ? next : previous;
      if (!d.target) return; // début ou fin du classeur
      dragged.current = true;
      e.currentTarget.setPointerCapture(d.id);
    }
    const width = e.currentTarget.offsetWidth * (double ? 0.8 : 0.9);
    d.part = Math.min(1, Math.max(0, (d.forward ? -dx : dx) / width));
    const now = performance.now();
    d.speed = ((d.forward ? -1 : 1) * (e.clientX - d.lastX)) / Math.max(1, now - d.lastT);
    d.lastX = e.clientX;
    d.lastT = now;
    place(d.target, d.part, true);
  };

  const release = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!d.target) return;
    const done = e.type === "pointerup" && (d.part > 0.3 || (d.speed > 0.35 && d.part > 0.04));
    const k = place(d.target, done ? 1 : 0, false);
    if (done) onMove(d.target);
    else if (k !== null) setMoving([k]); // la page retombe à sa place
    setTimeout(() => (dragged.current = false)); // après le clic qui suit le geste
  };

  const list = [];
  for (let k = Math.max(0, turned - AROUND); k < Math.min(sheets.length, turned + AROUND + 1); k++) {
    const isTurned = k < turned;
    const visible = [k === turned && (double || right), k === turned - 1 && (double || !right)];
    list.push(
      <div
        key={sheets[k].page}
        data-leaf={k}
        className={["leaf", isTurned && "turned", moving.includes(k) && "moving"].filter(Boolean).join(" ")}
        style={{ "--a": isTurned ? "-180deg" : "0deg", "--z": isTurned ? k + 1 : sheets.length - k }}
      >
        {[0, 1].map((side) => (
          <div key={side} className={side ? "face verso" : "face recto"} inert={!visible[side]}>
            {renderSide(sheets[k], side)}
          </div>
        ))}
      </div>,
    );
  }

  return (
    <div
      className={double ? "book double" : "book"}
      onPointerDown={(e) => {
        if (e.button || drag.current) return;
        dragged.current = false;
        drag.current = { id: e.pointerId, x: e.clientX, lastX: e.clientX, lastT: performance.now(), part: 0, speed: 0 };
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={(e) => !drag.current?.target && release(e)}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => {
        if (!dragged.current) return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div ref={inner} className="book-inner" style={{ "--side": sideOf(spot) }}>
        <div className="inside" inert={!double || turned > 0}>
          {front}
        </div>
        <div className="inside end" inert={!double || turned < sheets.length}>
          {back}
        </div>
        {list}
        <div className="rings" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
    </div>
  );
}
