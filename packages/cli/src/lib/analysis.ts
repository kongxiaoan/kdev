import * as fs from "node:fs";
import * as path from "node:path";
import { checkNames, NameIssue, USECASE_VERBS } from "./conventions";
import { InventoryFeature } from "./inventory";
import { pascalCase, snakeCase, words } from "./names";
import { KdevProject } from "./project";
import { declaredClasses, FeatureSpec } from "./spec";

/* ------------------------------------------------------------------ *
 * The brief: everything an agent needs to analyze one requirement.
 * The agent does the reasoning; kdev supplies rules, context and format.
 * ------------------------------------------------------------------ */

export const ARCHITECTURE = `### Layers

\`\`\`
presentation  →  domain  ←  data
\`\`\`

| Layer | Roles (class suffix) | Job |
|---|---|---|
| presentation | \`<Page>Screen\`, \`<Page>ViewModel\`, \`<Page>UiState\`, \`<Page>UiAction\` | Show state, forward user actions |
| domain | entity (plain noun), \`<Verb><Object>UseCase\`, \`<Entity>Repository\` (interface) | Business concepts and rules; no UI, network or database imports |
| data | \`<Entity>RepositoryImpl\`, \`<Entity>RemoteDataSource\`, \`<Entity>LocalDataSource\`, \`<Entity>Dto\`, \`<Entity>Mapper\` | Get and store data; implements domain interfaces |

Rules: dependencies point to domain; a ViewModel never calls a DataSource directly; every remote response goes through a Dto and a Mapper; dependencies are passed through constructors and wired in \`app/\` (\`AppContainer\`, or the Hilt module \`AppModule\` on Android); class names are identical on every platform (file names follow each language).

### Tiers: use only the layers a feature needs

| Tier | When | Roles |
|---|---|---|
| T0 | Display only, no state | Screen |
| T1 | UI state, no data access | + ViewModel, UiState |
| T2 | Reads/writes data, no business rules | + Repository, RepositoryImpl, DataSource(s), Dto, Mapper |
| T3 | Has business rules | + UseCase |

A UseCase is justified only if it (a) combines two or more Repositories, (b) holds a business rule — validation, calculation, permission, state transition — or (c) is shared by two or more ViewModels. A UseCase that forwards one call is over-engineering. UseCase verbs: ${USECASE_VERBS.join(", ")}.

### Across features

A feature may use another feature's **domain** (entity, Repository interface, UseCase), never its data or presentation classes. If something is used by several features, move it to \`core/\` instead of copying it.

### Interfaces and implementations

Every Repository is already an interface with a \`…Impl\` and a hand-written \`Fake…\` for tests; that is not "multiple implementations". Plan extra implementations only when the variation is real: remote + local (offline/cache), several providers (e.g. payment channels), or platform-specific capabilities. Otherwise keep one implementation and note the seam as an extension point.`;

const CHECKLIST = `1. **Understand it.** Restate the requirement as user-visible behavior, the data involved, and the rules. List anything ambiguous as an open question instead of guessing.
2. **Relation to the existing project.** Using "This project" above: which features, entities, repositories and use cases it touches. For each: reuse as is, extend (what changes), or new. Does it raise an existing feature's tier (e.g. a new rule turns T2 into T3)? Which existing tests change? Does it need another feature's domain (allowed) or its data/presentation (not allowed — move shared parts to \`core/\`)? Should it be a new feature or part of an existing one?
3. **Tier.** Pick T0–T3 using the table. If T3, say which UseCase condition (a, b or c) each UseCase meets.
4. **Future extension.** List the changes that are likely (more filters, paging, offline, another provider, another platform …). For each, name the seam that keeps it cheap later (a parameter object, a Repository method, a DataSource interface) and say explicitly what is NOT built now.
5. **Multiple implementations.** For each interface: one implementation now; several now (name them and why); or one now with a seam for later. Platform capabilities (camera, push, payments SDKs) go behind a domain interface with platform implementations.
6. **Platforms.** Which platforms in \`kdev.json\` are in scope, and what differs per platform (native SDKs, permissions, UI patterns). Class names stay the same everywhere.
7. **Plan.** Write the spec below, run \`kdev_validate_plan\` on it, fix every error, then present the plan.`;

