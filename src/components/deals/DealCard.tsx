import { Image, Linking, Pressable, Text, View } from "react-native";
import { PLATFORMS } from "../../constants/platforms";
import type { Deal } from "../../types";
import { formatPrice } from "../../utils/currency";
import { formatDealEndsAt } from "../../utils/date";
import { getPromotionTypeLabel } from "../../utils/freePromotions";
import { convertUsdToArsOfficial } from "../../utils/officialDollarPricing";
import { getDisplayGameModes } from "../../utils/steamGameModes";
import { formatReviewCount } from "../../utils/steamReviews";

interface DealCardProps {
  deal: Deal;
  officialDollarVenta?: number;
}

export function DealCard({ deal, officialDollarVenta }: DealCardProps) {
  const platform = PLATFORMS[deal.platform];
  const gameModes = getDisplayGameModes(deal.gameModes);
  const arsWithOfficialIva =
    deal.salePrice > 0 &&
    deal.currency === "USD" &&
    officialDollarVenta !== undefined
      ? convertUsdToArsOfficial(deal.salePrice, officialDollarVenta)
      : null;

  async function openStorePage() {
    if (!deal.storeUrl) return;

    try {
      const canOpen = await Linking.canOpenURL(deal.storeUrl);
      if (canOpen) {
        await Linking.openURL(deal.storeUrl);
      }
    } catch {
      // El enlace no pudo abrirse en este dispositivo.
    }
  }

  return (
    <Pressable
      onPress={openStorePage}
      className="overflow-hidden rounded-xl bg-neutral-900 active:opacity-80"
    >
      {deal.game.imageUrl && (
        <Image
          source={{ uri: deal.game.imageUrl }}
          className="h-32 w-full"
          resizeMode="cover"
        />
      )}
      <View className="p-4">
        <Text className="text-xl font-semibold text-white">{deal.game.title}</Text>

        {deal.salePrice === 0 && deal.promotionType ? (
          <Text className="mt-1 text-base font-medium text-amber-400">
            {deal.promotionLabel ?? getPromotionTypeLabel(deal.promotionType)}
          </Text>
        ) : deal.promotionLabel ? (
          <Text className="mt-1 text-base font-medium text-amber-400">
            {deal.promotionLabel}
          </Text>
        ) : null}

        {deal.endsAt ? (
          <Text className="mt-1 text-sm text-neutral-400">
            {formatDealEndsAt(deal.endsAt)}
          </Text>
        ) : null}

        {deal.reviewLabel ? (
          <Text className="mt-1 text-base font-medium text-sky-400">
            {deal.reviewLabel}
          </Text>
        ) : null}

        {deal.reviewCount !== undefined && deal.reviewCount > 0 ? (
          <Text className="mt-0.5 text-sm text-neutral-500">
            {formatReviewCount(deal.reviewCount)} valoraciones
          </Text>
        ) : null}

        {deal.game.genres && deal.game.genres.length > 0 ? (
          <Text className="mt-1 text-sm text-neutral-500">
            {deal.game.genres.join(" · ")}
          </Text>
        ) : null}

        {gameModes.length > 0 ? (
          <View className="mt-1.5 flex-row flex-wrap gap-1.5">
            {gameModes.map((mode) => (
              <View
                key={mode}
                className="rounded-full bg-neutral-700 px-2.5 py-1"
              >
                <Text className="text-sm text-neutral-200">{mode}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <Text className="mt-2 text-base text-neutral-500">{platform.name}</Text>

        <View className="mt-2">
          <View className="flex-row flex-wrap items-center gap-2">
            {deal.salePrice === 0 ? (
              <>
                {deal.originalPrice > 0 ? (
                  <Text className="text-base text-neutral-500 line-through">
                    {formatPrice(deal.originalPrice, deal.currency)}
                  </Text>
                ) : null}
                <Text className="text-base font-bold text-amber-400">Gratis</Text>
                {deal.discountPercent > 0 ? (
                  <Text className="rounded bg-amber-500/20 px-2 py-0.5 text-sm text-amber-400">
                    -{deal.discountPercent}%
                  </Text>
                ) : null}
              </>
            ) : (
              <>
                <Text className="text-base text-neutral-500 line-through">
                  {formatPrice(deal.originalPrice, deal.currency)}
                </Text>
                <Text className="text-base font-bold text-green-400">
                  {formatPrice(deal.salePrice, deal.currency)}
                </Text>
                <Text className="rounded bg-green-500/20 px-2 py-0.5 text-sm text-green-400">
                  -{deal.discountPercent}%
                </Text>
              </>
            )}
          </View>
          {arsWithOfficialIva !== null ? (
            <Text className="mt-1.5 text-sm text-neutral-300">
              DOLAR OFICIAL + IVA 21%:{" "}
              <Text className="font-semibold text-sky-300">
                {formatPrice(arsWithOfficialIva, "ARS")}
              </Text>
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}
