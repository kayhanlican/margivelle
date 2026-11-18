import { useState } from "react";
import { Check, Copy } from "lucide-react";

// Copies text to the clipboard and confirms with "Copied" for two seconds.
export default function CopyButton({ text, label = "Copy", size = "sm" }) {
  const [copied, setCopied] = useState(false);

  async function handleClick() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      className={`btn btn--secondary btn--${size}`}
      onClick={handleClick}
      aria-label={copied ? "Copied" : `${label} ${text}`}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
