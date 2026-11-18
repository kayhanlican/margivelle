import { Link } from "react-router-dom";

// The Margivelle mark: a hand-written "m" on a pine tile, underlined with an
// amber pen stroke, like a note left in the margin of a book.  Two strokes,
// so it stays legible at 16px.
export function LogoMark({ size = 30 }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path
        d="M7.6 19.4C8.5 15.6 9.6 12.8 11 12.8c1.4 0 1.5 2.2 1.2 6.6.8-4.2 1.9-6.6 3.3-6.6s1.5 2.4 1.2 6.6c.8-4.2 1.9-6.6 3.3-6.6 1.4 0 1.4 2.8 1.1 5.2-.2 1.9.9 2.4 2.6 1.4"
        fill="none"
        stroke="#fbfaf6"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.2 23.6c5.5-1.4 11.6-1.6 17.6-.3"
        fill="none"
        stroke="#e3a94f"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Brand({ to = "/" }) {
  return (
    <Link className="brand" to={to} aria-label="Margivelle home">
      <LogoMark />
      <span className="brand-name">Margivelle</span>
    </Link>
  );
}
