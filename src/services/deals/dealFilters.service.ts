import type { Deal, DealFilter } from "../../types";
import {
  classifyFreePromotion,
  isTemporaryPromotion,
  type PromotionType,
} from "../../utils/freePromotions";
import { convertUsdToArsOfficial } from "../../utils/officialDollarPricing";
import { isCooperativeDeal } from "../../utils/steamGameModes";

const PRICE_TIER_LOW_ARS = 3000;
const PRICE_TIER_HIGH_ARS = 6000;
const FEATURED_MIN_REVIEWS = 500;
const FEATURED_MIN_RATING_PERCENT = 80;

const POSITIVE_REVIEW_LABELS = new Set([
  "Extremadamente positivo",
  "Muy positivo",
  "Mayormente positivo",
  "Positivo",
]);

export interface DealFilterOptions {
  officialDollarVenta?: number;
}

function getDealArsWithOfficialIva(
  deal: Deal,
  officialDollarVenta?: number,
): number | null {
  if (deal.salePrice <= 0 || deal.currency !== "USD" || !officialDollarVenta) {
    return null;
  }

  return convertUsdToArsOfficial(deal.salePrice, officialDollarVenta);
}

function isFreeCatalogDeal(deal: Deal): boolean {
  return deal.salePrice === 0 && (deal.originalPrice > 0 || !!deal.promotionType);
}

function getPromotionType(deal: Deal): PromotionType | undefined {
  if (deal.promotionType) return deal.promotionType;
  if (!isFreeCatalogDeal(deal)) return undefined;
  return classifyFreePromotion(deal.promotionLabel);
}

function getEffectiveDiscount(deal: Deal): number {
  return deal.catalogDiscountPercent ?? deal.discountPercent;
}

function isHighlyRatedDeal(deal: Deal): boolean {
  if ((deal.ratingPercent ?? 0) >= FEATURED_MIN_RATING_PERCENT) return true;
  return !!deal.reviewLabel && POSITIVE_REVIEW_LABELS.has(deal.reviewLabel);
}

export function matchesDealFilter(
  deal: Deal,
  filter: DealFilter,
  options: DealFilterOptions = {},
): boolean {
  if (filter === "giveaway") {
    const type = getPromotionType(deal);
    return isFreeCatalogDeal(deal) && type === "giveaway";
  }

  if (filter === "freeTrial") {
    const type = getPromotionType(deal);
    return isFreeCatalogDeal(deal) && !!type && isTemporaryPromotion(type);
  }

  if (isFreeCatalogDeal(deal)) return false;

  if (filter === "coop") {
    return (
      isCooperativeDeal(deal.categories ?? [], deal.gameModes) &&
      deal.salePrice > 0 &&
      deal.discountPercent > 0
    );
  }

  if (filter === "featured") {
    return (
      deal.salePrice > 0 &&
      (deal.reviewCount ?? 0) >= FEATURED_MIN_REVIEWS &&
      isHighlyRatedDeal(deal)
    );
  }

  if (filter === "under2000") {
    const arsPrice = getDealArsWithOfficialIva(deal, options.officialDollarVenta);
    return arsPrice !== null && arsPrice < PRICE_TIER_LOW_ARS;
  }

  if (filter === "under5000") {
    const arsPrice = getDealArsWithOfficialIva(deal, options.officialDollarVenta);
    return (
      arsPrice !== null &&
      arsPrice >= PRICE_TIER_LOW_ARS &&
      arsPrice < PRICE_TIER_HIGH_ARS
    );
  }

  if (filter === "80plus") {
    return deal.salePrice > 0 && getEffectiveDiscount(deal) >= 80;
  }

  return false;
}

export function getDealFilterEmptyMessage(filter: DealFilter): string {
  switch (filter) {
    case "featured":
      return "No hay ofertas destacadas de juegos muy valorados en el catálogo";
    case "80plus":
      return "No hay juegos con 80% de descuento o más en el catálogo";
    case "under5000":
      return "No hay juegos entre $3.000 y $6.000 (dólar oficial + IVA) en el catálogo";
    case "under2000":
      return "No hay juegos por menos de $3.000 (dólar oficial + IVA) en el catálogo";
    case "giveaway":
      return "No hay juegos gratis para reclamar en este momento";
    case "freeTrial":
      return "No hay juegos en prueba gratis en este momento";
    case "coop":
      return "No hay juegos cooperativos en oferta en el catálogo";
  }
}
