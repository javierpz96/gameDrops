import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createServiceSupabaseClient, runCatalogSync } from "../_shared/catalogSync.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  let force = false;

  try {
    const body = await req.json() as { force?: boolean } | null;
    force = body?.force === true;
  } catch {
    force = false;
  }

  try {
    const supabase = createServiceSupabaseClient();
    const result = await runCatalogSync({ supabase, force });

    return jsonResponse({
      ok: true,
      skipped: result.skipped,
      dealCount: result.dealCount,
      batchAdded: result.batchAdded,
      phase: result.phase,
      message: result.message,
      syncedAt: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown sync error";
    console.error("[sync-deal-catalog]", message);
    return jsonResponse({ ok: false, error: message }, 500);
  }
});
