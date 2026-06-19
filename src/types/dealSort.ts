export type DealSortOption =
  | "relevance"
  | "name"
  | "priceAsc"
  | "priceDesc"
  | "reviewCount";

export const DEAL_SORT_LABELS: Record<DealSortOption, string> = {
  relevance: "Relevancia",
  name: "Nombre",
  priceAsc: "Precio más bajo",
  priceDesc: "Precio más alto",
  reviewCount: "Cantidad de reseñas",
};

export const DEAL_SORT_OPTIONS: DealSortOption[] = [
  "relevance",
  "name",
  "priceAsc",
  "priceDesc",
  "reviewCount",
];
