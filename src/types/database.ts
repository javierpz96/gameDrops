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

export interface DealSyncMetadataRow {
  id: string;
  last_synced_at: string;
  deal_count: number;
}

export interface OfficialDollarRateRow {
  id: string;
  compra: number;
  venta: number;
  fecha_actualizacion: string;
  synced_at: string;
}
