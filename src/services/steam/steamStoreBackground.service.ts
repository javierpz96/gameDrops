const STEAM_STORE_URL = "https://store.steampowered.com/?l=spanish";
const STEAM_USER_AGENT =
  "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

function extractBackgroundUrl(html: string, preferMobile: boolean): string | null {
  const mobilePattern =
    /page_background_holder_mobile[^>]*background-image:\s*url\(\s*['"]?([^'")\s]+)['"]?\s*\)/i;
  const desktopPattern =
    /page_background_holder"[^>]*background-image:\s*url\(\s*['"]?([^'")\s]+)['"]?\s*\)/i;

  if (preferMobile) {
    const mobileMatch = html.match(mobilePattern);
    if (mobileMatch?.[1]) return mobileMatch[1];
  }

  const desktopMatch = html.match(desktopPattern);
  return desktopMatch?.[1] ?? null;
}

export async function fetchSteamStoreBackgroundImageUrl(
  preferMobile = true,
): Promise<string> {
  const response = await fetch(STEAM_STORE_URL, {
    headers: {
      Accept: "text/html",
      "User-Agent": STEAM_USER_AGENT,
    },
  });

  if (!response.ok) {
    throw new Error(
      `No se pudo cargar la tienda de Steam (HTTP ${response.status})`,
    );
  }

  const html = await response.text();
  const imageUrl = extractBackgroundUrl(html, preferMobile);

  if (!imageUrl) {
    throw new Error("No se encontró la imagen de fondo de Steam");
  }

  return imageUrl;
}
