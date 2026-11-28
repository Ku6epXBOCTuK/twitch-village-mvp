import { TWITCH_CHANNEL } from "#lib/config/channel.js";
import { db } from "../db.js";
import { SqliteViewersRepo } from "./sqlite-adapter.js";

export type { ViewersRepo } from "./port.js";

const viewersRepo = new SqliteViewersRepo(db, TWITCH_CHANNEL);

export const getViewersRepo = () => viewersRepo;
