export type DealFilter =
  | "featured"
  | "80plus"
  | "under5000"
  | "under2000"
  | "giveaway"
  | "freeTrial"
  | "coop";

export const DEAL_FILTER_LABELS: Record<DealFilter, string> = {
  featured: "Ofertas destacadas",
  "80plus": "80% de descuento o más",
  under5000: "Menos de $6.000",
  under2000: "Más barato que un alfajor",
  giveaway: "Gratis para reclamar",
  freeTrial: "Prueba gratis",
  coop: "Cooperativos en oferta",
};
