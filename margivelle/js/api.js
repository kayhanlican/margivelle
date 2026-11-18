import { useCallback, useEffect, useState } from "react";

// Fired when a change is refused because the session ended; SignedIn answers
// it with a log-in dialog so nothing typed on the page is lost.
export const SESSION_EXPIRED_EVENT = "margivelle:session-expired";

// Returns the path to come back to after logging in, or "" if it is not a
// path on this site (so ?next= cannot send anyone elsewhere).
export function safeNextPath(value) {
  return typeof value === "string" && /^\/(?![/\\])/.test(value) ? value : "";
}

// apiRequest() is the only place the frontend calls fetch().
//
// It sends JSON, returns the parsed JSON response (null for 204), and throws
// an Error with the server's message on failure.  A 401 means the session is
// missing or expired.  Loading a page then goes to the login page and comes
// back afterwards; a change (POST, PATCH, DELETE) keeps the page as it is and
// asks the user to log in again, so unsaved work survives.  (A failed login
// is 403, so the login page can show its own error.)
export async function apiRequest(path, { method = "GET", body } = {}) {
  const options = { method, credentials: "same-origin" };
  if (body instanceof FormData) {
    options.body = body; // the browser sets the multipart boundary
  } else if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error("Unable to connect to the server. Please try again.");
  }

  if (response.status === 401) {
    if (method === "GET") {
      const here = window.location.pathname + window.location.search;
      window.location.assign(`/login?next=${encodeURIComponent(here)}`);
      throw new Error("Please log in.");
    }
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    throw new Error("Your session expired. Log in again, then save.");
  }
  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      data?.message || `Something went wrong (${response.status}).`,
    );
  }
  return data;
}

// useApiData() loads a GET endpoint and returns {data, error, reload,
// setData}.  setData replaces the data with a server response the caller
// already has (for example, the user returned by a settings change).
// data is null until the first response arrives.  After a change, pages call
// reload() so the server stays the single source of truth; data keeps its
// previous value while reloading.
export function useApiData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let ignore = false;
    apiRequest(path)
      .then((result) => {
        if (!ignore) {
          setData(result);
          setError("");
        }
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { data, error, reload, setData };
}
