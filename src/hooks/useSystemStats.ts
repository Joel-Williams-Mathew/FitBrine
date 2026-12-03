import { useEffect, useState } from "react";
import { repository } from "@/data";

/**
 * Public, aggregate-only Hunter count for the landing page.
 * Local mode counts accounts saved in this browser; Supabase mode counts
 * every registered profile through the `get_public_stats` RPC.
 */
export function useSystemStats() {
  const [hunters, setHunters] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const stats = await repository.getSystemStats();
        if (!active) return;
        setHunters(stats.hunters);
        setUnavailable(false);
      } catch {
        if (!active) return;
        setUnavailable(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();

    // Keep the census fresh when a visitor returns to the tab.
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  return { hunters, loading, unavailable };
}
