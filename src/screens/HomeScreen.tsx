import { ImageSourcePropType, ScrollView, Text, View } from "react-native";
import { CategoryCard } from "../components/home/CategoryCard";
import { OfficialDollarCard } from "../components/home/OfficialDollarCard";
import { SteamStoreBackgroundBanner } from "../components/home/SteamStoreBackgroundBanner";
import { AppLogo } from "../components/layout/AppLogo";
import { Screen } from "../components/layout/Screen";
import { useOfficialDollar } from "../hooks/useOfficialDollar";
import { useSteamStoreBackground } from "../hooks/useSteamStoreBackground";
import type { DealFilter } from "../types";

const IMAGE_FEATURED = require("../../assets/images/Destacadas.png");
const IMAGE_80_PLUS = require("../../assets/images/MayorQue80.png");
const IMAGE_UNDER_5000 = require("../../assets/images/MenosQue5000.png");
const IMAGE_UNDER_2000 = require("../../assets/images/MenosQue2000.png");
const IMAGE_COOP = require("../../assets/images/Cooperative.png");
const IMAGE_GIVEAWAY = require("../../assets/images/juegoGratis.png");

interface HomeScreenProps {
  onOpenGameList?: (filter: DealFilter) => void;
}

const HOME_CATEGORIES: {
  filter: DealFilter;
  title: string;
  subtitle: string;
  accentColor: string;
  image: ImageSourcePropType;
}[] = [
  {
    filter: "featured",
    title: "Ofertas destacadas",
    subtitle: "Las mejores ofertas de los juegos más valorados",
    accentColor: "#eab308",
    image: IMAGE_FEATURED,
  },
  {
    filter: "80plus",
    title: "80% de descuento",
    subtitle: "Solo juegos con 80% o más de descuento",
    accentColor: "#22c55e",
    image: IMAGE_80_PLUS,
  },
  {
    filter: "under5000",
    title: "Menos de $6.000",
    subtitle: "Ofertas entre $3.000 y $6.000 (dólar oficial + IVA)",
    accentColor: "#3b82f6",
    image: IMAGE_UNDER_5000,
  },
  {
    filter: "under2000",
    title: "Más barato que un alfajor",
    subtitle: "Ofertas con precio final menor a $3.000 (dólar oficial + IVA)",
    accentColor: "#a855f7",
    image: IMAGE_UNDER_2000,
  },
  {
    filter: "coop",
    title: "Cooperativos en oferta",
    subtitle: "Juegos con Cooperativo o Cooperativo en línea en oferta",
    accentColor: "#ec4899",
    image: IMAGE_COOP,
  },
  {
    filter: "giveaway",
    title: "Gratis para reclamar",
    subtitle: "Juegos que antes eran pagos y ahora podés agregar gratis",
    accentColor: "#f59e0b",
    image: IMAGE_GIVEAWAY,
  },
];

export function HomeScreen({ onOpenGameList }: HomeScreenProps) {
  const {
    rate: officialDollarRate,
    loading: dollarLoading,
    error: dollarError,
    reload: reloadDollarRate,
  } = useOfficialDollar();
  const {
    imageUrl: steamBackgroundUrl,
    loading: steamBackgroundLoading,
    error: steamBackgroundError,
    reload: reloadSteamBackground,
  } = useSteamStoreBackground();

  return (
    <Screen>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="border-b border-neutral-800 px-4 py-3">
          <AppLogo />
          <Text className="mt-0 text-sm text-neutral-400">
            Encuentra las mejores ofertas
          </Text>
        </View>

        <View className="mx-6 gap-4 p-4">
          <SteamStoreBackgroundBanner
            imageUrl={steamBackgroundUrl}
            loading={steamBackgroundLoading}
            error={steamBackgroundError}
            onRetry={reloadSteamBackground}
          />

          <OfficialDollarCard
            rate={officialDollarRate}
            loading={dollarLoading}
            error={dollarError}
            onRetry={reloadDollarRate}
          />

          {HOME_CATEGORIES.map((category) => (
            <CategoryCard
              key={category.filter}
              title={category.title}
              subtitle={category.subtitle}
              accentColor={category.accentColor}
              image={category.image}
              onPress={() => onOpenGameList?.(category.filter)}
            />
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}
