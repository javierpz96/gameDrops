import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { createServiceSupabaseClient } from "./supabaseClient.ts";
import {
  BATCH_FETCH_SIZE,
  fetchFreeDealsBatch,
  fetchPaidDealsBatch,
  FREE_CATALOG_TARGET_SIZE,
  PAID_CATALOG_TARGET_SIZE,
  revalidateDealsList,
} from "./steamCatalog.ts";
import type { Deal, DealRow, PromotionType } from "./types.ts";

export const BATCH_INTERVAL_MS = 60 * 60 * 1000;
const CATALOG_ID = "catalog";
const PRUNE_BATCH_SIZE = 50;

type SyncPhase = "paid" | "free" | "prune";

interface SyncMetadata {
  sync_phase: SyncPhase;
  search_cursor: number;
  paid_min_discount: number;
  paid_collected: number;
  free_collected: number;
  cycle_started_at: string | null;
  last_batch_at: string | null;
  last_synced_at: string | null;
  deal_count: number | null;
}

function classifyFreePromotion(promotionLabel?: string) {
  if (!promotionLabel) return "giveaway";
  if (/fin de semana|finde gratis/i.test(promotionLabel)) return "free_weekend";
  if (/tiempo limitado|juega gratis/i.test(promotionLabel)) return "limited_trial";
  return "giveaway";
}

function rowToDeal(row: DealRow): Deal {
  return {
    id: row.id,
    game: {
      id: row.game_id,
      title: row.title,
      imageUrl: row.image_url ?? undefined,
      genres: row.genres ?? undefined,
    },
    platform: "steam",
    originalPrice: row.original_price,
    salePrice: row.sale_price,
    discountPercent: row.discount_percent,
    currency: row.currency,
    storeUrl: row.store_url,
    reviewCount: row.review_count ?? undefined,
    ratingPercent: row.rating_percent ?? undefined,
    reviewLabel: row.review_label ?? undefined,
    gameModes: row.game_modes ?? undefined,
    categories: row.categories ?? undefined,
    promotionLabel: row.promotion_label ?? undefined,
    promotionType: (row.promotion_type as PromotionType | null) ?? undefined,
    endsAt: row.ends_at ?? undefined,
    catalogDiscountPercent: row.catalog_discount_percent ?? undefined,
  };
}

/** Mantiene el juego si sigue en oferta o es gratis/F2P. */
function shouldKeepInCatalog(deal: Deal): boolean {
  if (deal.discountPercent > 0) return true;
  if (deal.salePrice === 0) return true;
  return false;
}

function dealToRow(deal: Deal, sortOrder: number, syncedAt: string): DealRow {
  return {
    id: deal.id,
    game_id: deal.game.id,
    title: deal.game.title,
    image_url: deal.game.imageUrl ?? null,
    platform: deal.platform,
    original_price: deal.originalPrice,
    sale_price: deal.salePrice,
    discount_percent: deal.discountPercent,
    currency: deal.currency,
    store_url: deal.storeUrl,
    review_count: deal.reviewCount ?? null,
    rating_percent: deal.ratingPercent ?? null,
    review_label: deal.reviewLabel ?? null,
    game_modes: deal.gameModes ?? null,
    genres: deal.game.genres?.length ? deal.game.genres : null,
    categories: deal.categories?.length ? deal.categories : null,
    promotion_label: deal.promotionLabel ?? null,
    promotion_type: deal.promotionType ?? (deal.salePrice === 0
      ? classifyFreePromotion(deal.promotionLabel)
      : null),
    ends_at: deal.endsAt ?? null,
    catalog_discount_percent: deal.catalogDiscountPercent ?? null,
    sort_order: sortOrder,
    synced_at: syncedAt,
  };
}

export { createServiceSupabaseClient };

function defaultMetadata(now: string): SyncMetadata {
  return {
    sync_phase: "paid",
    search_cursor: 0,
    paid_min_discount: 80,
    paid_collected: 0,
    free_collected: 0,
    cycle_started_at: now,
    last_batch_at: null,
    last_synced_at: null,
    deal_count: 0,
  };
}