const PLAN_FORMAT = `Present the plan to the user in this order:

1. **Summary**: one paragraph — what will be built and the tier.
2. **Relation to existing code**: reuse / extend / new, as a table.
3. **Decisions**: tier and UseCase justification; extension points (seam, and what is not built now); multiple implementations.
4. **Spec**: the YAML below, to be saved as \`spec/features/<feature>.yaml\`.
5. **Files per platform**: from \`kdev_validate_plan\` (\`files\`), plus changes to existing files.
6. **Test cases**: from the spec, with ids.
7. **Implementation order**: data → domain → presentation, per platform, tests first.
8. **Risks and open questions.**

Spec format (omit empty sections):

\`\`\`yaml
feature: order            # folder name: lowercase, digits, _
tier: T2                  # T0 | T1 | T2 | T3
reason: Reads orders, filtering happens on the server; no business rules.
platforms: [android, ios, flutter, rn]
screens:
  - name: OrderList       # → OrderListScreen, OrderListViewModel, OrderListUiState
    actions: [Refresh, FilterByStatus]
entities:
  - name: Order
    fields: { id: String, status: OrderStatus, total: Decimal }
repositories:
  - name: OrderRepository # → OrderRepository (domain) + OrderRepositoryImpl (data)
    methods: [getOrders(status?)]
dataSources:
  - name: OrderRemoteDataSource
usecases: []              # T3 only: - { name: SubmitOrderUseCase, reason: "(a) combines CartRepository and OrderRepository" }
relatesTo:
  reuse:   [{ feature: cart, class: CartRepository, how: "read the cart before submitting" }]
  changes: [{ feature: home, class: HomeScreen, change: "add an entry to the order list" }]
implementations:
  - interface: OrderRepository
    now: [OrderRepositoryImpl]
    later: [OrderLocalDataSource]
    reason: "Offline list is likely; the Impl can add a local source without touching domain"
extensionPoints:
  - change: More filters (date, amount)
    seam: OrderFilter value object passed to getOrders
    notNow: Only status filtering is built
tests:
  OrderListViewModel:
    - { id: shows_orders_after_refresh, given: "repository returns 2 orders", when: Refresh, then: "2 orders shown" }
\`\`\``;

export function relatedItems(requirement: string, inv: InventoryFeature[]): Array<{ feature: string; name?: string; matched: string }> {
  const tokens = new Set(
    (requirement.toLowerCase().match(/[a-z][a-z0-9]{2,}/g) ?? []).flatMap((t) => [t, t.replace(/(es|s)$/, "")]),
  );
  const hits: Array<{ feature: string; name?: string; matched: string }> = [];
  for (const f of inv) {
    if (tokens.has(f.feature) || tokens.has(f.feature.replace(/s$/, ""))) hits.push({ feature: f.feature, matched: f.feature });
    for (const c of f.classes) {
      const w = words(c.name).find((x) => x.length > 2 && tokens.has(x) && !["screen", "view", "model", "state", "repository", "impl", "data", "source", "remote", "local", "mapper", "dto", "use", "case"].includes(x));
      if (w) hits.push({ feature: f.feature, name: c.name, matched: w });
    }
  }
  return hits;
}

function groupRelated(related: Array<{ feature: string; name?: string; matched: string }>): string {
  const byFeature = new Map<string, { names: string[]; words: Set<string> }>();
  for (const r of related) {
    const g = byFeature.get(r.feature) ?? { names: [], words: new Set<string>() };
    if (r.name) g.names.push(r.name);
    g.words.add(r.matched);
    byFeature.set(r.feature, g);
  }
  return [...byFeature.entries()]
    .map(([feature, g]) => `- feature \`${feature}\` (matched ${[...g.words].map((w) => `“${w}”`).join(", ")})${g.names.length ? `: ${g.names.map((n) => `\`${n}\``).join(", ")}` : ""}`)
    .join("\n");
}

