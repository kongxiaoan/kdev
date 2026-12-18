import { strict as assert } from "node:assert";
import { test } from "node:test";
import { camelCase, defaultAppId, kebabCase, pascalCase, snakeCase, validateAppId, validateAppName } from "../src/lib/names";
import { buildTokens, leftoverTokens, replaceTokens } from "../src/lib/tokens";
import { parsePlatforms } from "../src/commands/create-app";

test("case helpers", () => {
  for (const input of ["My Shop", "my-shop", "myShop", "MY_SHOP"]) {
    assert.equal(pascalCase(input), "MyShop");
    assert.equal(camelCase(input), "myShop");
    assert.equal(snakeCase(input), "my_shop");
    assert.equal(kebabCase(input), "my-shop");
  }
});

test("app id validation", () => {
  assert.equal(validateAppId("com.example.myshop"), undefined);
  assert.equal(validateAppId("com.example.my_shop2"), undefined);
  assert.ok(validateAppId("myshop"));
  assert.ok(validateAppId("com.Example.shop"));
  assert.ok(validateAppId("com.example.my-shop"));
  assert.ok(validateAppId("com.example.1shop"));
  assert.ok(validateAppId("com.example.new"));
  assert.equal(defaultAppId("My Shop"), "com.example.myshop");
  assert.equal(defaultAppId("2048 Game"), "com.example.app2048game");
});

test("app name validation", () => {
  assert.equal(validateAppName("My Shop"), undefined);
  assert.ok(validateAppName(""));
  assert.ok(validateAppName("1st"));
  assert.ok(validateAppName("Shop!"));
});

test("tokens", () => {
  const t = buildTokens({ appName: "My Shop", appId: "com.example.myshop", version: "0.1.0", outputDir: "apps/android" });
  assert.equal(
    replaceTokens("__KDEV_APP_ID_PATH__/__KDEV_APP_ID__/__KDEV_APP_ID_ORG__/__KDEV_APP_ID_LAST__/__KDEV_NAME_PASCAL__App", t),
    "com/example/myshop/com.example.myshop/com.example/myshop/MyShopApp",
  );
  assert.deepEqual(leftoverTokens("x __KDEV_TYPO__ y"), ["__KDEV_TYPO__"]);
});

test("platform parsing", () => {
  assert.deepEqual(parsePlatforms("rn, Android"), ["android", "rn"]);
  assert.deepEqual(parsePlatforms("all"), ["android", "ios", "flutter", "rn"]);
  assert.deepEqual(parsePlatforms("ios"), ["ios"]);
  assert.throws(() => parsePlatforms("web"));
});
