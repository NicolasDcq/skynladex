import { listBoxes, useCollection } from "../lib/collection.js";

/** « Ranger dans » ; n'apparaît que si un classeur a été créé à la main. */
export default function DestinationSelect({ value, onChange }) {
  const boxes = listBoxes(useCollection());
  if (!boxes.length) return null;
  return (
    <label className="destination">
      Ranger dans
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Classeur du Pokémon</option>
        {boxes.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  );
}
