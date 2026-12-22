/** What the host gives the Worker. */
export interface Env {
  /** the game's own files */
  ASSETS: Fetcher;
  /** one small computer per room, per player, and one each for the lobby and the league table */
  ROOMS: DurableObjectNamespace;
  HF_ENV?: string;
  APP_SLUG?: string;
}
