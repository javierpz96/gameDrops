import { ActivityIndicator, Pressable, Text, View } from "react-native";
import type { OfficialDollarRate } from "../../types/dollar";
import { formatPrice } from "../../utils/currency";
import { getOfficialDollarWithIva } from "../../utils/officialDollarPricing";

interface OfficialDollarCardProps {
  rate: OfficialDollarRate | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}

function formatUpdateLabel(isoDate: string): string {
  const updatedAt = new Date(isoDate);
  if (Number.isNaN(updatedAt.getTime())) return "Precio de hoy";

  const today = new Date();
  const isToday = updatedAt.toDateString() === today.toDateString();
  const time = updatedAt.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (isToday) return `Precio de hoy · actualizado a las ${time}`;

  const date = updatedAt.toLocaleDateString("es-AR", {
    day: "numeric",
    month: "long",
  });

  return `Actualizado el ${date} a las ${time}`;
}

export function OfficialDollarCard({
  rate,
  loading,
  error,
  onRetry,
}: OfficialDollarCardProps) {
  return (
    <View className="overflow-hidden rounded-2xl bg-neutral-800">
      <View className="h-1.5 w-full bg-sky-500" />
      <View className="p-5">
        <Text className="text-xl font-bold text-white">Dólar oficial</Text>

        {loading ? (
          <View className="mt-3 items-start">
            <ActivityIndicator color="#38bdf8" />
          </View>
        ) : error ? (
          <View className="mt-2">
            <Text className="text-sm text-red-400">{error}</Text>
            {onRetry ? (
              <Pressable onPress={onRetry} className="mt-2 active:opacity-70">
                <Text className="text-sm font-medium text-sky-400">Reintentar</Text>
              </Pressable>
            ) : null}
          </View>
        ) : rate ? (
          <>
            <Text className="mt-3 text-2xl font-semibold text-white">
              {formatPrice(rate.venta, "ARS")}
            </Text>
            <Text className="mt-2 text-base text-neutral-200">
              DOLAR OFICIAL + IVA 21%:{" "}
              <Text className="font-semibold text-white">
                {formatPrice(getOfficialDollarWithIva(rate.venta), "ARS")}
              </Text>
            </Text>
            <Text className="mt-2 text-sm text-neutral-400">
              {formatUpdateLabel(rate.fechaActualizacion)}
            </Text>
          </>
        ) : null}
      </View>
    </View>
  );
}
