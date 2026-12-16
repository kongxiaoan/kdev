import { parse } from "yaml";

/** A feature spec (spec/features/<feature>.yaml); also the format of an analysis plan. */
export interface FeatureSpec {
  feature: string;
  tier: "T0" | "T1" | "T2" | "T3";
  reason?: string;
  platforms?: string[];
  screens?: Array<{ name: string; actions?: string[] }>;
  entities?: Array<{ name: string; fields?: Record<string, string> }>;
  repositories?: Array<{ name: string; methods?: string[] }>;
  dataSources?: Array<{ name: string }>;
  usecases?: Array<{ name: string; reason?: string }>;
  /** Existing code this feature reuses or changes. */
  relatesTo?: {
    reuse?: Array<{ feature: string; class: string; how?: string }>;
    changes?: Array<{ feature: string; class: string; change?: string }>;
  };
  /** Interfaces with more than one implementation, now or planned. */
  implementations?: Array<{ interface: string; now?: string[]; later?: string[]; reason?: string }>;
  /** Likely future changes and the seam left for them (without building them now). */
  extensionPoints?: Array<{ change: string; seam?: string; notNow?: string }>;
  tests?: Record<string, Array<{ id: string; given?: string; when?: string; then?: string }>>;
}

export function parseSpec(input: string | object): FeatureSpec {
  const value = typeof input === "string" ? parse(input) : input;
  if (!value || typeof value !== "object") throw new Error("The spec must be a YAML or JSON object.");
  return value as FeatureSpec;
}

const list = <T>(v: T[] | undefined | null): T[] => (Array.isArray(v) ? v : []);

/** Class names a spec declares, with the layer and role they get. */
export function declaredClasses(spec: FeatureSpec): Array<{ name: string; layer: "presentation" | "domain" | "data"; role: string }> {
  const out: Array<{ name: string; layer: "presentation" | "domain" | "data"; role: string }> = [];
  for (const s of list(spec.screens)) {
    out.push({ name: `${s.name}Screen`, layer: "presentation", role: "Screen" });
    if (spec.tier !== "T0") {
      out.push({ name: `${s.name}ViewModel`, layer: "presentation", role: "ViewModel" });
      out.push({ name: `${s.name}UiState`, layer: "presentation", role: "UiState" });
    }
  }
  for (const e of list(spec.entities)) out.push({ name: e.name, layer: "domain", role: "Entity" });
  for (const r of list(spec.repositories)) {
    out.push({ name: r.name, layer: "domain", role: "Repository" });
    out.push({ name: `${r.name}Impl`, layer: "data", role: "RepositoryImpl" });
  }
  for (const d of list(spec.dataSources)) out.push({ name: d.name, layer: "data", role: "DataSource" });
  for (const u of list(spec.usecases)) out.push({ name: u.name, layer: "domain", role: "UseCase" });
  for (const i of list(spec.implementations)) {
    for (const name of list(i.now)) {
      if (!out.some((c) => c.name === name)) out.push({ name, layer: "data", role: "Implementation" });
    }
  }
  return out;
}
