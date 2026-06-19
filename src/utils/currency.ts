export function formatPrice(amount: number, currency = "USD"): string {
  if (currency === "ARS") {
    const parts = amount.toFixed(2).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return `ARS$ ${parts.join(",")}`;
  }

  const locale =
    currency === "USD"
      ? "en-US"
      : currency === "EUR"
        ? "es-ES"
        : undefined;

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(amount);
}
