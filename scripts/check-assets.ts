import { resolve } from "node:path";
import { assertAssets } from "../src/lib/assets/check.ts";

assertAssets(resolve(process.cwd(), "static"));
