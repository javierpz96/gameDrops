import { SafeAreaView } from "react-native-safe-area-context";
import type { ReactNode } from "react";

interface ScreenProps {
  children: ReactNode;
}

export function Screen({ children }: ScreenProps) {
  return (
    <SafeAreaView className="flex-1 bg-neutral-950">{children}</SafeAreaView>
  );
}
