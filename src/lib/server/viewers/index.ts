import { db } from "../db.js";
import { SqliteViewersRepo } from "./sqlite-adapter.js";

export type { ViewersRepo } from "./port.js";

export const viewers = new SqliteViewersRepo(db);
