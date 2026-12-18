/** Name helpers shared by prompts, validation and placeholder tokens. */

/** Splits "My Shop", "my-shop", "myShop", "MY_SHOP" into ["my", "shop"]. */
export function words(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

export const pascalCase = (s: string) => words(s).map(cap).join("");
export const camelCase = (s: string) => {
  const p = pascalCase(s);
  return p.charAt(0).toLowerCase() + p.slice(1);
};
export const snakeCase = (s: string) => words(s).join("_");
export const kebabCase = (s: string) => words(s).join("-");

/** Returns an error message, or undefined when the app name is usable. */
export function validateAppName(name: string): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) return "App name is required.";
  if (!/^[A-Za-z]/.test(trimmed)) return "App name must start with a letter.";
  if (!/^[A-Za-z0-9 _-]+$/.test(trimmed)) return "Use letters, digits, spaces, '-' or '_' only.";
  if (trimmed.length > 50) return "App name is too long (50 characters max).";
  return undefined;
}

// Segments that would break a Kotlin/Java package or a Dart library name.
const RESERVED = new Set([
  "abstract", "as", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const",
  "continue", "default", "do", "double", "else", "enum", "extends", "false", "final", "finally",
  "float", "for", "fun", "goto", "if", "implements", "import", "in", "instanceof", "int",
  "interface", "is", "long", "native", "new", "null", "object", "package", "private", "protected",
  "public", "return", "short", "static", "super", "switch", "synchronized", "this", "throw",
  "throws", "transient", "true", "try", "typealias", "val", "var", "void", "volatile", "when", "while",
]);

/**
 * App id rules: two or more dot-separated segments, each starting with a lowercase letter and
 * containing only lowercase letters, digits and underscores. That keeps it valid as an Android
 * package, an iOS bundle id and (last segment) a Dart package name.
 */
export function validateAppId(id: string): string | undefined {
  const trimmed = id.trim();
  if (!trimmed) return "App ID is required, e.g. com.example.myapp";
  if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(trimmed)) {
    return "Use reverse-domain style like com.example.myapp: at least two segments, each starting with a lowercase letter, using only a-z, 0-9 and _.";
  }
  const bad = trimmed.split(".").find((s) => RESERVED.has(s));
  if (bad) return `"${bad}" is a reserved word and can't be used as an App ID segment.`;
  return undefined;
}

export function defaultAppId(appName: string): string {
  let last = words(appName).join("").replace(/[^a-z0-9]/g, "");
  if (!/^[a-z]/.test(last)) last = `app${last}`;
  if (RESERVED.has(last)) last = `${last}app`;
  return `com.example.${last}`;
}

const RESERVED_MODULES = new Set(["app", "core", "features", "test", "tests", "src", "lib", "build", "gradle", "modules", "packages", "android", "ios", "flutter", "rn"]);

/** Module names: lowercase, start with a letter, letters/digits joined by - or _. */
export function validateModuleName(name: string): string | undefined {
  if (!/^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/.test(name)) return "Use lowercase letters and digits, optionally joined by - or _ (e.g. payment, user-profile).";
  if (name.length > 30) return "Module names are at most 30 characters.";
  if (RESERVED_MODULES.has(name) || RESERVED.has(name.replace(/[-_]/g, ""))) return `"${name}" is reserved; choose another name.`;
  return undefined;
}
