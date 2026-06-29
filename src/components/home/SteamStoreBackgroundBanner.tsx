import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";

interface SteamStoreBackgroundBannerProps {
  imageUrl: string | null;
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function SteamStoreBackgroundBanner({
  imageUrl,
  loading,
  error,
  onRetry,
}: SteamStoreBackgroundBannerProps) {
  if (loading) {
    return (
      <View
        className="items-center justify-center overflow-hidden rounded-2xl bg-neutral-800"
        style={{ height: 180 }}
      >
        <ActivityIndicator color="#66c0f4" />
      </View>
    );
  }

  if (error) {
    return (
      <View className="overflow-hidden rounded-2xl bg-neutral-800 p-5">
        <Text className="text-sm text-red-400">{error}</Text>
        {onRetry ? (
          <Pressable onPress={onRetry} className="mt-2 active:opacity-70">
            <Text className="text-sm font-medium text-sky-400">Reintentar</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (!imageUrl) return null;

  return (
    <View className="overflow-hidden rounded-2xl bg-neutral-800">
      <Image
        source={{ uri: imageUrl }}
        style={{ width: "100%", height: 180 }}
        resizeMode="cover"
      />
    </View>
  );
}
