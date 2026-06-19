import type { Deal } from "../../../types";
import { classifyFreePromotion } from "../../../utils/freePromotions";
import { getSteamCountryCode } from "../../../utils/region";
import {
  isFreeSteamItem,
  parseSteamFreeSearchHtml,
  parseSteamSearchHtml,
  type ParsedSteamSearchItem,
} from "../../../utils/steamSearchParser";
import { getGameModesLabel, getCategoryLabels } from "../../../utils/steamGameModes";
import { fetchSteamReviewSummary } from "../../../utils/steamReviews";
import type { PlatformProvider } from "../types";

const PAGE_SIZE = 20;
const STEAM_SEARCH_BATCH_SIZE = 50;
const REQUEST_TIMEOUT_MS = 15000;
const MAX_ATTEMPTS = 4;
const STEAM_PAGE_DELAY_MS = 600;
const ENRICH_CONCURRENCY = 2;
const ENRICH_BATCH_DELAY_MS = 400;
const STEAM_USER_AGENT =
  "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

export interface SteamSearchPageResult {
  deals: Deal[];
  nextCursor: number;
  hasMore: boolean;
}

interface SteamSearchHtmlResponse {
  results_html?: string;
  total_count?: number;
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
}

interface SteamAppDetailsResponse {
  [appId: string]: {
    success: boolean;
    data?: {
      name?: string;
      header_image?: string;
      price_overview?: {
        currency: string;
        initial: number;
        final: number;
        discount_percent: number;
      };
      categories?: { id: number; description?: string }[];
      genres?: { id: string; description?: string }[];
    };
  };
}

function buildUrls(pageNumber: number, pageSize: number, minSavings = 0): string[] {
  let params = `storeID=1&pageSize=${pageSize}&pageNumber=${pageNumber}&onSale=1`;
  if (minSavings > 0) {
    params += `&savings=${minSavings.toFixed(2)}`;
  }
  return [
    `https://www.cheapshark.com/api/1.0/deals?${params}`,
    `https://cheapshark.com/api/1.0/deals?${params}`,
  ];
}

export interface FetchDealsOptions {
  minSavings?: number;
  filterByCatalog?: boolean;
}

function filterByMinSavings(deals: Deal[], minSavings: number): Deal[] {
  return deals.filter((deal) => {
    const discount = deal.catalogDiscountPercent ?? deal.discountPercent;
    return discount >= minSavings;
  });
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchSteamStore(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  let lastError = "unknown";

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const response = await withTimeout(
        fetch(url, {
          method: "GET",
          headers: {
            Accept: "application/json",
            "User-Agent": STEAM_USER_AGENT,
            ...options.headers,
          },
          ...options,
        }),
        REQUEST_TIMEOUT_MS,
      );

      if (response.status === 429 || response.status === 503) {
        lastError = "rate_limit";
        await delay(2000 * (attempt + 1));
        continue;
      }

      if (!response.ok) {
        throw new Error(`http_${response.status}`);
      }

      return response;
    } catch (error) {
      lastError = error instanceof Error ? error.message : "unknown";

      if (lastError === "timeout") {
        await delay(800);
        continue;
      }

      if (lastError.startsWith("http_")) {
        throw error;
      }
    }

    if (attempt < MAX_ATTEMPTS - 1) {
      await delay(500);
    }
  }

  if (lastError === "rate_limit") {
    throw new Error(
      "Steam limitó las peticiones. Esperá unos segundos y tocá Reintentar.",
    );
  }

  if (lastError === "timeout") {
    throw new Error("La conexión tardó demasiado. Revisá tu internet.");
  }

  throw new Error("No se pudieron cargar los juegos de Steam");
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

function mapParsedItemToDeal(item: ParsedSteamSearchItem): Deal {
  const isFree = item.salePriceUsd === 0;

  return {
    id: `steam-${item.appId}`,
    game: {
      id: item.appId,
      title: item.title,
      imageUrl: item.imageUrl,
    },
    platform: "steam",
    originalPrice: item.originalPriceUsd,
    salePrice: item.salePriceUsd,
    discountPercent: item.discountPercent,
    currency: "USD",
    storeUrl: item.storeUrl,
    promotionLabel: item.promotionLabel,
    promotionType: isFree ? classifyFreePromotion(item.promotionLabel) : undefined,
    endsAt: item.endsAt,
  };
}

interface SteamSearchBatchOptions {
  minDiscount?: number;
  freeCatalog?: boolean;
}

