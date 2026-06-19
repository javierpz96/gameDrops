const SINGLE_PLAYER_ID = 2;
const MULTI_PLAYER_IDS = new Set([1, 36, 37, 38, 39, 49]);
const COOP_IDS = new Set([9, 38, 39]);

/** Modos de juego que se muestran en la UI. */
export const ALLOWED_GAME_MODE_LABELS = [
  "Un jugador",
  "Cooperativo en línea",
  "Cooperativo",
  "Multijugador",
] as const;

const ALLOWED_GAME_MODE_SET = new Set<string>(ALLOWED_GAME_MODE_LABELS);

interface SteamCategory {
  id: number;
  description?: string;
}

function normalizeCategoryLabel(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

export function isCooperativeCategoryLabel(label: string): boolean {
  const normalized = normalizeCategoryLabel(label);
  return (
    normalized === "cooperativo" ||
    normalized === "cooperativo en linea"
  );
}

export function isCooperativeGame(categories: SteamCategory[] = []): boolean {
  return categories.some(
    (category) =>
      COOP_IDS.has(category.id) ||
      (category.description
        ? isCooperativeCategoryLabel(category.description)
        : false),
  );
}

export function getGameModesLabel(categories: SteamCategory[] = []): string {
  const hasSingle = categories.some((category) => category.id === SINGLE_PLAYER_ID);
  const hasOnlineCoop = categories.some(
    (category) =>
      category.id === 38 ||
      category.description === "Cooperativo en línea" ||
      normalizeCategoryLabel(category.description ?? "") ===
        "cooperativo en linea",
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

export function getDisplayGameModes(gameModes?: string): string[] {
  if (!gameModes) return [];

  return gameModes
    .split(" · ")
    .map((mode) => mode.trim())
    .filter((mode) => ALLOWED_GAME_MODE_SET.has(mode));
}

export function formatDisplayGameModes(gameModes?: string): string | undefined {
  const modes = getDisplayGameModes(gameModes);
  return modes.length > 0 ? modes.join(" · ") : undefined;
}

export function getCategoryLabels(categories: SteamCategory[] = []): string[] {
  return categories
    .map((category) => category.description?.trim())
    .filter((label): label is string => !!label);
}

export function isCooperativeDeal(
  categories: string[] = [],
  gameModes?: string,
): boolean {
  if (categories.some(isCooperativeCategoryLabel)) return true;

  if (!gameModes) return false;

  return (
    gameModes.includes("Cooperativo en línea") ||
    gameModes.includes("Cooperativo")
  );
}
