/** Free AI tool counts — generated Dec 23, 2026 from
 * apps/api/data/free_ai_directory.json (verified external directory)
 * + the in-app catalog (free_ai_sweep). A backend test asserts these
 * match the data, so surfaces cannot drift. Regenerate on each
 * directory batch. */
export const DIRECTORY_FREE_TOOLS = 22775;
export const IN_APP_CATALOG_TOOLS = 401;
export const TOTAL_FREE_TOOLS = DIRECTORY_FREE_TOOLS + IN_APP_CATALOG_TOOLS;
export const TOTAL_FREE_TOOLS_LABEL = TOTAL_FREE_TOOLS.toLocaleString("en-US");
