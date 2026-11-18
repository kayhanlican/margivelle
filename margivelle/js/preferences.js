// Appearance and accessibility preferences.
//
// They are applied as attributes on <html> (see static/css/tokens.css).
// The inline script in static/index.html applies the stored copy before the
// first paint, so a dark page never flashes white.  For signed-in users the
// server copy wins: SignedIn applies it after loading the account, and it is
// cached here for the next page load.  Guests keep theirs in this browser.

const STORAGE_KEY = "margivelle-preferences";

const DEFAULT_PREFERENCES = {
  theme: "system",
  text_size: "default",
  contrast: "standard",
  motion: "system",
};

const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

export function readStoredPreferences() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    return { ...DEFAULT_PREFERENCES, ...stored };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

// Set the <html> attributes for these preferences and remember them.
export function applyPreferences(preferences) {
  const prefs = { ...DEFAULT_PREFERENCES, ...preferences };
  const root = document.documentElement;
  const dark =
    prefs.theme === "dark" || (prefs.theme === "system" && darkQuery.matches);
  const reduced =
    prefs.motion === "reduced" ||
    (prefs.motion === "system" && reducedQuery.matches);
  root.dataset.theme = dark ? "dark" : "light";
  root.dataset.contrast = prefs.contrast;
  root.dataset.textSize = prefs.text_size;
  root.dataset.motion = reduced ? "reduced" : "standard";
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Private browsing: preferences still apply for this page.
  }
}

// Follow the operating system when the user chose "System".
export function watchSystemPreferences() {
  const reapply = () => applyPreferences(readStoredPreferences());
  darkQuery.addEventListener("change", reapply);
  reducedQuery.addEventListener("change", reapply);
}
