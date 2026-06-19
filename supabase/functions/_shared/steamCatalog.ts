import type { Deal, PromotionType } from "./types.ts";

const STEAM_COUNTRY = "ar";
const STEAM_SEARCH_BATCH_SIZE = 50;
const REQUEST_TIMEOUT_MS = 15000;
const MAX_ATTEMPTS = 4;
const STEAM_PAGE_DELAY_MS = 400;
const ENRICH_CONCURRENCY = 5;
const ENRICH_BATCH_DELAY_MS = 150;
export const PAID_CATALOG_TARGET_SIZE = 250;
export const FREE_CATALOG_TARGET_SIZE = 100;
const STEAM_MAX_PAGES = 12;
const FREE_MAX_PAGES = 8;
const STEAM_USER_AGENT =
  "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

interface ParsedSteamSearchItem {
  appId: string;
  title: string;
  imageUrl: string;
  discountPercent: number;
  originalPriceUsd: number;
  salePriceUsd: number;
  storeUrl: string;
  promotionLabel?: string;
  endsAt?: string;
}

interface SteamCategory {
  id: number;
  description?: string;
}

const MONTH_MAP: Record<string, number> = {
  ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5,
  jul: 6, ago: 7, sep: 8, oct: 9, nov: 10, dic: 11,
};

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

function classifyFreePromotion(promotionLabel?: string): PromotionType {
  if (!promotionLabel) return "giveaway";
  if (/fin de semana|finde gratis/i.test(promotionLabel)) return "free_weekend";
  if (/tiempo limitado|juega gratis/i.test(promotionLabel)) return "limited_trial";
  return "giveaway";
}

function parseUsdPrice(text: string): number {
  const match = text.match(/(\d{1,3}(?:,\d{3})*(?:\.\d+)?)/);
  if (!match) return 0;
  return Number.parseFloat(match[1].replace(/,/g, ""));
}

function parsePromotionEndsAt(row: string): string | undefined {
  const match = row.match(
    /(?:gratis hasta|free until|play for free until)[^<]*?(\d{1,2})\s*(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*\.?(?:\s*(\d{4}))?/i,
  );
  if (!match) return undefined;
  const day = Number.parseInt(match[1], 10);
  const month = MONTH_MAP[match[2].slice(0, 3).toLowerCase()];
  if (month === undefined) return undefined;
  const year = match[3] ? Number.parseInt(match[3], 10) : new Date().getFullYear();
  const endsAt = new Date(year, month, day, 23, 59, 59);
  if (Number.isNaN(endsAt.getTime())) return undefined;
  return endsAt.toISOString();
}

function detectPromotionLabel(row: string, salePriceUsd: number): string | undefined {
  if (salePriceUsd !== 0) return undefined;
  if (/free to play|juego gratuito/i.test(row)) return undefined;
  if (/free weekend|fin de semana gratis|finde gratis/i.test(row)) return "Fin de semana gratis";
  if (/juega gratis|play for free|gratis por tiempo|gratis hasta/i.test(row)) {
    return "Gratis por tiempo limitado";
  }
  return "Gratis";
}

function parseSteamSearchHtml(html: string): ParsedSteamSearchItem[] {
  const rows = html.split('class="search_result_row');
  const items: ParsedSteamSearchItem[] = [];

  for (const row of rows.slice(1)) {
    const appId = row.match(/data-ds-appid="(\d+)"/)?.[1];
    const title = row.match(/<span class="title">([^<]+)<\/span>/)?.[1]?.trim();
    const imageUrl = row.match(/<img src="([^"]+)"/)?.[1];
    const discountPercent = Number.parseInt(row.match(/data-discount="(\d+)"/)?.[1] ?? "0", 10);
    const priceFinalRaw = row.match(/data-price-final="(\d+)"/)?.[1];
    const priceFinalCents = priceFinalRaw !== undefined ? Number.parseInt(priceFinalRaw, 10) : -1;
    const originalText = row.match(/<div class="discount_original_price">([^<]+)<\/div>/)?.[1] ?? "";
    const storePath = row.match(/href="(https:\/\/store\.steampowered\.com\/app\/[^"?]+)/)?.[1];
    if (!appId || !title || priceFinalCents <= 0) continue;

    const salePriceUsd = priceFinalCents / 100;
    const originalPriceUsd = originalText
      ? parseUsdPrice(originalText)
      : discountPercent > 0
        ? salePriceUsd / (1 - discountPercent / 100)
        : salePriceUsd;

    items.push({
      appId, title, imageUrl: imageUrl ?? "", discountPercent,
      originalPriceUsd, salePriceUsd,
      storeUrl: storePath ?? `https://store.steampowered.com/app/${appId}/`,
    });
  }

  return items;
}

