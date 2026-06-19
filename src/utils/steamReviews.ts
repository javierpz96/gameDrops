const REVIEW_LABELS_ES: Record<string, string> = {
  "Overwhelmingly Positive": "Extremadamente positivo",
  "Very Positive": "Muy positivo",
  "Mostly Positive": "Mayormente positivo",
  Positive: "Positivo",
  Mixed: "Mixto",
  "Mostly Negative": "Mayormente negativo",
  Negative: "Negativo",
  "Overwhelmingly Negative": "Extremadamente negativo",
};

export interface SteamReviewSummary {
  reviewLabel: string;
  reviewCount: number;
  ratingPercent: number;
}

export function translateReviewLabel(label: string): string {
  return REVIEW_LABELS_ES[label] ?? label;
}

export async function fetchSteamReviewSummary(
  appId: string,
): Promise<SteamReviewSummary | null> {
  try {
    const response = await fetch(
      `https://store.steampowered.com/appreviews/${appId}` +
        "?json=1&language=spanish&num_per_page=0&filter=summary&purchase_type=all",
    );

    if (!response.ok) return null;

    const data = (await response.json()) as {
      query_summary?: {
        review_score_desc?: string;
        total_reviews?: number;
        total_positive?: number;
      };
    };

    const summary = data.query_summary;
    if (!summary?.review_score_desc || !summary.total_reviews) return null;

    const total = summary.total_reviews;
    const positive = summary.total_positive ?? 0;
    const ratingPercent = total > 0 ? Math.round((positive / total) * 100) : 0;

    return {
      reviewLabel: translateReviewLabel(summary.review_score_desc),
      reviewCount: total,
      ratingPercent,
    };
  } catch {
    return null;
  }
}

export function formatReviewCount(count: number): string {
  return count.toLocaleString("es-AR");
}
