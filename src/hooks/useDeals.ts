import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { getDealFilterEmptyMessage } from "../services/deals/dealFilters.service";
import { fetchOfficialDollarRate, getOfficialDollarSyncMetadata } from "../services/supabase/dolar.repository";
import {
  fetchDealsFromSupabase,
  getCatalogSyncMetadata,
} from "../services/supabase/deals.repository";
import type { Deal, DealFilter } from "../types";

export function useDeals(filter: DealFilter) {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const lastSyncedAtRef = useRef<string | null>(null);
  const lastDollarSyncedAtRef = useRef<string | null>(null);

  const reload = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadDeals(showLoading: boolean) {
      if (showLoading) {
        setLoading(true);
        setError(null);
      }

      try {
        const dollarRate = await fetchOfficialDollarRate().catch(() => null);
        const filterOptions = { officialDollarVenta: dollarRate?.venta };
        const freshDeals = await fetchDealsFromSupabase(filter, filterOptions);

        if (!active) return;

        setDeals(freshDeals);
        if (freshDeals.length === 0) {
          setError(getDealFilterEmptyMessage(filter));
        } else {
          setError(null);
        }

        const metadata = await getCatalogSyncMetadata();
        lastSyncedAtRef.current = metadata?.last_synced_at ?? null;

        const dollarMetadata = await getOfficialDollarSyncMetadata().catch(() => null);
        lastDollarSyncedAtRef.current = dollarMetadata?.synced_at ?? null;
      } catch (err) {
        if (!active) return;
        setDeals([]);
        setError(err instanceof Error ? err.message : "Error desconocido");
      } finally {
        if (active && showLoading) setLoading(false);
      }
    }

    loadDeals(true);

    const metadataInterval = setInterval(async () => {
      try {
        let shouldReload = false;

        const metadata = await getCatalogSyncMetadata();
        const nextSyncedAt = metadata?.last_synced_at ?? null;
        if (nextSyncedAt && nextSyncedAt !== lastSyncedAtRef.current) {
          lastSyncedAtRef.current = nextSyncedAt;
          shouldReload = true;
        }

        const dollarMetadata = await getOfficialDollarSyncMetadata().catch(() => null);
        const nextDollarSyncedAt = dollarMetadata?.synced_at ?? null;
        if (nextDollarSyncedAt && nextDollarSyncedAt !== lastDollarSyncedAtRef.current) {
          lastDollarSyncedAtRef.current = nextDollarSyncedAt;
          shouldReload = true;
        }

        if (shouldReload) {
          await loadDeals(false);
        }
      } catch {
        // Ignorar errores de refresco en segundo plano.
      }
    }, 60_000);

    function handleAppStateChange(nextState: AppStateStatus) {
      if (nextState === "active") {
        loadDeals(false);
      }
    }

    const subscription = AppState.addEventListener("change", handleAppStateChange);

    return () => {
      active = false;
      clearInterval(metadataInterval);
      subscription.remove();
    };
  }, [filter, reloadKey]);

  return {
    deals,
    loading,
    loadingMore: false,
    error,
    hasMore: false,
    reload,
    loadMore: () => undefined,
  };
}
