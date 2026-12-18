import { strict as assert } from "node:assert";
import { test } from "node:test";
import { buildBrief, validatePlan } from "../src/lib/analysis";
import { inventory } from "../src/lib/inventory";
import { readProject } from "../src/lib/project";
import { parseSpec } from "../src/lib/spec";
import { generateProject, templatesReady } from "./helpers";

const ORDER_T2 = `
feature: order
tier: T2
reason: Reads orders; filtering happens on the server.
screens:
  - name: OrderList
    actions: [Refresh]
entities:
  - name: Order
repositories:
  - name: OrderRepository
dataSources:
  - name: OrderRemoteDataSource
tests:
  OrderListViewModel:
    - { id: shows_orders_after_refresh }
`;

test("inventory, brief and plan validation on a generated project", { skip: !templatesReady && "templates not found" }, async () => {
  const { dir, cleanup } = await generateProject();
  try {
    const project = readProject(dir);
    const inv = inventory(project);
    const home = inv.find((f) => f.feature === "home")!;
    assert.equal(home.tier, "T3");
    assert.deepEqual(home.platforms.sort(), ["android", "flutter", "ios", "rn"]);
    for (const name of ["HomeScreen", "HomeViewModel", "GetTipsUseCase", "Tip", "TipRepository", "TipRepositoryImpl", "TipLocalDataSource", "TipMapper"]) {
      const c = home.classes.find((x) => x.name === name);
      assert.ok(c, `${name} in inventory`);
      assert.equal(c!.platforms.length, 4, `${name} on all platforms`);
    }
    assert.ok(!home.classes.some((c) => /Test$|^Fake/.test(c.name)), "tests and fakes are not inventory");

    const brief = buildBrief("Let users favorite tips and filter by favorites", project, inv);
    assert.match(brief, /## Analysis checklist/);
    assert.match(brief, /\| home \| T3 \|.*GetTipsUseCase/);
    assert.match(brief, /feature `home` \(matched “tip”[^)]*\): .*`GetTipsUseCase`.*`TipRepository`/);
    assert.ok(ok0(project, inv));

    const ok = validatePlan(parseSpec(ORDER_T2), project, inv);
    assert.equal(ok.ok, true, JSON.stringify(ok.issues));
    const paths = ok.files.map((f) => f.path);
    assert.ok(paths.includes("apps/android/app/src/main/java/com/example/myshop/features/order/data/OrderRepositoryImpl.kt"));
    assert.ok(paths.includes("apps/ios/MyShop/features/order/presentation/OrderListViewModel.swift"));
    assert.ok(paths.includes("apps/flutter/lib/features/order/domain/order_repository.dart"));
    assert.ok(paths.includes("apps/rn/src/features/order/presentation/OrderListScreen.tsx"));
    assert.ok(paths.includes("apps/flutter/test/features/order/presentation/order_list_view_model_test.dart"));
    assert.ok(paths.includes("apps/rn/__tests__/features/order/presentation/OrderListViewModel.test.ts"));

    const errors = (yaml: string) => validatePlan(parseSpec(yaml), project, inv).issues.filter((i) => i.severity === "error").map((i) => `${i.where}: ${i.message}`);

    assert.ok(errors(`${ORDER_T2}\nusecases:\n  - { name: GetOrdersUseCase }\n`).some((e) => /T2 has no business rules/.test(e)));
    assert.ok(errors(ORDER_T2.replace("tier: T2", "tier: T3")).some((e) => /T3 means/.test(e)));
    assert.ok(errors(ORDER_T2.replace("OrderRepository\n", "TipRepository\n")).some((e) => /Already exists in feature "home"/.test(e)));
    assert.ok(
      errors(`${ORDER_T2}\nrelatesTo:\n  reuse:\n    - { feature: home, class: HomeViewModel }\n`).some((e) => /Only another feature's domain/.test(e)),
    );
    assert.deepEqual(errors(`${ORDER_T2}\nrelatesTo:\n  reuse:\n    - { feature: home, class: TipRepository, how: show tips }\n`), []);
    assert.ok(errors(ORDER_T2.replace(/tests:[\s\S]*/, "")).some((e) => /OrderListViewModel: Every ViewModel/.test(e)));
    assert.ok(errors(ORDER_T2.replace("OrderRemoteDataSource", "OrderDataSource")).some((e) => /RemoteDataSource or LocalDataSource/.test(e)));
    assert.ok(errors(`${ORDER_T2}\nplatforms: [web]\n`).some((e) => /web is not a platform/.test(e)));
  } finally {
    cleanup();
  }
});

function ok0(project: ReturnType<typeof readProject>, inv: ReturnType<typeof inventory>): boolean {
  // Extending an existing feature: its existing files are "update", new ones "create".
  const r = validatePlan(
    parseSpec("feature: home\ntier: T2\nreason: add favorites\nscreens:\n  - name: Home\ntests:\n  HomeViewModel:\n    - { id: toggles_favorite_on_tap }\n"),
    project,
    inv,
  );
  const vmTest = r.files.find((f) => f.platform === "android" && f.class === "HomeViewModelTest");
  const vm = r.files.find((f) => f.platform === "flutter" && f.class === "HomeViewModel");
  return vmTest?.action === "update" && vm?.action === "update";
}

test("brief works outside a project", () => {
  const brief = buildBrief("A todo list app", undefined, []);
  assert.match(brief, /Not inside a kdev project/);
  assert.match(brief, /## Plan format/);
});
