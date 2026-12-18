import { camelCase, kebabCase, pascalCase, snakeCase } from "./names";

export type Tokens = Record<string, string>;

export interface TokenInput {
  appName: string;
  appId: string;
  version: string;
  outputDir?: string;
}

/** Builds the placeholder map described in docs/TEMPLATES.md §3. */
export function buildTokens(input: TokenInput): Tokens {
  const segments = input.appId.split(".");
  return {
    __KDEV_APP_NAME__: input.appName,
    __KDEV_NAME_PASCAL__: pascalCase(input.appName),
    __KDEV_NAME_CAMEL__: camelCase(input.appName),
    __KDEV_NAME_SNAKE__: snakeCase(input.appName),
    __KDEV_NAME_KEBAB__: kebabCase(input.appName),
    __KDEV_APP_ID__: input.appId,
    __KDEV_APP_ID_PATH__: segments.join("/"),
    __KDEV_APP_ID_ORG__: segments.slice(0, -1).join("."),
    __KDEV_APP_ID_LAST__: segments[segments.length - 1],
    __KDEV_OUTPUT_DIR__: input.outputDir ?? "",
    __KDEV_VERSION__: input.version,
  };
}

/** Adds the module placeholders from docs/TEMPLATES.md §8.2. */
export function withModuleTokens(tokens: Tokens, moduleName: string): Tokens {
  return {
    ...tokens,
    __KDEV_MODULE_NAME__: moduleName,
    __KDEV_MODULE_PASCAL__: pascalCase(moduleName),
    __KDEV_MODULE_CAMEL__: camelCase(moduleName),
    __KDEV_MODULE_SNAKE__: snakeCase(moduleName),
    __KDEV_MODULE_KEBAB__: kebabCase(moduleName),
  };
}

/** Replaces every known token. Longer tokens go first so __KDEV_APP_ID_PATH__ wins over __KDEV_APP_ID__. */
export function replaceTokens(text: string, tokens: Tokens): string {
  const keys = Object.keys(tokens).sort((a, b) => b.length - a.length);
  let out = text;
  for (const key of keys) out = out.split(key).join(tokens[key]);
  return out;
}

/** Finds placeholders left after replacement (usually a typo in a template). */
export function leftoverTokens(text: string): string[] {
  return [...new Set(text.match(/__KDEV_[A-Z_]+?__/g) ?? [])];
}
