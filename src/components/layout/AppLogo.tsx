import { Image, ImageStyle, StyleProp } from "react-native";

const APP_LOGO = require("../../../assets/images/app-logo-1.png");

interface AppLogoProps {
  height?: number;
  style?: StyleProp<ImageStyle>;
}

export function AppLogo({ height = 32, style }: AppLogoProps) {
  return (
    <Image
      source={APP_LOGO}
      style={[{ height, width: height * 3.5, alignSelf: "flex-start" }, style]}
      resizeMode="contain"
    />
  );
}
