import { useEffect, useState } from "react";

export function useDeadlineClock(deadlines: readonly string[]) {
  const [now, setNow] = useState(Date.now);
  const next = deadlines.reduce((earliest, value) => {
    const instant = Date.parse(value);
    return instant > now ? Math.min(earliest, instant) : earliest;
  }, Infinity);
  useEffect(() => {
    const sync = () => setNow(Date.now());
    const timer = Number.isFinite(next)
      ? window.setTimeout(
          sync,
          Math.min(2_147_483_647, Math.max(0, next - Date.now())),
        )
      : undefined;
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [next, now]);
  return now;
}
