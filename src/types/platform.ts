export type PlatformId = "steam" | "epic" | "gog" | "xbox" | "playstation";

export interface Platform {
  id: PlatformId;
  name: string;
  color: string;
}
