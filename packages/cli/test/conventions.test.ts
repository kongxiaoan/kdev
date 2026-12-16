import { strict as assert } from "node:assert";
import { test } from "node:test";
import { checkNames, classify } from "../src/lib/conventions";

test("classify roles, tests and fakes", () => {
  assert.deepEqual(classify("HomeViewModel"), { name: "HomeViewModel", kind: "source", role: "ViewModel", layer: "presentation" });
  assert.equal(classify("TipRepositoryImpl").layer, "data");
  assert.equal(classify("TipRepository").layer, "domain");
  assert.equal(classify("Tip").role, "Entity");
  assert.deepEqual(classify("TipMapperTest"), { name: "TipMapperTest", kind: "test", role: "Test", layer: "data", subject: "TipMapper" });
  assert.equal(classify("FakeTipRepository").kind, "fake");
});

test("checkNames flags vague names, bad verbs and wrong layers", () => {
  const issues = checkNames([
    { name: "OrderManager" },
    { name: "FetchOrdersUseCase" },
    { name: "GetOrdersUseCase", layer: "domain" },
    { name: "OrderRepositoryImpl", layer: "domain" },
    { name: "orderDto" },
    { name: "OrderModel" },
    { name: "OrderDataSource" },
  ]);
  const by = (n: string) => issues.filter((i) => i.name === n);
  assert.equal(by("OrderManager")[0].severity, "error");
  assert.equal(by("FetchOrdersUseCase").length, 1);
  assert.equal(by("GetOrdersUseCase").length, 0);
  assert.match(by("OrderRepositoryImpl")[0].message, /data/);
  assert.equal(by("orderDto")[0].severity, "error");
  assert.equal(by("OrderModel")[0].severity, "warning");
  assert.match(by("OrderDataSource")[0].message, /Remote|Local/);
});