async function getSyncMetadata(supabase: SupabaseClient): Promise<SyncMetadata> {
  const { data, error } = await supabase
    .from("deal_sync_metadata")
    .select(
      "sync_phase, search_cursor, paid_min_discount, paid_collected, free_collected, cycle_started_at, last_batch_at, last_synced_at, deal_count",
    )
    .eq("id", CATALOG_ID)
    .maybeSingle();

  if (error) throw new Error(`metadata read failed: ${error.message}`);

  const now = new Date().toISOString();
  if (!data) return defaultMetadata(now);

  const rawPhase = data.sync_phase === "cleanup" ? "prune" : data.sync_phase;

  return {
    sync_phase: (rawPhase as SyncPhase) ?? "paid",
    search_cursor: data.search_cursor ?? 0,
    paid_min_discount: data.paid_min_discount ?? 80,
    paid_collected: data.paid_collected ?? 0,
    free_collected: data.free_collected ?? 0,
    cycle_started_at: data.cycle_started_at ?? now,
    last_batch_at: data.last_batch_at ?? null,
    last_synced_at: data.last_synced_at ?? null,
    deal_count: data.deal_count ?? 0,
  };
}

async function saveSyncMetadata(
  supabase: SupabaseClient,
  meta: SyncMetadata,
) {
  const { error } = await supabase.from("deal_sync_metadata").upsert({
    id: CATALOG_ID,
    sync_phase: meta.sync_phase,
    search_cursor: meta.search_cursor,
    paid_min_discount: meta.paid_min_discount,
    paid_collected: meta.paid_collected,
    free_collected: meta.free_collected,
    cycle_started_at: meta.cycle_started_at,
    last_batch_at: meta.last_batch_at,
    last_synced_at: meta.last_synced_at,
    deal_count: meta.deal_count,
  });

  if (error) throw new Error(`metadata update failed: ${error.message}`);
}

async function upsertDealsBatch(
  supabase: SupabaseClient,
  deals: Deal[],
  sortOrderStart: number,
  syncedAt: string,
) {
  if (deals.length === 0) return;

  const rows = deals.map((deal, index) =>
    dealToRow(deal, sortOrderStart + index, syncedAt)
  );

  const { error } = await supabase.from("deals").upsert(rows, { onConflict: "id" });
  if (error) throw new Error(`catalog upsert failed: ${error.message}`);
}

async function upsertDealsPreservingOrder(
  supabase: SupabaseClient,
  deals: Deal[],
  sortOrderById: Map<string, number>,
  syncedAt: string,
) {
  if (deals.length === 0) return;

  const rows = deals.map((deal) =>
    dealToRow(deal, sortOrderById.get(deal.id) ?? 0, syncedAt)
  );

  const { error } = await supabase.from("deals").upsert(rows, { onConflict: "id" });
  if (error) throw new Error(`catalog upsert failed: ${error.message}`);
}

async function restartCaptureCycle(
  supabase: SupabaseClient,
  now: string,
): Promise<CatalogSyncBatchResult> {
  const dealCount = await getDealCount(supabase);
  const nextMeta = {
    ...defaultMetadata(now),
    last_synced_at: now,
    last_batch_at: now,
    deal_count: dealCount,
  };
  await saveSyncMetadata(supabase, nextMeta);

  return {
    dealCount,
    batchAdded: 0,
    skipped: false,
    phase: "paid",
    message: `Ciclo completado. Catálogo: ${dealCount} juegos. Nuevo ciclo de captura iniciado.`,
  };
}

async function getDealCount(supabase: SupabaseClient): Promise<number> {
  const { count, error } = await supabase
    .from("deals")
    .select("*", { count: "exact", head: true });

  if (error) throw new Error(`deal count failed: ${error.message}`);
  return count ?? 0;
}

export interface CatalogSyncBatchResult {
  dealCount: number;
  batchAdded: number;
  skipped: boolean;
  phase: SyncPhase;
  message: string;
}

