import "./global.css";
import { useState } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GameList, HomeScreen } from "./src/screens";
import type { DealFilter } from "./src/types";

type AppScreen =
  | { name: "home" }
  | { name: "gameList"; filter: DealFilter };

export default function App() {
  const [screen, setScreen] = useState<AppScreen>({ name: "home" });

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