function projectSection(project: KdevProject, inv: InventoryFeature[]): string {
  const platforms = Object.keys(project.platforms);
  const rows = inv.map((f) => {
    const by = (role: string) => f.classes.filter((c) => c.role === role).map((c) => c.name).join(", ") || "—";
    const coverage = platforms.map((p) => (f.platforms.includes(p) ? p : `~~${p}~~`)).join(" ");
    return `| ${f.feature} | ${f.tier ?? "?"} | ${coverage} | ${by("Screen")} | ${by("Entity")} | ${by("Repository")} | ${by("UseCase")} |`;
  });
  return `- **App**: ${project.name} (\`${project.appId}\`), root \`${project.root}\`
- **Platforms**: ${platforms.map((p) => `${p} → \`${project.platforms[p].outputDir}\``).join(", ")}

| Feature | Tier | Platforms (struck = missing) | Screens | Entities | Repositories | UseCases |
|---|---|---|---|---|---|---|
${rows.join("\n") || "| (none yet) | | | | | | |"}

Feature specs live in \`spec/features/\`; read the ones you touch (or call \`kdev_list_features\` / \`kdev_where\`).`;
}

export function buildBrief(requirement: string, project?: KdevProject, inv: InventoryFeature[] = []): string {
  const related = project ? relatedItems(requirement, inv) : [];
  const relatedText = !project
    ? "No kdev project found here, so this is analysis for a new project. Treat every class as new."
    : related.length
      ? groupRelated(related)
      : "No name matches. Matching is by English words only: map the requirement's concepts to the features and classes above yourself.";

  return `# kdev requirement analysis

## Requirement

> ${requirement.trim().replace(/\n/g, "\n> ")}

## How to work

- Answer in the language the requirement is written in.
- Start with a short explanation of how this project's architecture applies to the requirement (the user may not know it), then follow the checklist.
- Don't write or change code until the user accepts the plan.

## The architecture in brief

${ARCHITECTURE}

## This project

${project ? projectSection(project, inv) : "Not inside a kdev project (no kdev.json)."}

## Possibly related existing code

${relatedText}

## Analysis checklist

${CHECKLIST}

## Plan format

${PLAN_FORMAT}
`;
}

/* ------------------------------------------------------------------ *
 * Plan validation
 * ------------------------------------------------------------------ */

export interface PlanIssue {
  severity: "error" | "warning" | "info";
  where: string;
  message: string;
}

export interface PlanFile {
  platform: string;
  path: string;
  kind: "source" | "test";
  /** create: new file; update: the file exists and the plan changes it. */
  action: "create" | "update";
  class: string;
}

export interface PlanResult {
  ok: boolean;
  issues: PlanIssue[];
  classes: ReturnType<typeof declaredClasses>;
  files: PlanFile[];
}

const list = <T>(v: T[] | undefined | null): T[] => (Array.isArray(v) ? v : []);

function fileFor(platform: string, project: KdevProject, feature: string, layer: string, name: string, test: boolean): string {
  const out = project.platforms[platform].outputDir;
  const appPath = project.appId.split(".").join("/");
  const app = pascalCase(project.name);
  const sub = `features/${feature}/${layer}`;
  switch (platform) {
    case "android":
      return `${out}/app/src/${test ? "test" : "main"}/java/${appPath}/${sub}/${name}${test ? "Test" : ""}.kt`;
    case "ios":
      return `${out}/${app}${test ? "Tests" : ""}/${sub}/${name}${test ? "Test" : ""}.swift`;
    case "flutter":
      return `${out}/${test ? "test" : "lib"}/${sub}/${snakeCase(name)}${test ? "_test" : ""}.dart`;
    case "rn":
      return test
        ? `${out}/__tests__/${sub}/${name}.test.ts`
        : `${out}/src/${sub}/${name}${name.endsWith("Screen") ? ".tsx" : ".ts"}`;
    default:
      return `${out}/${sub}/${name}`;
  }
}

