import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "./client";

export interface CatalogSyncResult {
  dealCount: number;
  batchAdded: number;
  skipped: boolean;
  phase?: string;
  message?: string;
  syncedAt?: string;
  source: "edge";
}

function assertSupabaseConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase no está configurado. Creá un archivo .env en la raíz del proyecto.",
    );
  }
}

async function readFunctionError(error: FunctionsHttpError): Promise<string> {
  try {
    const body = (await error.context.json()) as { error?: string; ok?: boolean };
    if (body?.error) return body.error;
  } catch {
    // Sin cuerpo JSON en la respuesta.
  }

  return error.message;
}

export async function invokeCatalogSync(
  options: { force?: boolean } = {},
): Promise<CatalogSyncResult> {
  assertSupabaseConfigured();

  const { data, error } = await supabase.functions.invoke("sync-deal-catalog", {
    body: { force: options.force ?? false },
  });

  if (error) {
    if (error instanceof FunctionsHttpError) {
      const details = await readFunctionError(error);
      throw new Error(details);
    }

    throw new Error(error.message || "No se pudo invocar la sincronización del catálogo");
  }

  const payload = data as {
    ok?: boolean;
    skipped?: boolean;
    dealCount?: number;
    batchAdded?: number;
    phase?: string;
    message?: string;
    syncedAt?: string;
    error?: string;
  } | null;

  if (!payload?.ok) {
    throw new Error(payload?.error || "La sincronización del catálogo falló");
  }

  return {
    dealCount: payload.dealCount ?? 0,
    batchAdded: payload.batchAdded ?? 0,
    skipped: payload.skipped ?? false,
    phase: payload.phase,
    message: payload.message,
    syncedAt: payload.syncedAt,
    source: "edge",
  };
}