function parseSteamFreeSearchHtml(html: string): ParsedSteamSearchItem[] {
  const rows = html.split('class="search_result_row');
  const items: ParsedSteamSearchItem[] = [];

  for (const row of rows.slice(1)) {
    const appId = row.match(/data-ds-appid="(\d+)"/)?.[1];
    const title = row.match(/<span class="title">([^<]+)<\/span>/)?.[1]?.trim();
    const imageUrl = row.match(/<img src="([^"]+)"/)?.[1];
    const discountPercent = Number.parseInt(row.match(/data-discount="(\d+)"/)?.[1] ?? "0", 10);
    const priceFinalRaw = row.match(/data-price-final="(\d+)"/)?.[1];
    const priceFinalCents = priceFinalRaw !== undefined ? Number.parseInt(priceFinalRaw, 10) : -1;
    const originalText = row.match(/<div class="discount_original_price">([^<]+)<\/div>/)?.[1] ?? "";
    const finalPriceText = row.match(/<div class="discount_final_price">([^<]+)<\/div>/)?.[1] ?? "";
    const storePath = row.match(/href="(https:\/\/store\.steampowered\.com\/app\/[^"?]+)/)?.[1];
    if (!appId || !title) continue;
    if (/free to play|juego gratuito/i.test(row)) continue;

    const parsedFinalUsd = finalPriceText ? parseUsdPrice(finalPriceText) : -1;
    if (priceFinalCents > 0 || parsedFinalUsd > 0) continue;
    if (priceFinalCents < 0 && parsedFinalUsd < 0) continue;

    items.push({
      appId, title, imageUrl: imageUrl ?? "",
      discountPercent: discountPercent >= 100 ? 100 : discountPercent,
      originalPriceUsd: originalText ? parseUsdPrice(originalText) : 0,
      salePriceUsd: 0,
      storeUrl: storePath ?? `https://store.steampowered.com/app/${appId}/`,
      promotionLabel: detectPromotionLabel(row, 0),
      endsAt: parsePromotionEndsAt(row),
    });
  }

  return items;
}

async function fetchSteamStore(url: string): Promise<Response> {
  let lastError = "unknown";

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const response = await withTimeout(
        fetch(url, {
          headers: { Accept: "application/json", "User-Agent": STEAM_USER_AGENT },
        }),
        REQUEST_TIMEOUT_MS,
      );

      if (response.status === 429 || response.status === 503) {
        lastError = "rate_limit";
        await delay(2000 * (attempt + 1));
        continue;
      }

      if (!response.ok) throw new Error(`http_${response.status}`);
      return response;
    } catch (error) {
      lastError = error instanceof Error ? error.message : "unknown";
      if (lastError === "timeout") {
        await delay(800);
        continue;
      }
      if (lastError.startsWith("http_")) throw error;
    }

    if (attempt < MAX_ATTEMPTS - 1) await delay(500);
  }

  throw new Error(lastError === "rate_limit" ? "Steam rate limit" : "Steam fetch failed");
}

