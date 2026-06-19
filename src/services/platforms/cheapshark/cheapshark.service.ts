const CHEAPSHARK_BASE_URL =
  "https://www.cheapshark.com/api/1.0/deals?storeID=1&onSale=1";
const DEFAULT_PAGE_SIZE = 60;
const REQUEST_TIMEOUT_MS = 12000;
const MAX_ATTEMPTS = 3;

export interface CheapSharkDeal {
  steamAppID: string;
  title: string;
  savings: number;
  salePrice: number;
  normalPrice: number;
  thumb: string;
  reviewCount: number;
  ratingPercent: number;
  metacriticScore: number;
  dealRating: number;
}

interface CheapSharkApiDeal {
  steamAppID: string | null;
  title: string;
  savings: string;
  salePrice: string;
  normalPrice: string;
  thumb: string;
  steamRatingCount: string;
  steamRatingPercent: string;
  metacriticScore: string;
  dealRating: string;
}

export interface FetchCheapSharkOptions {
  minSavings?: number;
  maxSavings?: number;
  pageSize?: number;
}

function buildUrl(pageSize: number, minSavings = 0): string {
  let url = `${CHEAPSHARK_BASE_URL}&pageSize=${pageSize}&pageNumber=0`;
  if (minSavings > 0) {
    url += `&savings=${minSavings.toFixed(2)}`;
  }
  return url;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

async function requestCheapSharkPage(
  pageSize: number,
  minSavings = 0,
): Promise<CheapSharkApiDeal[]> {
  const response = await withTimeout(
    fetch(buildUrl(pageSize, minSavings), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
    }),
    REQUEST_TIMEOUT_MS,
  );

  if (response.status === 429) {
    throw new Error("rate_limit");
  }

  if (!response.ok) {
    throw new Error(`http_${response.status}`);
  }

  const data = (await response.json()) as unknown;

  if (!Array.isArray(data)) {
    throw new Error("invalid_response");
  }

  return data as CheapSharkApiDeal[];
}

function normalizeSteamAppId(value: string | null): string | null {
  if (value === null || value === undefined || value === "0" || value === "") {
    return null;
  }
  return String(value);
}

function mapApiDeal(deal: CheapSharkApiDeal): CheapSharkDeal | null {
  const steamAppID = normalizeSteamAppId(deal.steamAppID);
  if (!steamAppID || !deal.title) return null;

  const savings = Number.parseFloat(deal.savings);
  if (Number.isNaN(savings)) return null;

  return {
    steamAppID,
    title: deal.title,
    savings,
    salePrice: Number.parseFloat(deal.salePrice) || 0,
    normalPrice: Number.parseFloat(deal.normalPrice) || 0,
    thumb: deal.thumb,
    reviewCount: Number.parseInt(deal.steamRatingCount, 10) || 0,
    ratingPercent: Number.parseInt(deal.steamRatingPercent, 10) || 0,
    metacriticScore: Number.parseInt(deal.metacriticScore, 10) || 0,
    dealRating: Number.parseFloat(deal.dealRating) || 0,
  };
}

function mapAndFilter(
  apiDeals: CheapSharkApiDeal[],
  minSavings: number,
  maxSavings?: number,
): CheapSharkDeal[] {
  const dealsByAppId = new Map<string, CheapSharkDeal>();

  for (const apiDeal of apiDeals) {
    const deal = mapApiDeal(apiDeal);
    if (!deal) continue;
    if (deal.savings < minSavings) continue;
    if (maxSavings !== undefined && deal.savings >= maxSavings) continue;
    dealsByAppId.set(deal.steamAppID, deal);
  }

  return Array.from(dealsByAppId.values());
}

export function filterCheapSharkDeals(
  deals: CheapSharkDeal[],
  minSavings: number,
  maxSavings?: number,
): CheapSharkDeal[] {
  return deals.filter((deal) => {
    if (deal.savings < minSavings) return false;
    if (maxSavings !== undefined && deal.savings >= maxSavings) return false;
    return true;
  });
}

export async function fetchCheapSharkDeals(
  options: FetchCheapSharkOptions = {},
): Promise<CheapSharkDeal[]> {
  const { minSavings = 0, maxSavings, pageSize = DEFAULT_PAGE_SIZE } = options;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const pageDeals = await requestCheapSharkPage(pageSize, minSavings);
      let filtered = mapAndFilter(pageDeals, minSavings, maxSavings);

      if (filtered.length === 0 && minSavings > 0) {
        const fallbackDeals = await requestCheapSharkPage(pageSize, 0);
        filtered = mapAndFilter(fallbackDeals, minSavings, maxSavings);
      }

      if (filtered.length > 0) {
        return filtered;
      }

      lastError = new Error("no_matching_deals");
    } catch (error) {
      lastError =
        error instanceof Error ? error : new Error("unknown_fetch_error");

      if (lastError.message === "rate_limit") {
        await delay(1000 * (attempt + 1));
        continue;
      }
    }

    if (attempt < MAX_ATTEMPTS - 1) {
      await delay(500);
    }
  }

  if (lastError?.message === "no_matching_deals") {
    throw new Error("No hay juegos con ese descuento en este momento");
  }

  throw new Error(
    "No se pudo conectar con CheapShark. Revisá tu internet e intentá de nuevo.",
  );
}
