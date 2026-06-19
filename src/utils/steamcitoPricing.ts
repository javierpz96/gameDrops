const STEAMCITO_CURATOR_ID = 45349538;
const CACHE_TTL_MS = 3_600_000;

export type SteamcitoPaymentMethod = "tarjeta" | "crypto" | "bancario";

const PAYMENT_METHOD_TYPES: Record<SteamcitoPaymentMethod, string> = {
  tarjeta: "Tarjeta",
  crypto: "Crypto",
  bancario: "Bancario",
};

const FALLBACK_RATES: Record<SteamcitoPaymentMethod, number> = {
  tarjeta: 1600,
  crypto: 1200,
  bancario: 1400,
};

interface ExchangeRateCache {
  rate: number;
  fetchedAt: number;
}

const rateCache = new Map<SteamcitoPaymentMethod, ExchangeRateCache>();

function parseRateFromCuratorHtml(
  html: string,
  type: string,
): number | null {
  const sanitized = html.replace(/[\r\n\t]/g, "");
  const blocks = sanitized.split('class="recommendation"');

  for (const block of blocks.slice(1)) {
    const descMatch = block.match(/class="recommendation_desc"[^>]*>([^<]+)</);
    if (!descMatch) continue;

    const rateData = descMatch[1].split("|");
    if (rateData.length < 3 || !rateData[2].includes(type)) continue;

    const rate = Number.parseFloat(rateData[0]);
    return Number.isFinite(rate) && rate > 0 ? rate : null;
  }

  return null;
}

async function fetchCuratorRatesHtml(): Promise<string> {
  const response = await fetch(
    `https://store.steampowered.com/curator/${STEAMCITO_CURATOR_ID}/ajaxgetfilteredrecommendations/?query&start=0&count=10`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`http_${response.status}`);
  }

  const data = (await response.json()) as { results_html?: string };
  return data.results_html ?? "";
}

export async function getSteamcitoExchangeRate(
  method: SteamcitoPaymentMethod = "tarjeta",
): Promise<number> {
  const cached = rateCache.get(method);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.rate;
  }

  try {
    const html = await fetchCuratorRatesHtml();
    const type = PAYMENT_METHOD_TYPES[method];
    const rate = parseRateFromCuratorHtml(html, type);

    if (rate) {
      rateCache.set(method, { rate, fetchedAt: Date.now() });
      return rate;
    }
  } catch {
    // Mismo fallback que Steamcito cuando falla la sincronización.
  }

  return cached?.rate ?? FALLBACK_RATES[method];
}

export async function getAllExchangeRates(): Promise<
  Record<SteamcitoPaymentMethod, number>
> {
  const methods: SteamcitoPaymentMethod[] = ["tarjeta", "crypto", "bancario"];
  const entries = await Promise.all(
    methods.map(async (method) => [method, await getSteamcitoExchangeRate(method)] as const),
  );

  return Object.fromEntries(entries) as Record<SteamcitoPaymentMethod, number>;
}

/** Igual que calculateTaxesAndExchange de Steamcito (sin impuestos provinciales por defecto). */
export function convertUsdToArs(
  usdPrice: number,
  exchangeRate: number,
  provinceTaxPercent = 0,
): number {
  const arsBeforeTaxes = usdPrice * exchangeRate;
  let finalPrice = arsBeforeTaxes;

  if (provinceTaxPercent > 0) {
    finalPrice += Number.parseFloat(
      ((arsBeforeTaxes * provinceTaxPercent) / 100).toFixed(2),
    );
  }

  return Number.parseFloat(finalPrice.toFixed(2));
}

export function shouldApplySteamcitoPricing(countryCode: string): boolean {
  return countryCode.toLowerCase() === "ar";
}
