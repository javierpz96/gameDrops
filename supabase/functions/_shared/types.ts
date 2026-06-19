export type PromotionType = "giveaway" | "free_weekend" | "limited_trial";

export interface Deal {
  id: string;
  game: {
    id: string;
    title: string;
    imageUrl?: string;
    genres?: string[];
  };
  platform: "steam";
  originalPrice: number;
  salePrice: number;
  discountPercent: number;
  currency: string;
  storeUrl: string;
  endsAt?: string;
  reviewCount?: number;
  ratingPercent?: number;
  catalogDiscountPercent?: number;
  reviewLabel?: string;
  gameModes?: string;
  categories?: string[];
  promotionLabel?: string;
  promotionType?: PromotionType;
}

export interface DealRow {
  id: string;
  game_id: string;
  title: string;
  image_url: string | null;
  platform: string;
  original_price: number;
  sale_price: number;
  discount_percent: number;
  currency: string;
  store_url: string;
  review_count: number | null;
  rating_percent: number | null;
  review_label: string | null;
  game_modes: string | null;
  genres: string[] | null;
  categories: string[] | null;
  promotion_label: string | null;
  promotion_type: string | null;
  ends_at: string | null;
  catalog_discount_percent: number | null;
  sort_order: number;
  synced_at: string;
}
