import { Link } from "react-router-dom";

// The Margivelle mark: an emerald wax seal pressed with a gilded "M" and a
// laurel, like the seal on a letter handed from one teacher to the next.
// One file (static/img/seal.svg) serves the app, the favicon, and the README.
export function LogoMark({ size = 52 }) {
  return (
    <img
      className="brand-mark"
      src="/static/img/seal.svg"
      width={size}
      height={size}
      alt=""
      draggable="false"
    />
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
