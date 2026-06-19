import type { Deal } from "../../types";
import type { DealRow } from "../../types/database";
import {
  classifyFreePromotion,
  type PromotionType,
} from "../../utils/freePromotions";

export function dealToRow(
  deal: Deal,
  sortOrder: number,
  syncedAt: string,
): DealRow {
  return {
    id: deal.id,
    game_id: deal.game.id,
    title: deal.game.title,
    image_url: deal.game.imageUrl ?? null,
    platform: deal.platform,
    original_price: deal.originalPrice,
    sale_price: deal.salePrice,
    discount_percent: deal.discountPercent,
    currency: deal.currency,
    store_url: deal.storeUrl,
    review_count: deal.reviewCount ?? null,
    rating_percent: deal.ratingPercent ?? null,
    review_label: deal.reviewLabel ?? null,
    game_modes: deal.gameModes ?? null,
    genres: deal.game.genres?.length ? deal.game.genres : null,
    categories: deal.categories?.length ? deal.categories : null,
    promotion_label: deal.promotionLabel ?? null,
    promotion_type: deal.promotionType ?? null,
    ends_at: deal.endsAt ?? null,
    catalog_discount_percent: deal.catalogDiscountPercent ?? null,
    sort_order: sortOrder,
    synced_at: syncedAt,
  };
}

export function rowToDeal(row: DealRow): Deal {
  const promotionType = (row.promotion_type as PromotionType | null) ?? undefined;

  return {
    id: row.id,
    game: {
      id: row.game_id,
      title: row.title,
      imageUrl: row.image_url ?? undefined,
      genres: row.genres ?? undefined,
    },
    platform: row.platform as Deal["platform"],
    originalPrice: Number(row.original_price),
    salePrice: Number(row.sale_price),
    discountPercent: row.discount_percent,
    currency: row.currency,
    storeUrl: row.store_url,
    reviewCount: row.review_count ?? undefined,
    ratingPercent: row.rating_percent ?? undefined,
    reviewLabel: row.review_label ?? undefined,
    gameModes: row.game_modes ?? undefined,
    categories: row.categories ?? undefined,
    promotionLabel: row.promotion_label ?? undefined,
    promotionType:
      promotionType ??
      (row.sale_price === 0
        ? classifyFreePromotion(row.promotion_label ?? undefined)
        : undefined),
    endsAt: row.ends_at ?? undefined,
    catalogDiscountPercent: row.catalog_discount_percent ?? undefined,
  };
}
