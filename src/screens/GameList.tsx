import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { DealList } from "../components/deals/DealList";
import { DealSortButton } from "../components/deals/DealSortButton";
import { AppLogo } from "../components/layout/AppLogo";
import { Screen } from "../components/layout/Screen";
import { useDeals } from "../hooks/useDeals";
import { useOfficialDollar } from "../hooks/useOfficialDollar";
import { DEAL_FILTER_LABELS, type DealFilter } from "../types";
import type { DealSortOption } from "../types/dealSort";
import { getDealFilterEmptyMessage } from "../services/deals/dealFilters.service";
import { sortDeals } from "../utils/dealSort";

interface GameListProps {
  filter: DealFilter;
  onBack?: () => void;
}

export function GameList({ filter, onBack }: GameListProps) {
  const { deals, loading, loadingMore, error, hasMore, reload, loadMore } =
    useDeals(filter);
  const { rate: officialDollarRate } = useOfficialDollar();
  const [sortOption, setSortOption] = useState<DealSortOption>(
    filter === "featured" ? "reviewCount" : "relevance",
  );

  useEffect(() => {
    setSortOption(filter === "featured" ? "reviewCount" : "relevance");
  }, [filter]);

  const sortedDeals = useMemo(
    () => sortDeals(deals, sortOption),
    [deals, sortOption],
  );

  return (
    <Screen>
      <View className="border-b border-neutral-800 px-4 py-3">
        <View className="flex-row items-center">
          <View className="h-10 w-10">
            {onBack ? (
              <Pressable
                onPress={onBack}
                className="h-10 w-10 items-center justify-center rounded-full bg-white active:opacity-70"
              >
                <Text
                  className="text-black"
                  style={{
                    fontSize: 28,
                    lineHeight: 28,
                    fontWeight: "300",
                    includeFontPadding: false,
                    textAlignVertical: "center",
                  }}
                >
                  ‹
                </Text>
              </Pressable>
            ) : null}
          </View>
          <View className="flex-1 items-center">
            <AppLogo style={{ alignSelf: "center" }} />
            <Text className="mt-0 text-center text-sm text-neutral-400">
              {DEAL_FILTER_LABELS[filter]} · {sortedDeals.length} juegos
            </Text>
          </View>
          <View className="h-10 w-10 items-center justify-center">
            <DealSortButton value={sortOption} onChange={setSortOption} />
          </View>
        </View>
      </View>

      {loading && (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#6366f1" size="large" />
          <Text className="mt-3 text-neutral-400">Cargando ofertas...</Text>
        </View>
      )}

      {!loading && error && (
        <View className="flex-1 items-center justify-center gap-4 p-8">
          <Text className="text-center text-red-400">{error}</Text>
          <Pressable
            onPress={reload}
            className="rounded-lg bg-indigo-600 px-6 py-3 active:opacity-80"
          >
            <Text className="font-semibold text-white">Reintentar</Text>
          </Pressable>
        </View>
      )}

      {!loading && !error && (
        <View className="flex-1">
          <DealList
            deals={sortedDeals}
            loadingMore={loadingMore}
            hasMore={hasMore}
            officialDollarVenta={officialDollarRate?.venta}
            onLoadMore={loadMore}
            emptyMessage={getDealFilterEmptyMessage(filter)}
            onRetry={reload}
          />
        </View>
      )}
    </Screen>
  );
}
