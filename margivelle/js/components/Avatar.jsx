// A person's photo, or their initials on an ink tile when there is none.
export function initials(fullname) {
  return fullname
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export default function Avatar({ fullname, url, size = "md" }) {
  if (url) {
    return (
      <img
        className={`avatar avatar--${size} avatar--photo`}
        src={url}
        alt=""
      />
    );
  }
  return (
    <span className={`avatar avatar--${size}`} aria-hidden="true">
      {initials(fullname)}
    </span>
  );
}
