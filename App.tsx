import "./global.css";
import { useEffect, useState } from "react";
import { BackHandler } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GameList, HomeScreen } from "./src/screens";
import type { DealFilter } from "./src/types";

type AppScreen =
  | { name: "home" }
  | { name: "gameList"; filter: DealFilter };

export default function App() {
  const [screen, setScreen] = useState<AppScreen>({ name: "home" });

  useEffect(() => {
    if (screen.name !== "gameList") return;

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setScreen({ name: "home" });
        return true;
      },
    );

    return () => subscription.remove();
  }, [screen.name]);

  return (
    <SafeAreaProvider>
      {screen.name === "home" ? (
        <HomeScreen
          onOpenGameList={(filter) => setScreen({ name: "gameList", filter })}
        />
      ) : (
        <GameList
          filter={screen.filter}
          onBack={() => setScreen({ name: "home" })}
        />
      )}
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
