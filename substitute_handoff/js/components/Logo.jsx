import { Link } from "react-router-dom";

// The Substitute Handoff mark: two logbook pages on a pine tile.  The front
// page (folded corner, ruled lines) is slid forward from the one behind it,
// as if being handed over.  Reads as "a page of notes" even at 16px.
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
        d="M7.5 10.5h10v14h-10z"
        fill="none"
        stroke="#fbfaf6"
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 7h8.5l4.5 4.5V25h-13z"
        fill="var(--accent)"
        stroke="#fbfaf6"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M20 7v4.5h4.5"
        fill="none"
        stroke="#fbfaf6"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 15.5h6.5M14.5 19h6.5M14.5 22.5h4"
        stroke="#fbfaf6"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Brand({ to = "/" }) {
  return (
    <Link className="brand" to={to} aria-label="Substitute Handoff home">
      <LogoMark />
      <span className="brand-name">Substitute Handoff</span>
    </Link>
  );
}
