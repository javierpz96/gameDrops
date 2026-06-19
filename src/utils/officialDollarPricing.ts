const OFFICIAL_IVA_MULTIPLIER = 1.21;

export function convertUsdToArsOfficial(
  usdPrice: number,
  officialVenta: number,
): number {
  return Number.parseFloat(
    (usdPrice * officialVenta * OFFICIAL_IVA_MULTIPLIER).toFixed(2),
  );
}

export function getOfficialDollarWithIva(officialVenta: number): number {
  return Number.parseFloat(
    (officialVenta * OFFICIAL_IVA_MULTIPLIER).toFixed(2),
  );
}
