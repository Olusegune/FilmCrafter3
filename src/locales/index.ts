import es from "./es";
import ja from "./ja";
import ko from "./ko";
import zh from "./zh";

/** One table per language, by the language's id. */
export const TABLES: Record<string, Record<string, string>> = { ko, "zh-CN": zh, es, ja };
