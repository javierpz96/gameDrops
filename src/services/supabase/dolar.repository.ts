import type { OfficialDollarRate } from "../../types/dollar";
import type { OfficialDollarRateRow } from "../../types/database";
import { isSupabaseConfigured, supabase } from "./client";

const RATE_ID = "oficial";

function assertSupabaseConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase no está configurado. Creá un archivo .env en la raíz del proyecto (no uses .env.example).",
    );
  }
}

function rowToOfficialDollarRate(row: OfficialDollarRateRow): OfficialDollarRate {
  return {
    moneda: "USD",
    casa: "oficial",
    nombre: "Oficial",
    compra: row.compra,
    venta: row.venta,
    fechaActualizacion: row.synced_at,
  };
}

export async function fetchOfficialDollarFromSupabase(): Promise<OfficialDollarRate | null> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from("official_dollar_rates")
    .select("*")
    .eq("id", RATE_ID)
    .maybeSingle();

  if (error) {
    throw new Error(`Error al leer dólar oficial: ${error.message}`);
  }

  if (!data) return null;
  return rowToOfficialDollarRate(data as OfficialDollarRateRow);
}

export async function getOfficialDollarSyncMetadata() {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from("official_dollar_rates")
    .select("synced_at")
    .eq("id", RATE_ID)
    .maybeSingle();

  if (error) {
    throw new Error(`Error al leer metadata del dólar: ${error.message}`);
  }

  return data;
}

/** Lee el dólar oficial guardado en Supabase (actualizado cada hora en el servidor). */
export async function fetchOfficialDollarRate(): Promise<OfficialDollarRate> {
  const rate = await fetchOfficialDollarFromSupabase();

  if (!rate) {
    throw new Error(
      "El dólar oficial aún no está en el catálogo. Se actualiza cada hora en el servidor.",
    );
  }

  return rate;
}
