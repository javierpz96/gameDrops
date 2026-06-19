import type { Deal } from "../../../types";
import type { PlatformProvider } from "../types";

export const epicProvider: PlatformProvider = {
  id: "epic",
  name: "Epic Games",

  async fetchDeals(): Promise<Deal[]> {
    // TODO: integrar Epic Games Store API
    return [];
  },
};
