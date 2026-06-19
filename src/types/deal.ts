import type { Game } from "./game";
import type { PlatformId } from "./platform";
import type { PromotionType } from "../utils/freePromotions";

export interface Deal {
  id: string;
  game: Game;
  platform: PlatformId;
  originalPrice: number;
  salePrice: number;
  discountPercent: number;
  currency: string;
  storeUrl: string;
  endsAt?: string;
  reviewCount?: number;
  ratingPercent?: number;
  metacriticScore?: number;
  dealRating?: number;
  catalogDiscountPercent?: number;
  reviewLabel?: string;
  gameModes?: string;
  categories?: string[];
  promotionLabel?: string;
  promotionType?: PromotionType;
}
