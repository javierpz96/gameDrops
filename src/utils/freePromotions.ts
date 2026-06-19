export type PromotionType = "giveaway" | "free_weekend" | "limited_trial";

export function classifyFreePromotion(
  promotionLabel?: string,
): PromotionType {
  if (!promotionLabel) return "giveaway";

  if (/fin de semana|finde gratis/i.test(promotionLabel)) {
    return "free_weekend";
  }

  if (/tiempo limitado|juega gratis/i.test(promotionLabel)) {
    return "limited_trial";
  }

  return "giveaway";
}

export function isTemporaryPromotion(type: PromotionType): boolean {
  return type === "free_weekend" || type === "limited_trial";
}

export function getPromotionTypeLabel(type: PromotionType): string {
  switch (type) {
    case "free_weekend":
      return "Fin de semana gratis";
    case "limited_trial":
      return "Prueba gratis";
    default:
      return "Gratis para reclamar";
  }
}
