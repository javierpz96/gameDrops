import type { Deal } from "../../types";
import { sortDealsByRelevance } from "../../utils/dealSort";
import { platformProviders } from "../platforms";

export async function fetchAllDeals(): Promise<Deal[]> {
  const results = await Promise.allSettled(
    platformProviders.map((provider) => provider.fetchDeals()),
  );

  const deals = results
    .filter(
      (result): result is PromiseFulfilledResult<Deal[]> =>
        result.status === "fulfilled",
    )
    .flatMap((result) => result.value);

  const errors = results
    .filter((result): result is PromiseRejectedResult => result.status === "rejected")
    .map((result) =>
      result.reason instanceof Error
        ? result.reason.message
        : "Error desconocido",
    );

  if (deals.length === 0 && errors.length > 0) {
    throw new Error(errors[0]);
  }

  return sortDealsByRelevance(deals);
}