async function fetchSteamSearchBatch(
  start: number,
  count: number,
  options: SteamSearchBatchOptions = {},
): Promise<{
  items: ParsedSteamSearchItem[];
  rawCount: number;
  totalCount: number;
}> {
  const countryCode = getSteamCountryCode();
  const minDiscount = options.minDiscount ?? 0;
  let extraParams = "";

  if (options.freeCatalog) {
    extraParams = "&maxprice=free";
  } else if (minDiscount > 0) {
    extraParams = `&maxdiscount=100&mindiscount=${minDiscount}`;
  }

  const url =
    `https://store.steampowered.com/search/results/?json=1&specials=1&infinite=1` +
    `${extraParams}&cc=${countryCode}&l=spanish&start=${start}&count=${count}`;

  const response = await fetchSteamStore(url);
  const data = (await response.json()) as SteamSearchHtmlResponse;
  const html = data.results_html ?? "";
  const items = options.freeCatalog
    ? parseSteamFreeSearchHtml(html)
    : parseSteamSearchHtml(html);

  return {
    items,
    rawCount: items.length,
    totalCount: data.total_count ?? 0,
  };
}

export async function fetchSteamSearchDealsPage(
  searchStart: number,
  targetCount = STEAM_SEARCH_BATCH_SIZE,
  options: { minDiscount?: number } = {},
): Promise<SteamSearchPageResult> {
  const minDiscount = options.minDiscount ?? 0;
  const deals: Deal[] = [];
  const seenIds = new Set<string>();
  let cursor = searchStart;
  let hasMore = false;
  let totalCount = Number.POSITIVE_INFINITY;
  const maxScannedPages = minDiscount > 0 ? 10 : 1;

  for (let page = 0; page < maxScannedPages && deals.length < targetCount; page++) {
    if (page > 0) {
      await delay(STEAM_PAGE_DELAY_MS);
    }

    const batch = await fetchSteamSearchBatch(cursor, STEAM_SEARCH_BATCH_SIZE, {
      minDiscount,
    });
    totalCount = batch.totalCount;
    cursor += batch.rawCount;
    hasMore = batch.rawCount > 0 && cursor < totalCount;

    for (const item of batch.items) {
      if (item.discountPercent < minDiscount) continue;

      const deal = mapParsedItemToDeal(item);
      if (seenIds.has(deal.id)) continue;

      seenIds.add(deal.id);
      deals.push(deal);

      if (deals.length >= targetCount) break;
    }

    if (batch.rawCount === 0) {
      hasMore = false;
      break;
    }
  }

  return { deals, nextCursor: cursor, hasMore };
}

export async function fetchSteamFreeDealsPage(
  searchStart: number,
  targetCount = STEAM_SEARCH_BATCH_SIZE,
): Promise<SteamSearchPageResult> {
  const deals: Deal[] = [];
  const seenIds = new Set<string>();
  let cursor = searchStart;
  let hasMore = false;

  const maxScannedPages = 10;

  for (let page = 0; page < maxScannedPages && deals.length < targetCount; page++) {
    if (page > 0) {
      await delay(STEAM_PAGE_DELAY_MS);
    }

    const batch = await fetchSteamSearchBatch(cursor, STEAM_SEARCH_BATCH_SIZE, {
      freeCatalog: true,
    });
    cursor += batch.rawCount;
    hasMore = batch.rawCount > 0 && cursor < batch.totalCount;

    for (const item of batch.items.filter(isFreeSteamItem)) {
      const deal = mapParsedItemToDeal(item);
      if (seenIds.has(deal.id)) continue;

      seenIds.add(deal.id);
      deals.push(deal);

      if (deals.length >= targetCount) break;
    }

    if (batch.rawCount === 0) {
      hasMore = false;
      break;
    }
  }

  return { deals, nextCursor: cursor, hasMore };
}

export const STEAM_STORE_PAGE_SIZE = STEAM_SEARCH_BATCH_SIZE;

function mapCheapSharkToDeal(deal: CheapSharkApiDeal): Deal | null {
  if (!deal.steamAppID || !deal.title) return null;

  return {
    id: `steam-${deal.steamAppID}`,
    game: {
      id: String(deal.steamAppID),
      title: deal.title,
      imageUrl: deal.thumb,
    },
    platform: "steam",
    originalPrice: Number.parseFloat(deal.normalPrice) || 0,
    salePrice: Number.parseFloat(deal.salePrice) || 0,
    discountPercent: Math.round(Number.parseFloat(deal.savings) || 0),
    catalogDiscountPercent: Math.round(Number.parseFloat(deal.savings) || 0),
    currency: "USD",
    storeUrl: `https://store.steampowered.com/app/${deal.steamAppID}/`,
    reviewCount: Number.parseInt(deal.steamRatingCount, 10) || 0,
    ratingPercent: Number.parseInt(deal.steamRatingPercent, 10) || 0,
  };
}

async function fetchSteamAppDetails(appId: string, countryCode: string) {
  try {
    const response = await fetchSteamStore(
      `https://store.steampowered.com/api/appdetails?appids=${appId}` +
        `&cc=${countryCode}&l=spanish&filters=basic,categories,price_overview`,
    );

    const data = (await response.json()) as SteamAppDetailsResponse;
    return data[appId] ?? null;
  } catch {
    return null;
  }
}

