import type { Deal } from "../types";
import type { DealSortOption } from "../types/dealSort";

export function sortDealsByReviewCount(deals: Deal[]): Deal[] {
  return [...deals].sort(
    (a, b) => (b.reviewCount ?? 0) - (a.reviewCount ?? 0),
  );
}

export function getDealRelevanceScore(deal: Deal): number {
  const reviews = deal.reviewCount ?? 0;
  const dealRating = deal.dealRating ?? 0;
  const metacritic = deal.metacriticScore ?? 0;
  const rating = deal.ratingPercent ?? 0;

  return reviews + dealRating * 500 + metacritic * 100 + rating;
}

export function sortDealsByRelevance(deals: Deal[]): Deal[] {
  return [...deals].sort(
    (a, b) => getDealRelevanceScore(b) - getDealRelevanceScore(a),
  );
}

export function sortDeals(deals: Deal[], option: DealSortOption): Deal[] {
  const sorted = [...deals];

  switch (option) {
    case "relevance":
      return sortDealsByRelevance(sorted);
    case "name":
      return sorted.sort((a, b) =>
        a.game.title.localeCompare(b.game.title, "es", { sensitivity: "base" }),
      );
    case "priceAsc":
      return sorted.sort((a, b) => a.salePrice - b.salePrice);
    case "priceDesc":
      return sorted.sort((a, b) => b.salePrice - a.salePrice);
    case "reviewCount":
      return sortDealsByReviewCount(sorted);
    default:
      return sorted;
  }
}