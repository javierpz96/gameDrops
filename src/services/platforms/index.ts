import { epicProvider } from "./epic/epic.service";
import { gogProvider } from "./gog/gog.service";
import { steamProvider } from "./steam/steam.service";
import type { PlatformProvider } from "./types";

export type { PlatformProvider } from "./types";
export { steamProvider } from "./steam/steam.service";
export { epicProvider } from "./epic/epic.service";
export { gogProvider } from "./gog/gog.service";

export const platformProviders: PlatformProvider[] = [
  steamProvider,
  epicProvider,
  gogProvider,
];
