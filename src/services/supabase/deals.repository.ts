import type { Deal } from "../../types";
import type { DealFilter } from "../../types/dealFilter";
import {
  matchesDealFilter,
  type DealFilterOptions,
} from "../deals/dealFilters.service";
import { isSupabaseConfigured, supabase } from "./client";
import { dealToRow, rowToDeal } from "./dealMapper";

const CATALOG_ID = "catalog";

function assertSupabaseConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase no está configurado. Creá un archivo .env en la raíz del proyecto (no uses .env.example).",
    );
  }
}

export async function fetchDealsFromSupabase(
  filter: DealFilter,
  filterOptions: DealFilterOptions = {},
): Promise<Deal[]> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from("deals")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Error al leer ofertas: ${error.message}`);
  }

  const deals = (data ?? [])
    .map((row) => rowToDeal(row))
    .filter((deal) => matchesDealFilter(deal, filter, filterOptions));

  if (filter === "featured") {
    return deals.sort((a, b) => (b.reviewCount ?? 0) - (a.reviewCount ?? 0));
  }

  return deals;
}

export async function getCatalogSyncMetadata() {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from("deal_sync_metadata")
    .select("*")
    .eq("id", CATALOG_ID)
    .maybeSingle();

  if (error) {
    throw new Error(`Error al leer sync metadata: ${error.message}`);
  }

  return data;
}

export async function getCatalogDealCount(): Promise<number> {
  assertSupabaseConfigured();

  const { count, error } = await supabase
    .from("deals")
    .select("*", { count: "exact", head: true });

  if (error) {
    throw new Error(`Error al contar ofertas: ${error.message}`);
  }

  return count ?? 0;
}

export async function replaceDealCatalog(deals: Deal[]): Promise<void> {
  assertSupabaseConfigured();

  const syncedAt = new Date().toISOString();
  const rows = deals.map((deal, index) => dealToRow(deal, index, syncedAt));

  const { error: deleteError } = await supabase
    .from("deals")
    .delete()
    .gte("sort_order", 0);

  if (deleteError) {
    throw new Error(`Error al limpiar catálogo: ${deleteError.message}`);
  }

  if (rows.length > 0) {
    const { error: insertError } = await supabase.from("deals").insert(rows);

    if (insertError) {
      throw new Error(`Error al guardar catálogo: ${insertError.message}`);
    }
  }

  const { error: metadataError } = await supabase
    .from("deal_sync_metadata")
    .upsert({
      id: CATALOG_ID,
      last_synced_at: syncedAt,
      deal_count: deals.length,
    });

  if (metadataError) {
    throw new Error(`Error al actualizar metadata: ${metadataError.message}`);
  }
}
