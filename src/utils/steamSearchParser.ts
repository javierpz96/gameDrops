export interface ParsedSteamSearchItem {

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

const MONTH_MAP: Record<string, number> = {
  ene: 0,
  feb: 1,
  mar: 2,
  abr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  ago: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dic: 11,
};

function parsePromotionEndsAt(row: string): string | undefined {
  const match = row.match(
    /(?:gratis hasta|free until|play for free until)[^<]*?(\d{1,2})\s*(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*\.?(?:\s*(\d{4}))?/i,
  );

  if (!match) return undefined;

  const day = Number.parseInt(match[1], 10);
  const month = MONTH_MAP[match[2].slice(0, 3).toLowerCase()];
  if (month === undefined) return undefined;

  const year = match[3]
    ? Number.parseInt(match[3], 10)
    : new Date().getFullYear();
  const endsAt = new Date(year, month, day, 23, 59, 59);

  if (Number.isNaN(endsAt.getTime())) return undefined;

  return endsAt.toISOString();
}



function parseUsdPrice(text: string): number {

  const match = text.match(/(\d{1,3}(?:,\d{3})*(?:\.\d+)?)/);

  if (!match) return 0;

  return Number.parseFloat(match[1].replace(/,/g, ""));

}



function detectPromotionLabel(row: string, salePriceUsd: number): string | undefined {

  if (salePriceUsd !== 0) return undefined;

  if (/free to play|juego gratuito/i.test(row)) return undefined;



  if (/free weekend|fin de semana gratis|finde gratis/i.test(row)) {

    return "Fin de semana gratis";

  }

  if (/juega gratis|play for free|gratis por tiempo|gratis hasta/i.test(row)) {

    return "Gratis por tiempo limitado";

  }

  return "Gratis";

}



export function isFreeSteamItem(item: ParsedSteamSearchItem): boolean {

  return item.salePriceUsd === 0;

}



function isPerpetualFreeToPlay(row: string): boolean {

  return /free to play|juego gratuito/i.test(row);

}



export function parseSteamFreeSearchHtml(html: string): ParsedSteamSearchItem[] {

  const rows = html.split('class="search_result_row');

  const items: ParsedSteamSearchItem[] = [];



  for (const row of rows.slice(1)) {

    const appId = row.match(/data-ds-appid="(\d+)"/)?.[1];

    const title = row.match(/<span class="title">([^<]+)<\/span>/)?.[1]?.trim();

    const imageUrl = row.match(/<img src="([^"]+)"/)?.[1];

    const discountPercent = Number.parseInt(

      row.match(/data-discount="(\d+)"/)?.[1] ?? "0",

      10,

    );

    const priceFinalRaw = row.match(/data-price-final="(\d+)"/)?.[1];

    const priceFinalCents =

      priceFinalRaw !== undefined ? Number.parseInt(priceFinalRaw, 10) : -1;

    const originalText =

      row.match(/<div class="discount_original_price">([^<]+)<\/div>/)?.[1] ?? "";

    const finalPriceText =

      row.match(/<div class="discount_final_price">([^<]+)<\/div>/)?.[1] ?? "";

    const storePath = row.match(/href="(https:\/\/store\.steampowered\.com\/app\/[^"?]+)/)?.[1];



    if (!appId || !title) continue;

    if (isPerpetualFreeToPlay(row)) continue;



    const parsedFinalUsd = finalPriceText ? parseUsdPrice(finalPriceText) : -1;



    if (priceFinalCents > 0 || parsedFinalUsd > 0) continue;

    if (priceFinalCents < 0 && parsedFinalUsd < 0) continue;



    const originalPriceUsd = originalText ? parseUsdPrice(originalText) : 0;

    const promotionLabel = detectPromotionLabel(row, 0);
    const endsAt = parsePromotionEndsAt(row);

    items.push({
      appId,
      title,
      imageUrl: imageUrl ?? "",
      discountPercent: discountPercent >= 100 ? 100 : discountPercent,
      originalPriceUsd,
      salePriceUsd: 0,
      storeUrl: storePath ?? `https://store.steampowered.com/app/${appId}/`,
      promotionLabel,
      endsAt,
    });

  }



  return items;

}



export function parseSteamSearchHtml(html: string): ParsedSteamSearchItem[] {

  const rows = html.split('class="search_result_row');

  const items: ParsedSteamSearchItem[] = [];



  for (const row of rows.slice(1)) {

    const appId = row.match(/data-ds-appid="(\d+)"/)?.[1];

    const title = row.match(/<span class="title">([^<]+)<\/span>/)?.[1]?.trim();

    const imageUrl = row.match(/<img src="([^"]+)"/)?.[1];

    const discountPercent = Number.parseInt(

      row.match(/data-discount="(\d+)"/)?.[1] ?? "0",

      10,

    );

    const priceFinalRaw = row.match(/data-price-final="(\d+)"/)?.[1];

    const priceFinalCents =

      priceFinalRaw !== undefined ? Number.parseInt(priceFinalRaw, 10) : -1;

    const originalText =

      row.match(/<div class="discount_original_price">([^<]+)<\/div>/)?.[1] ?? "";

    const storePath = row.match(/href="(https:\/\/store\.steampowered\.com\/app\/[^"?]+)/)?.[1];



    if (!appId || !title || priceFinalCents <= 0) continue;



    const salePriceUsd = priceFinalCents / 100;

    const originalPriceUsd = originalText

      ? parseUsdPrice(originalText)

      : discountPercent > 0

        ? salePriceUsd / (1 - discountPercent / 100)

        : salePriceUsd;



    items.push({

      appId,

      title,

      imageUrl: imageUrl ?? "",

      discountPercent,

      originalPriceUsd,

      salePriceUsd,

      storeUrl: storePath ?? `https://store.steampowered.com/app/${appId}/`,

    });

  }



  return items;

}