async function enrichDeal(deal: Deal): Promise<Deal> {
  const countryCode = getSteamCountryCode();

  const [reviewSummary, appDetails] = await Promise.all([
    fetchSteamReviewSummary(deal.game.id),
    fetchSteamAppDetails(deal.game.id, countryCode),
  ]);

  const game = appDetails?.data;
  const price = game?.price_overview;

  const categories = game?.categories ?? [];
  const genres = (game?.genres ?? [])
    .map((genre) => genre.description?.trim())
    .filter((genre): genre is string => !!genre);
  const categoryLabels = getCategoryLabels(categories);

  let enriched: Deal = {
    ...deal,
    reviewLabel: reviewSummary?.reviewLabel,
    reviewCount: reviewSummary?.reviewCount ?? deal.reviewCount,
    ratingPercent: reviewSummary?.ratingPercent ?? deal.ratingPercent,
    gameModes: getGameModesLabel(categories),
    categories: categoryLabels.length > 0 ? categoryLabels : deal.categories,
  };

  if (appDetails?.success && game) {
    enriched = {
      ...enriched,
      game: {
        ...deal.game,
        title: game.name ?? deal.game.title,
        imageUrl: game.header_image ?? deal.game.imageUrl,
        genres: genres.length > 0 ? genres : deal.game.genres,
      },
    };
  }

  if (appDetails?.success && game && price) {
    enriched = {
      ...enriched,
      originalPrice: price.initial / 100,
      salePrice: price.final / 100,
      discountPercent: price.discount_percent,
      catalogDiscountPercent: price.discount_percent,
      currency: price.currency,
    };
  }

  if (enriched.salePrice === 0) {
    enriched = {
      ...enriched,
      salePrice: 0,
      currency: price?.currency ?? deal.currency ?? "USD",
      promotionLabel: deal.promotionLabel ?? enriched.promotionLabel,
      promotionType:
        deal.promotionType ?? classifyFreePromotion(deal.promotionLabel),
      endsAt: deal.endsAt ?? enriched.endsAt,
      originalPrice:
        enriched.originalPrice > 0 ? enriched.originalPrice : deal.originalPrice,
    };
  }

  return enriched;
}

export async function enrichDealsList(
  deals: Deal[],
  onProgress?: (deals: Deal[]) => void,
): Promise<Deal[]> {
  const enrichedById = new Map(deals.map((deal) => [deal.id, deal]));

  for (let index = 0; index < deals.length; index += ENRICH_CONCURRENCY) {
    if (index > 0) {
      await delay(ENRICH_BATCH_DELAY_MS);
    }

    const batch = deals.slice(index, index + ENRICH_CONCURRENCY);
    const batchResults = await Promise.all(batch.map((deal) => enrichDeal(deal)));

    for (const deal of batchResults) {
      enrichedById.set(deal.id, deal);
    }

    if (onProgress) {
      onProgress(deals.map((deal) => enrichedById.get(deal.id) ?? deal));
    }
  }

  return deals.map((deal) => enrichedById.get(deal.id) ?? deal);
}

async function requestDeals(url: string): Promise<CheapSharkApiDeal[]> {
  const response = await withTimeout(
    fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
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

export async function fetchTestDealsPage(
  pageNumber: number,
  pageSize = PAGE_SIZE,
  options: FetchDealsOptions = {},
): Promise<Deal[]> {
  const { minSavings = 0, filterByCatalog = true } = options;
  let lastError = "unknown";

  for (const url of buildUrls(pageNumber, pageSize, minSavings)) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      try {
        const data = await requestDeals(url);
        const deals = data
          .map(mapCheapSharkToDeal)
          .filter((deal): deal is Deal => deal !== null);

        return options.filterByCatalog === false
          ? deals
          : minSavings > 0
            ? filterByMinSavings(deals, minSavings)
            : deals;
      } catch (error) {
        lastError = error instanceof Error ? error.message : "unknown";

        if (lastError === "rate_limit") {
          await delay(1500 * (attempt + 1));
          continue;
        }

        if (lastError === "timeout") {
          await delay(800);
          continue;
        }
      }

      if (attempt < MAX_ATTEMPTS - 1) {
        await delay(500);
      }
    }
  }

  if (lastError === "rate_limit") {
    throw new Error(
      "CheapShark limitó las peticiones. Esperá unos segundos y tocá Reintentar.",
    );
  }

  if (lastError === "timeout") {
    throw new Error("La conexión tardó demasiado. Revisá tu internet.");
  }

  throw new Error("No se pudieron cargar los juegos de CheapShark");
}

export async function fetchTestDeals(): Promise<Deal[]> {
  return fetchTestDealsPage(0);
}

export const TEST_DEALS_PAGE_SIZE = PAGE_SIZE;

export const steamProvider: PlatformProvider = {
  id: "steam",
  name: "Steam",
  fetchDeals: fetchTestDeals,
};
