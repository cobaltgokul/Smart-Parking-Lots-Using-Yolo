import { useCallback, useEffect, useRef, useState } from "react";

/** Loads data on mount and whenever `deps` change; `reload` refreshes without a loading flash. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  const latest = useRef(0);

  // The caller's deps decide when `load` changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    const run = ++latest.current;
    try {
      const data = await load();
      if (run === latest.current) setState({ data, error: null });
    } catch (e) {
      if (run === latest.current) setState((s) => ({ data: s.data, error: messageOf(e) }));
    }
  }, deps);

  useEffect(() => {
    setState({ data: null, error: null });
    void reload();
    return () => void latest.current++;
  }, [reload]);

  return { ...state, reload };
}

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");

/** Current time, refreshed often enough for countdowns shown in minutes. */
export function useNow(everyMs = 10_000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

export function useMedia(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const update = () => setMatches(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, [query]);
  return matches;
}
