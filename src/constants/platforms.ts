import type { Platform } from "../types";

export const PLATFORMS: Record<Platform["id"], Platform> = {
  steam: { id: "steam", name: "Steam", color: "#1b2838" },
  epic: { id: "epic", name: "Epic Games", color: "#2f2f2f" },
  gog: { id: "gog", name: "GOG", color: "#86328a" },
  xbox: { id: "xbox", name: "Xbox", color: "#107c10" },
  playstation: { id: "playstation", name: "PlayStation", color: "#003791" },
};
