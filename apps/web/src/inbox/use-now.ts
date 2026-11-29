import { useEffect, useState } from 'react';

/** The current time, updated every minute, so "Hoje" and "14:32" stay right while the inbox is open. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