function mapParsedItemToDeal(item: ParsedSteamSearchItem): Deal {
  const isFree = item.salePriceUsd === 0;
  return {
    id: `steam-${item.appId}`,
    game: { id: item.appId, title: item.title, imageUrl: item.imageUrl },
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

async function fetchSteamSearchBatch(
  start: number,
  count: number,
  options: { minDiscount?: number; freeCatalog?: boolean } = {},
) {
  const minDiscount = options.minDiscount ?? 0;
  let extraParams = "";
  if (options.freeCatalog) extraParams = "&maxprice=free";
  else if (minDiscount > 0) extraParams = `&maxdiscount=100&mindiscount=${minDiscount}`;

  const url =
    `https://store.steampowered.com/search/results/?json=1&specials=1&infinite=1` +
    `${extraParams}&cc=${STEAM_COUNTRY}&l=spanish&start=${start}&count=${count}`;

  const response = await fetchSteamStore(url);
  const data = await response.json() as { results_html?: string; total_count?: number };
  const html = data.results_html ?? "";
  const items = options.freeCatalog ? parseSteamFreeSearchHtml(html) : parseSteamSearchHtml(html);
  return { items, rawCount: items.length, totalCount: data.total_count ?? 0 };
}

async function fetchSteamSearchDealsPage(
  searchStart: number,
  targetCount = STEAM_SEARCH_BATCH_SIZE,
  options: { minDiscount?: number } = {},
) {
  const minDiscount = options.minDiscount ?? 0;
  const deals: Deal[] = [];
  const seenIds = new Set<string>();
  let cursor = searchStart;
  let hasMore = false;
  let totalCount = Number.POSITIVE_INFINITY;
  const maxScannedPages = minDiscount > 0 ? 10 : 1;

  for (let page = 0; page < maxScannedPages && deals.length < targetCount; page++) {
    if (page > 0) await delay(STEAM_PAGE_DELAY_MS);
    const batch = await fetchSteamSearchBatch(cursor, STEAM_SEARCH_BATCH_SIZE, { minDiscount });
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

async function fetchSteamFreeDealsPage(searchStart: number, targetCount = STEAM_SEARCH_BATCH_SIZE) {
  const deals: Deal[] = [];
  const seenIds = new Set<string>();
  let cursor = searchStart;
  let hasMore = false;

  for (let page = 0; page < FREE_MAX_PAGES && deals.length < targetCount; page++) {
    if (page > 0) await delay(STEAM_PAGE_DELAY_MS);
    const batch = await fetchSteamSearchBatch(cursor, STEAM_SEARCH_BATCH_SIZE, { freeCatalog: true });
    cursor += batch.rawCount;
    hasMore = batch.rawCount > 0 && cursor < batch.totalCount;

    for (const item of batch.items.filter((i) => i.salePriceUsd === 0)) {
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

async function fetchSteamReviewSummary(appId: string) {
  try {
    const response = await fetch(
      `https://store.steampowered.com/appreviews/${appId}` +
        "?json=1&language=spanish&num_per_page=0&filter=summary&purchase_type=all",
    );
    if (!response.ok) return null;
    const data = await response.json() as {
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
    return {
      reviewLabel: REVIEW_LABELS_ES[summary.review_score_desc] ?? summary.review_score_desc,
      reviewCount: total,
      ratingPercent: total > 0 ? Math.round((positive / total) * 100) : 0,
    };
  } catch {
    return null;
  }
}

const SINGLE_PLAYER_ID = 2;
const MULTI_PLAYER_IDS = new Set([1, 36, 37, 38, 39, 49]);
const COOP_IDS = new Set([9, 38, 39]);

function normalizeCategoryLabel(label: string): string {
  return label.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function isCooperativeGame(categories: SteamCategory[] = []): boolean {
  return categories.some(
    (category) =>
      COOP_IDS.has(category.id) ||
      (category.description
        ? ["cooperativo", "cooperativo en linea"].includes(normalizeCategoryLabel(category.description))
        : false),
  );
}

function getGameModesLabel(categories: SteamCategory[] = []): string {
  const hasSingle = categories.some((category) => category.id === SINGLE_PLAYER_ID);
  const hasOnlineCoop = categories.some(
    (category) =>
      category.id === 38 ||
      category.description === "Cooperativo en línea" ||
      normalizeCategoryLabel(category.description ?? "") === "cooperativo en linea",
  );
  const hasCoop = isCooperativeGame(categories);
  const hasMulti = categories.some((category) => MULTI_PLAYER_IDS.has(category.id));
  const modes: string[] = [];
  if (hasSingle) modes.push("Un jugador");
  if (hasOnlineCoop) modes.push("Cooperativo en línea");
  else if (hasCoop) modes.push("Cooperativo");
  else if (hasMulti) modes.push("Multijugador");
  return modes.length > 0 ? modes.join(" · ") : "";
}

function getCategoryLabels(categories: SteamCategory[] = []): string[] {
  return categories
    .map((category) => category.description?.trim())
    .filter((label): label is string => !!label);
}

async function fetchSteamAppDetails(appId: string) {
  try {
    const response = await fetchSteamStore(
      `https://store.steampowered.com/api/appdetails?appids=${appId}` +
        `&cc=${STEAM_COUNTRY}&l=spanish&filters=basic,categories,price_overview`,
    );
    const data = await response.json() as Record<string, {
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
        categories?: SteamCategory[];
        genres?: { id: string; description?: string }[];
      };
    }>;
    return data[appId] ?? null;
  } catch {
    return null;
  }
}

async function enrichDeal(deal: Deal): Promise<Deal> {
  const [reviewSummary, appDetails] = await Promise.all([
    fetchSteamReviewSummary(deal.game.id),
    fetchSteamAppDetails(deal.game.id),
  ]);

  const game = appDetails?.data;
  const price = game?.price_overview;
  const categories = game?.categories ?? [];
  const genres = (game?.genres ?? [])
    .map((genre) => genre.description?.trim())
    .filter((genre): genre is string => !!genre);

  let enriched: Deal = {
    ...deal,
    reviewLabel: reviewSummary?.reviewLabel,
    reviewCount: reviewSummary?.reviewCount ?? deal.reviewCount,
    ratingPercent: reviewSummary?.ratingPercent ?? deal.ratingPercent,
    gameModes: getGameModesLabel(categories),
    categories: getCategoryLabels(categories).length > 0 ? getCategoryLabels(categories) : deal.categories,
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
      promotionType: deal.promotionType ?? classifyFreePromotion(deal.promotionLabel),
      endsAt: deal.endsAt ?? enriched.endsAt,
      originalPrice: enriched.originalPrice > 0 ? enriched.originalPrice : deal.originalPrice,
    };
  }

  return enriched;
}

async function enrichDealsList(deals: Deal[]): Promise<Deal[]> {
  const enrichedById = new Map(deals.map((deal) => [deal.id, deal]));

  for (let index = 0; index < deals.length; index += ENRICH_CONCURRENCY) {
    if (index > 0) await delay(ENRICH_BATCH_DELAY_MS);
    const batch = deals.slice(index, index + ENRICH_CONCURRENCY);
    const batchResults = await Promise.all(batch.map((deal) => enrichDeal(deal)));
    for (const deal of batchResults) enrichedById.set(deal.id, deal);
  }

  return deals.map((deal) => enrichedById.get(deal.id) ?? deal);
}

/** Reconsulta precio y descuento en Steam para deals ya guardados. */
export const revalidateDealsList = enrichDealsList;

function sortDealsByReviewCount(deals: Deal[]): Deal[] {
  return [...deals].sort((a, b) => (b.reviewCount ?? 0) - (a.reviewCount ?? 0));
}

async function fetchPaidCatalogFromSteam(): Promise<Deal[]> {
  const collected: Deal[] = [];
  const seenIds = new Set<string>();

  async function collectDeals(minDiscount: number) {
    let searchStart = 0;
    for (let page = 0; page < STEAM_MAX_PAGES; page++) {
      if (collected.length >= PAID_CATALOG_TARGET_SIZE) return;
      if (page > 0) await delay(STEAM_PAGE_DELAY_MS);

      const result = await fetchSteamSearchDealsPage(searchStart, STEAM_SEARCH_BATCH_SIZE, { minDiscount });
      if (result.deals.length === 0) break;

      const enriched = await enrichDealsList(result.deals);
      for (const deal of enriched) {
        if (deal.salePrice === 0 || seenIds.has(deal.id)) continue;
        seenIds.add(deal.id);
        collected.push(deal);
      }

      if (collected.length >= PAID_CATALOG_TARGET_SIZE) return;
      searchStart = result.nextCursor;
      if (!result.hasMore) break;
    }
  }

  await collectDeals(80);
  if (collected.length < PAID_CATALOG_TARGET_SIZE) await collectDeals(0);
  return sortDealsByReviewCount(collected).slice(0, PAID_CATALOG_TARGET_SIZE);
}

async function fetchFreeCatalogFromSteam(): Promise<Deal[]> {
  const collected: Deal[] = [];
  const seenIds = new Set<string>();
  let searchStart = 0;

  for (let page = 0; page < FREE_MAX_PAGES; page++) {
    if (page > 0) await delay(STEAM_PAGE_DELAY_MS);
    const result = await fetchSteamFreeDealsPage(searchStart, STEAM_SEARCH_BATCH_SIZE);
    if (result.deals.length === 0) break;

    const enriched = await enrichDealsList(result.deals);
    for (const deal of enriched) {
      if (deal.salePrice !== 0 || seenIds.has(deal.id)) continue;
      seenIds.add(deal.id);
      collected.push(deal);
    }

    if (collected.length >= FREE_CATALOG_TARGET_SIZE) break;
    searchStart = result.nextCursor;
    if (!result.hasMore) break;
  }

  return sortDealsByReviewCount(collected).slice(0, FREE_CATALOG_TARGET_SIZE);
}

export async function fetchCatalogFromSteam(): Promise<Deal[]> {
  const paidDeals = await fetchPaidCatalogFromSteam();
  const freeDeals = await fetchFreeCatalogFromSteam();
  const seenIds = new Set<string>();
  const merged: Deal[] = [];

  for (const deal of [...paidDeals, ...freeDeals]) {
    if (seenIds.has(deal.id)) continue;
    seenIds.add(deal.id);
    merged.push(deal);
  }

  return merged;
}

export const BATCH_FETCH_SIZE = 100;

export async function fetchPaidDealsBatch(options: {
  searchStart: number;
  targetCount: number;
  minDiscount: number;
}): Promise<{ deals: Deal[]; nextCursor: number; hasMore: boolean }> {
  const collected: Deal[] = [];
  const seenIds = new Set<string>();
  let cursor = options.searchStart;
  let hasMore = false;

  for (let page = 0; page < 4 && collected.length < options.targetCount; page++) {
    if (page > 0) await delay(STEAM_PAGE_DELAY_MS);

    const result = await fetchSteamSearchDealsPage(cursor, STEAM_SEARCH_BATCH_SIZE, {
      minDiscount: options.minDiscount,
    });

    if (result.deals.length === 0) {
      hasMore = false;
      break;
    }

    const remaining = options.targetCount - collected.length;
    const enriched = await enrichDealsList(result.deals.slice(0, remaining + 10));

    for (const deal of enriched) {
      if (deal.salePrice === 0 || seenIds.has(deal.id)) continue;
      seenIds.add(deal.id);
      collected.push(deal);
      if (collected.length >= options.targetCount) break;
    }

    cursor = result.nextCursor;
    hasMore = result.hasMore;

    if (collected.length >= options.targetCount) break;
    if (!result.hasMore) break;
  }

  return { deals: collected, nextCursor: cursor, hasMore };
}

export async function fetchFreeDealsBatch(options: {
  searchStart: number;
  targetCount: number;
}): Promise<{ deals: Deal[]; nextCursor: number; hasMore: boolean }> {
  const collected: Deal[] = [];
  const seenIds = new Set<string>();
  let cursor = options.searchStart;
  let hasMore = false;

  for (let page = 0; page < 4 && collected.length < options.targetCount; page++) {
    if (page > 0) await delay(STEAM_PAGE_DELAY_MS);

    const result = await fetchSteamFreeDealsPage(cursor, STEAM_SEARCH_BATCH_SIZE);
    if (result.deals.length === 0) {
      hasMore = false;
      break;
    }

    const remaining = options.targetCount - collected.length;
    const enriched = await enrichDealsList(
      result.deals.filter((d) => d.salePrice === 0).slice(0, remaining + 10),
    );

    for (const deal of enriched) {
      if (deal.salePrice !== 0 || seenIds.has(deal.id)) continue;
      seenIds.add(deal.id);
      collected.push(deal);
      if (collected.length >= options.targetCount) break;
    }

    cursor = result.nextCursor;
    hasMore = result.hasMore;

    if (collected.length >= options.targetCount) break;
    if (!result.hasMore) break;
  }

  return { deals: collected, nextCursor: cursor, hasMore };
}
