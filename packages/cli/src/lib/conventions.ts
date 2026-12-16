/** Machine-readable naming rules from docs/conventions/mobile.md. */

export type Layer = "presentation" | "domain" | "data";

export interface Role {
  role: string;
  suffix: string;
  layer: Layer;
}

// Order matters: longer suffixes first (RepositoryImpl before Repository).
export const ROLES: Role[] = [
  { role: "Screen", suffix: "Screen", layer: "presentation" },
  { role: "ViewModel", suffix: "ViewModel", layer: "presentation" },
  { role: "UiState", suffix: "UiState", layer: "presentation" },
  { role: "UiAction", suffix: "UiAction", layer: "presentation" },
  { role: "UseCase", suffix: "UseCase", layer: "domain" },
  { role: "RepositoryImpl", suffix: "RepositoryImpl", layer: "data" },
  { role: "Repository", suffix: "Repository", layer: "domain" },
  { role: "RemoteDataSource", suffix: "RemoteDataSource", layer: "data" },
  { role: "LocalDataSource", suffix: "LocalDataSource", layer: "data" },
  { role: "Dto", suffix: "Dto", layer: "data" },
  { role: "Mapper", suffix: "Mapper", layer: "data" },
];

export const USECASE_VERBS = ["Get", "Create", "Update", "Delete", "Submit", "Validate", "Calculate", "Sync"];

// Vague suffixes that hide which layer a class belongs to.
const VAGUE: Record<string, string> = {
  Manager: "Repository (data access) or UseCase (business rule)",
  Helper: "a Mapper, a UseCase, or a function in core/",
  Util: "a function in core/",
  Utils: "functions in core/",
  Service: "RemoteDataSource (network) or UseCase (business rule)",
  Controller: "Screen + ViewModel",
  Fragment: "Screen",
  Activity: "Screen (Activities belong in app/)",
  DataSource: "RemoteDataSource or LocalDataSource",
};

export interface Classified {
  name: string;
  kind: "source" | "test" | "fake";
  role: string;
  layer?: Layer;
  /** The class under test, for tests and fakes. */
  subject?: string;
}

export function classify(name: string): Classified {
  if (name.length > 4 && name.endsWith("Test")) {
    const subject = name.slice(0, -4);
    return { name, kind: "test", role: "Test", layer: classify(subject).layer, subject };
  }
  if (/^Fake[A-Z]/.test(name)) {
    const subject = name.slice(4);
    return { name, kind: "fake", role: "Fake", layer: classify(subject).layer, subject };
  }
  const role = ROLES.find((r) => name.endsWith(r.suffix) && name.length > r.suffix.length);
  if (role) return { name, kind: "source", role: role.role, layer: role.layer };
  return { name, kind: "source", role: "Entity", layer: "domain" };
}

export interface NameIssue {
  name: string;
  severity: "error" | "warning";
  message: string;
}

/** Checks proposed class names; `layer` is where the caller plans to put the class, if known. */
export function checkNames(items: Array<{ name: string; layer?: Layer }>): NameIssue[] {
  const issues: NameIssue[] = [];
  for (const { name, layer } of items) {
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
      issues.push({ name, severity: "error", message: "Class names are PascalCase letters and digits." });
      continue;
    }
    const vague = Object.keys(VAGUE)
      .sort((a, b) => b.length - a.length)
      .find((s) => name.endsWith(s) && !ROLES.some((r) => name.endsWith(r.suffix)));
    if (vague) {
      issues.push({ name, severity: "error", message: `"${vague}" doesn't say which layer this is. Use ${VAGUE[vague]}.` });
      continue;
    }
    const c = classify(name);
    if (c.role === "UseCase") {
      const verb = USECASE_VERBS.find((v) => name.startsWith(v) && /[A-Z]/.test(name.charAt(v.length)));
      if (!verb) {
        issues.push({
          name,
          severity: "error",
          message: `UseCase names start with a verb from the list: ${USECASE_VERBS.join(", ")}. Add a new verb to docs/conventions/mobile.md first if none fits.`,
        });
      }
    }
    if (layer && c.layer && c.kind === "source" && layer !== c.layer) {
      issues.push({ name, severity: "error", message: `A ${c.role} belongs in ${c.layer}/, not ${layer}/.` });
    }
    if (c.role === "Entity" && /(?:Model|Entity|Data|Info|Bean)$/.test(name)) {
      issues.push({ name, severity: "warning", message: "Entities are plain nouns (Order, not OrderModel / OrderEntity)." });
    }
  }
  return issues;
}