export async function runCatalogSync(options: {
  supabase: SupabaseClient;
  force?: boolean;
}): Promise<CatalogSyncBatchResult> {
  const now = new Date().toISOString();
  let meta = await getSyncMetadata(options.supabase);

  if (options.force) {
    meta = {
      ...defaultMetadata(now),
      deal_count: meta.deal_count,
    };
  }

  if (!options.force && meta.last_batch_at) {
    const elapsed = Date.now() - new Date(meta.last_batch_at).getTime();
    if (elapsed < BATCH_INTERVAL_MS) {
      return {
        dealCount: meta.deal_count ?? 0,
        batchAdded: 0,
        skipped: true,
        phase: meta.sync_phase,
        message: "Esperando el próximo lote programado (1 hora entre lotes).",
      };
    }
  }

  let batchAdded = 0;
  let pruneMessage: string | null = null;

  if (meta.sync_phase === "paid") {
    const sortStart = meta.paid_collected;
    const result = await fetchPaidDealsBatch({
      searchStart: meta.search_cursor,
      targetCount: BATCH_FETCH_SIZE,
      minDiscount: meta.paid_min_discount,
    });

    const batchDeals = result.deals;
    await upsertDealsBatch(options.supabase, batchDeals, sortStart, now);
    batchAdded = batchDeals.length;
    meta.paid_collected += batchAdded;
    meta.search_cursor = result.nextCursor;

    const paidTargetReached = meta.paid_collected >= PAID_CATALOG_TARGET_SIZE;
    const canContinuePaid = result.hasMore && !paidTargetReached;

    if (canContinuePaid) {
      // Sigue en fase paid con el mismo cursor avanzado.
    } else if (!paidTargetReached && meta.paid_min_discount === 80) {
      meta.paid_min_discount = 0;
      meta.search_cursor = 0;
    } else {
      meta.sync_phase = "free";
      meta.search_cursor = 0;
    }
  } else if (meta.sync_phase === "free") {
    const sortStart = PAID_CATALOG_TARGET_SIZE + meta.free_collected;
    const result = await fetchFreeDealsBatch({
      searchStart: meta.search_cursor,
      targetCount: BATCH_FETCH_SIZE,
    });

    const batchDeals = result.deals;
    await upsertDealsBatch(options.supabase, batchDeals, sortStart, now);
    batchAdded = batchDeals.length;
    meta.free_collected += batchAdded;
    meta.search_cursor = result.nextCursor;

    const freeTargetReached = meta.free_collected >= FREE_CATALOG_TARGET_SIZE;
    const canContinueFree = result.hasMore && !freeTargetReached;

    if (!canContinueFree || freeTargetReached) {
      meta.sync_phase = "prune";
      meta.search_cursor = 0;
    }
  } else if (meta.sync_phase === "prune") {
    const { data: rows, error: readError } = await options.supabase
      .from("deals")
      .select("*")
      .order("synced_at", { ascending: true })
      .range(meta.search_cursor, meta.search_cursor + PRUNE_BATCH_SIZE - 1);

    if (readError) {
      throw new Error(`catalog prune read failed: ${readError.message}`);
    }

    if (!rows?.length) {
      return restartCaptureCycle(options.supabase, now);
    }

    const sortOrderById = new Map(rows.map((row) => [row.id, row.sort_order]));
    const revalidated = await revalidateDealsList(rows.map((row) => rowToDeal(row as DealRow)));

    const toKeep: Deal[] = [];
    const toRemove: string[] = [];

    for (const deal of revalidated) {
      if (shouldKeepInCatalog(deal)) toKeep.push(deal);
      else toRemove.push(deal.id);
    }

    await upsertDealsPreservingOrder(options.supabase, toKeep, sortOrderById, now);

    if (toRemove.length > 0) {
      const { error: deleteError } = await options.supabase
        .from("deals")
        .delete()
        .in("id", toRemove);

      if (deleteError) {
        throw new Error(`catalog prune delete failed: ${deleteError.message}`);
      }
    }

    meta.search_cursor += rows.length;
    pruneMessage =
      `Revisados ${rows.length}: ${toKeep.length} siguen en oferta, ` +
      `${toRemove.length} eliminados (sin descuento).`;

    if (rows.length < PRUNE_BATCH_SIZE) {
      return restartCaptureCycle(options.supabase, now);
    }
  }

  const dealCount = await getDealCount(options.supabase);
  meta.deal_count = dealCount;
  meta.last_batch_at = now;
  meta.last_synced_at = now;
  await saveSyncMetadata(options.supabase, meta);

  return {
    dealCount,
    batchAdded,
    skipped: false,
    phase: meta.sync_phase,
    message: pruneMessage ??
      `Lote guardado: +${batchAdded} juegos (${meta.sync_phase}). ` +
      `Total en catálogo: ${dealCount}.`,
  };
}
