import type { Deal } from "../../types";
import type { PlatformId } from "../../types";

export interface PlatformProvider {
  id: PlatformId;
  name: string;
  fetchDeals(): Promise<Deal[]>;
}
