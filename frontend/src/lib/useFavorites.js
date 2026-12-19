import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "merotutor_favorites";

function readIds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function useFavorites() {
  const [ids, setIds] = useState(readIds);

  useEffect(() => {
    const sync = () => setIds(readIds());
    window.addEventListener("storage", sync);
    window.addEventListener("merotutor:favorites", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("merotutor:favorites", sync);
    };
  }, []);

  const toggle = useCallback((id) => {
    const key = String(id);
    setIds((prev) => {
      const next = prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("merotutor:favorites"));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const isFavorite = useCallback((id) => ids.includes(String(id)), [ids]);

  return { favoriteIds: ids, isFavorite, toggle };
}
