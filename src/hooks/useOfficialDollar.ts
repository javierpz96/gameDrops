import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import {
  fetchOfficialDollarRate,
  getOfficialDollarSyncMetadata,
} from "../services/supabase/dolar.repository";
import type { OfficialDollarRate } from "../types/dollar";

export function useOfficialDollar() {
  const [rate, setRate] = useState<OfficialDollarRate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const lastSyncedAtRef = useRef<string | null>(null);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setError(null);
    }

    try {
      const data = await fetchOfficialDollarRate();
      setRate(data);

      const metadata = await getOfficialDollarSyncMetadata().catch(() => null);
      lastSyncedAtRef.current = metadata?.synced_at ?? null;
    } catch (err) {
      setRate(null);
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo cargar el dólar oficial",
      );
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function refreshIfStale(showLoading: boolean) {
      if (!active) return;
      await load(showLoading);
    }

    refreshIfStale(true);

    const metadataInterval = setInterval(async () => {
      try {
        const metadata = await getOfficialDollarSyncMetadata();
        const nextSyncedAt = metadata?.synced_at ?? null;
        if (nextSyncedAt && nextSyncedAt !== lastSyncedAtRef.current) {
          lastSyncedAtRef.current = nextSyncedAt;
          await refreshIfStale(false);
        }
      } catch {
        // Ignorar errores de refresco en segundo plano.
      }
    }, 60_000);

    function handleAppStateChange(nextState: AppStateStatus) {
      if (nextState === "active") {
        refreshIfStale(false);
      }
    }

    const subscription = AppState.addEventListener("change", handleAppStateChange);

    return () => {
      active = false;
      clearInterval(metadataInterval);
      subscription.remove();
    };
  }, [load]);

  return { rate, loading, error, reload: () => load(true) };
}
