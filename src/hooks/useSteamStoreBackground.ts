import { useCallback, useEffect, useState } from "react";
import { AppState, Platform, type AppStateStatus } from "react-native";
import { fetchSteamStoreBackgroundImageUrl } from "../services/steam/steamStoreBackground.service";

export function useSteamStoreBackground() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setError(null);
    }

    try {
      const url = await fetchSteamStoreBackgroundImageUrl(Platform.OS !== "web");
      setImageUrl(url);
    } catch (err) {
      setImageUrl(null);
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo cargar el fondo de Steam",
      );
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function refresh(showLoading: boolean) {
      if (!active) return;
      await load(showLoading);
    }

    refresh(true);

    function handleAppStateChange(nextState: AppStateStatus) {
      if (nextState === "active") {
        refresh(false);
      }
    }

    const subscription = AppState.addEventListener("change", handleAppStateChange);

    return () => {
      active = false;
      subscription.remove();
    };
  }, [load]);

  return { imageUrl, loading, error, reload: () => load(true) };
}
