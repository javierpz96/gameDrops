import type { Deal } from "../../../types";
import type { PlatformProvider } from "../types";

export const gogProvider: PlatformProvider = {
  id: "gog",
  name: "GOG",

  async fetchDeals(): Promise<Deal[]> {
    // TODO: integrar GOG API
    return [];
  },
};
