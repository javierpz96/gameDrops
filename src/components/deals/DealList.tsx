import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
} from "react-native";
import type { Deal } from "../../types";
import { DealCard } from "./DealCard";

interface DealListProps {
  deals: Deal[];
  loadingMore?: boolean;
  hasMore?: boolean;
  emptyMessage?: string;
  officialDollarVenta?: number;
  onLoadMore?: () => void;
  onRetry?: () => void;
}

export function DealList({
  deals,
  loadingMore = false,
  hasMore = false,
  emptyMessage = "No hay ofertas disponibles",
  officialDollarVenta,
  onLoadMore,
  onRetry,
}: DealListProps) {
  if (deals.length === 0) {
    return (
      <View className="flex-1 items-center justify-center gap-4 p-8">
        <Text className="text-center text-neutral-400">{emptyMessage}</Text>
        {onRetry && (
          <Pressable
            onPress={onRetry}
            className="rounded-lg bg-indigo-600 px-6 py-3 active:opacity-80"
          >
            <Text className="font-semibold text-white">Reintentar</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <FlatList
      data={deals}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <DealCard deal={item} officialDollarVenta={officialDollarVenta} />
      )}
      contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
      ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
      onEndReached={() => {
        if (hasMore && !loadingMore) {
          onLoadMore?.();
        }
      }}
      onEndReachedThreshold={0.3}
      ListFooterComponent={
        loadingMore ? (
          <View className="items-center py-6">
            <ActivityIndicator color="#6366f1" />
            <Text className="mt-2 text-xs text-neutral-500">
              Cargando más juegos...
            </Text>
          </View>
        ) : null
      }
    />
  );
}
