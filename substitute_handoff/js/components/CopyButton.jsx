import { useState } from "react";
import { Check, Copy } from "lucide-react";

// Copies text to the clipboard and briefly shows "Copied".
export default function CopyButton({ text, label = "Copy" }) {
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
      className="dashboard-small-button"
      onClick={handleClick}
      aria-label={`${label} ${text}`}
    >
      {copied ? <Check size={15} /> : <Copy size={15} />}
      {copied ? "Copied" : label}
    </button>
  );
}
