import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

const OFFICIAL_DOLLAR_URL = "https://dolarapi.com/v1/dolares/oficial";
const RATE_ID = "oficial";
export const DOLLAR_SYNC_INTERVAL_MS = 60 * 60 * 1000;

interface DolarApiRate {
  moneda: string;
  casa: string;
  nombre: string;
  compra: number;
  venta: number;
  fechaActualizacion: string;
}

export interface OfficialDollarSyncResult {
  skipped: boolean;
  venta: number | null;
  syncedAt: string | null;
  message: string;
}

async function fetchOfficialDollarFromApi(): Promise<DolarApiRate> {
  const response = await fetch(OFFICIAL_DOLLAR_URL);
  if (!response.ok) {
    throw new Error("No se pudo obtener la cotización del dólar oficial");
  }
  return response.json() as Promise<DolarApiRate>;
}

export async function runOfficialDollarSync(options: {
  supabase: SupabaseClient;
  force?: boolean;
}): Promise<OfficialDollarSyncResult> {
  const { data: existing } = await options.supabase
    .from("official_dollar_rates")
    .select("synced_at, venta")
    .eq("id", RATE_ID)
    .maybeSingle();

  if (!options.force && existing?.synced_at) {
    const elapsed = Date.now() - new Date(existing.synced_at).getTime();
    if (elapsed < DOLLAR_SYNC_INTERVAL_MS) {
      return {
        skipped: true,
        venta: existing.venta ?? null,
        syncedAt: existing.synced_at,
        message: "Esperando la próxima actualización programada (1 hora).",
      };
    }
  }

  const rate = await fetchOfficialDollarFromApi();
  const syncedAt = new Date().toISOString();
  const fechaActualizacion = new Date(rate.fechaActualizacion).toISOString();

  const { error } = await options.supabase.from("official_dollar_rates").upsert({
    id: RATE_ID,
    compra: rate.compra,
    venta: rate.venta,
    fecha_actualizacion: fechaActualizacion,
    synced_at: syncedAt,
  });

  if (error) {
    throw new Error(`official dollar upsert failed: ${error.message}`);
  }

  return {
    skipped: false,
    venta: rate.venta,
    syncedAt,
    message: `Dólar oficial actualizado: venta $${rate.venta}.`,
  };
}
