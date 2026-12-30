import { langName } from "../lib/languages.js";

// Dessinés ici : Windows n'affiche pas les drapeaux des émojis. Carré de 24, rogné en rond.
const columns = (...colors) => colors.map((c, i) => <path key={i} fill={c} d={`M${i * 8} 0h8.1v24h-8.1z`} />);
const rows = (...colors) => {
  const h = 24 / colors.length;
  return colors.map((c, i) => <path key={i} fill={c} d={`M0 ${i * h}h24v${h + 0.1}H0z`} />);
};
const star = (x, y, r) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const d = i % 2 ? r * 0.4 : r;
    return `${(x + d * Math.cos(a)).toFixed(2)} ${(y + d * Math.sin(a)).toFixed(2)}`;
  }).join("L")}z`;

const FLAGS = {
  fr: columns("#0b3aa0", "#fff", "#e1333f"),
  it: columns("#118a45", "#fff", "#d3323c"),
  de: rows("#111", "#d8121c", "#ffce1f"),
  nl: rows("#b3202e", "#fff", "#21468b"),
  ru: rows("#fff", "#1c3fa8", "#d52b1e"),
  pl: rows("#fff", "#dc143c"),
  en: (
    <>
      <path fill="#16307a" d="M0 0h24v24H0z" />
      <path stroke="#fff" strokeWidth="5" d="M0 0l24 24M24 0L0 24" />
      <path stroke="#d0142c" strokeWidth="1.8" d="M0 0l24 24M24 0L0 24" />
      <path stroke="#fff" strokeWidth="8" d="M12 0v24M0 12h24" />
      <path stroke="#d0142c" strokeWidth="4.6" d="M12 0v24M0 12h24" />
    </>
  ),
  ja: (
    <>
      <path fill="#fff" d="M0 0h24v24H0z" />
      <circle cx="12" cy="12" r="6" fill="#c8102e" />
    </>
  ),
  zh: (
    <>
      <path fill="#de2910" d="M0 0h24v24H0z" />
      <path fill="#ffde00" d={star(9, 12, 5) + star(16.5, 6, 1.9) + star(19, 10, 1.9) + star(19, 14.5, 1.9) + star(16.5, 18.5, 1.9)} />
    </>
  ),
  ko: (
    <>
      <path fill="#fff" d="M0 0h24v24H0z" />
      <g transform="rotate(30 12 12)">
        <path fill="#cd2e3a" d="M7 12a5 5 0 0110 0z" />
        <path fill="#0047a0" d="M7 12a5 5 0 0010 0z" />
        <circle cx="9.5" cy="12" r="2.5" fill="#cd2e3a" />
        <circle cx="14.5" cy="12" r="2.5" fill="#0047a0" />
      </g>
      <path stroke="#111" strokeWidth="1.3" d="M4 8.5l2.5-3.7M5.7 9.6l2.4-3.6M17.5 4.8L20 8.5M4 15.5l2.5 3.7M17.5 19.2l2.5-3.7M15.9 18l2.4-3.6" />
    </>
  ),
  es: (
    <>
      <path fill="#c60b1e" d="M0 0h24v24H0z" />
      <path fill="#ffc400" d="M0 6h24v12H0z" />
      <path fill="#ad1519" d="M6 9.5h4v4a2 2 0 01-4 0z" />
    </>
  ),
  pt: (
    <>
      <path fill="#d91a1a" d="M0 0h24v24H0z" />
      <path fill="#0b6b3a" d="M0 0h9.5v24H0z" />
      <circle cx="9.5" cy="12" r="4.4" fill="#ffd91a" />
      <path fill="#fff" stroke="#d91a1a" strokeWidth="1" d="M7.7 9.8h3.6v2.7a1.8 1.8 0 01-3.6 0z" />
    </>
  ),
};

/** Drapeau rond de la langue d'une carte. */
export default function Flag({ lang }) {
  return (
    <svg className="flag" viewBox="0 0 24 24" role="img" aria-label={langName(lang)}>
      {FLAGS[lang]}
    </svg>
  );
}