export function validatePlan(spec: FeatureSpec, project?: KdevProject, inv: InventoryFeature[] = []): PlanResult {
  const issues: PlanIssue[] = [];
  const err = (where: string, message: string) => issues.push({ severity: "error", where, message });
  const warn = (where: string, message: string) => issues.push({ severity: "warning", where, message });
  const info = (where: string, message: string) => issues.push({ severity: "info", where, message });

  if (!spec.feature || !/^[a-z][a-z0-9_]*$/.test(spec.feature)) err("feature", "Use a lowercase folder name: letters, digits and _ (e.g. order, order_history).");
  if (!["T0", "T1", "T2", "T3"].includes(spec.tier)) err("tier", "tier must be T0, T1, T2 or T3.");
  if (!spec.reason) warn("reason", "Say in one sentence why this tier.");

  const screens = list(spec.screens), repos = list(spec.repositories), sources = list(spec.dataSources), usecases = list(spec.usecases);
  if (!screens.length && spec.tier !== "T3") warn("screens", "No screens: is this really a feature, or a change to an existing one?");
  for (const s of screens) if (/(Screen|ViewModel|UiState)$/.test(s.name ?? "")) err(`screens.${s.name}`, "Give the page name only (OrderList), not the class name.");

  // Tier ↔ layers
  if (spec.tier === "T0" || spec.tier === "T1") {
    if (repos.length || sources.length || usecases.length) err("tier", `${spec.tier} has no data access: remove repositories, dataSources and usecases, or raise the tier.`);
  }
  if (spec.tier === "T2") {
    if (!repos.length && !list(spec.relatesTo?.reuse).length) err("repositories", "T2 reads or writes data: declare a Repository, or reuse an existing one under relatesTo.reuse.");
    if (repos.length && !sources.length) err("dataSources", "Each new Repository needs a RemoteDataSource and/or LocalDataSource.");
    if (usecases.length) err("usecases", "T2 has no business rules, so no UseCase. Raise the tier to T3 if a rule exists.");
  }
  if (spec.tier === "T3") {
    if (!usecases.length) err("usecases", "T3 means there is a business rule: declare the UseCase that holds it.");
    for (const u of usecases) {
      if (!u.reason || !/\(?[abc]\)?|combine|rule|shared|valid|calculat|permission|state/i.test(u.reason)) {
        warn(`usecases.${u.name}`, "Say which condition justifies it: (a) combines repositories, (b) business rule, (c) shared by ViewModels.");
      }
    }
  }
  for (const r of repos) if (!/Repository$/.test(r.name)) err(`repositories.${r.name}`, "Repository names end with Repository (the Impl is added automatically).");
  for (const d of sources) if (!/(Remote|Local)DataSource$/.test(d.name)) err(`dataSources.${d.name}`, "DataSource names end with RemoteDataSource or LocalDataSource.");

  // Names
  const classes = declaredClasses(spec);
  const nameIssues: NameIssue[] = checkNames(classes.filter((c) => c.role !== "Implementation").map(({ name, layer }) => ({ name, layer })));
  for (const n of nameIssues) issues.push({ severity: n.severity, where: n.name, message: n.message });
  const seen = new Set<string>();
  for (const c of classes) {
    if (seen.has(c.name)) err(c.name, "Declared twice.");
    seen.add(c.name);
  }

  // Relation to existing code
  const reused = new Set(list(spec.relatesTo?.reuse).map((r) => r.class));
  const existing = new Map<string, InventoryFeature>();
  for (const f of inv) for (const c of f.classes) existing.set(c.name, f);
  for (const c of classes) {
    const owner = existing.get(c.name);
    if (!owner) continue;
    if (owner.feature === spec.feature) info(c.name, `Already exists in feature ${owner.feature}; the plan extends it.`);
    else if (!reused.has(c.name)) err(c.name, `Already exists in feature "${owner.feature}". Reuse it (list it under relatesTo.reuse and don't redeclare it) or choose another name.`);
  }
  for (const r of list(spec.relatesTo?.reuse)) {
    const owner = existing.get(r.class);
    if (inv.length && !owner) warn(`relatesTo.reuse.${r.class}`, "Not found in the project.");
    if (owner && owner.feature !== spec.feature) {
      const role = owner.classes.find((c) => c.name === r.class);
      if (role && role.layer !== "domain") err(`relatesTo.reuse.${r.class}`, `Only another feature's domain can be used; ${r.class} is ${role.layer}. Depend on its Repository/UseCase instead, or move shared code to core/.`);
    }
  }
  if (inv.some((f) => f.feature === spec.feature) && !classes.some((c) => existing.get(c.name)?.feature === spec.feature)) {
    info("feature", `Feature "${spec.feature}" already exists; make sure this plan is meant to extend it.`);
  }

  // Implementations and extension points
  for (const i of list(spec.implementations)) {
    if (!seen.has(i.interface) && !existing.has(i.interface)) warn(`implementations.${i.interface}`, "Interface is neither declared in this plan nor found in the project.");
    if (list(i.now).length > 1 && !i.reason) warn(`implementations.${i.interface}`, "Several implementations now: say why each is needed now.");
    if (!list(i.now).length && !list(i.later).length) warn(`implementations.${i.interface}`, "List at least one implementation (now or later).");
  }
  for (const e of list(spec.extensionPoints)) if (!e.notNow) info(`extensionPoints.${e.change}`, "Say what is deliberately not built now.");

  // Tests
  const tests = spec.tests ?? {};
  const ids = new Set<string>();
  for (const [cls, cases] of Object.entries(tests)) {
    if (!seen.has(cls) && !existing.has(cls)) warn(`tests.${cls}`, "Tests a class that is not declared in the plan.");
    for (const t of list(cases)) {
      if (!/^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(t.id ?? "")) err(`tests.${cls}`, `Test id "${t.id}" must be snake_case with at least two words.`);
      if (ids.has(t.id)) err(`tests.${cls}`, `Test id "${t.id}" is used twice.`);
      ids.add(t.id);
    }
  }
  for (const c of classes) {
    if ((c.role === "ViewModel" || c.role === "UseCase") && !list(tests[c.name]).length) err(`tests.${c.name}`, `Every ${c.role} needs at least one test case.`);
    if (c.role === "Repository" && !list(tests[`${c.name.replace(/Repository$/, "")}Mapper`]).length && sources.some((d) => d.name.endsWith("RemoteDataSource"))) {
      info(`tests`, `Consider a Mapper test for ${c.name.replace(/Repository$/, "")}Mapper (remote data goes through a Dto and a Mapper).`);
    }
  }

  // Platforms and file plan
  const files: PlanFile[] = [];
  const add = (f: Omit<PlanFile, "action">) => {
    const exists = project ? fs.existsSync(path.join(project.root, f.path)) : false;
    files.push({ ...f, action: exists ? "update" : "create" });
  };
  if (project) {
    const all = Object.keys(project.platforms);
    const targets = list(spec.platforms).length ? list(spec.platforms) : all;
    for (const p of targets) if (!all.includes(p)) err("platforms", `${p} is not a platform of this project (${all.join(", ")}).`);
    for (const p of targets.filter((x) => all.includes(x))) {
      for (const c of classes) {
        const owner = existing.get(c.name);
        if (owner && owner.feature !== spec.feature) continue; // reused from another feature, not touched
        add({ platform: p, kind: "source", class: c.name, path: fileFor(p, project, spec.feature, c.layer, c.name, false) });
      }
      for (const cls of Object.keys(tests)) {
        const c = classes.find((x) => x.name === cls);
        const layer = c?.layer ?? existing.get(cls)?.classes.find((x) => x.name === cls)?.layer ?? "presentation";
        add({ platform: p, kind: "test", class: `${cls}Test`, path: fileFor(p, project, spec.feature, layer, cls, true) });
      }
    }
  }

  return { ok: !issues.some((i) => i.severity === "error"), issues, classes, files };
}
