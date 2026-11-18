import { apiRequest } from "./api.js";
import { applyPreferences } from "./preferences.js";

// Save account settings.  Appearance changes are applied immediately and
// rolled back if the server refuses them.  Returns the updated user.
export async function saveSettings(user, changes) {
  const previous = user.preferences;
  applyPreferences({ ...previous, ...changes });
  try {
    const updated = await apiRequest("/api/v1/accounts/me/settings", {
      method: "PATCH",
      body: changes,
    });
    applyPreferences(updated.preferences);
    return updated;
  } catch (err) {
    applyPreferences(previous);
    throw err;
  }
}
