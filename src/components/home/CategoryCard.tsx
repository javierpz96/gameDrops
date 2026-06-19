import {
  Image,
  ImageSourcePropType,
  Pressable,
  Text,
  View,
} from "react-native";

interface CategoryCardProps {
  title: string;
  subtitle?: string;
  accentColor: string;
  image?: ImageSourcePropType;
  onPress?: () => void;
  disabled?: boolean;
}

export function CategoryCard({
  title,
  subtitle,
  accentColor,
  image,
  onPress,
  disabled = false,
}: CategoryCardProps) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      className={`overflow-hidden rounded-2xl bg-neutral-800 ${
        disabled ? "opacity-60" : "active:opacity-80"
      }`}
    >
      {image && (
        <Image
          source={image}
          style={{ width: "100%", height: 144 }}
          resizeMode="cover"
        />
      )}
      <View
        className="h-1.5 w-full"
        style={{ backgroundColor: accentColor }}
      />
      <View className="p-5">
        <Text className="text-xl font-bold text-white">{title}</Text>
        {subtitle && (
          <Text className="mt-1 text-sm text-neutral-400">{subtitle}</Text>
        )}
      </View>
    </Pressable>
  );
}
