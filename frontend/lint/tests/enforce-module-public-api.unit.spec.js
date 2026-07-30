import { RuleTester } from "eslint";

import rule from "../eslint-plugin-metabase/rules/enforce-module-public-api";
import { getPublicApiModules } from "../module-boundaries.mjs";

const ruleTester = new RuleTester({
  languageOptions: { ecmaVersion: 2022, sourceType: "module" },
});

const options = [
  {
    modules: [
      {
        alias: "metabase/settings",
        modulePath: "frontend/src/metabase/settings",
      },
    ],
  },
];

const OUTSIDE_FILE = "/repo/frontend/src/metabase/admin/some-file.ts";
const INSIDE_FILE = "/repo/frontend/src/metabase/settings/use-setting.ts";

ruleTester.run("enforce-module-public-api", rule, {
  valid: [
    {
      name: "outside files import the module index",
      code: `import { useSetting } from "metabase/settings";`,
      filename: OUTSIDE_FILE,
      options,
    },
    {
      name: "module files import relatively",
      code: `import { getSetting } from "./selectors";`,
      filename: INSIDE_FILE,
      options,
    },
    {
      name: "unrelated deep imports are not the rule's business",
      code: `import { useToast } from "metabase/common/hooks/use-toast";`,
      filename: OUTSIDE_FILE,
      options,
    },
    {
      name: "an alias sharing the module prefix is not the module",
      code: `import { x } from "metabase/settings-page/util";`,
      filename: OUTSIDE_FILE,
      options,
    },
    {
      name: "no flagged modules, no checks",
      code: `import { settingsApi } from "metabase/settings/api";`,
      filename: OUTSIDE_FILE,
      options: [{ modules: [] }],
    },
  ],
  invalid: [
    {
      name: "outside files must not deep-import module files",
      code: `import { settingsApi } from "metabase/settings/api";`,
      filename: OUTSIDE_FILE,
      options,
      errors: [{ messageId: "useModuleIndex" }],
    },
    {
      name: "re-exports count as imports",
      code: `export * from "metabase/settings/selectors";`,
      filename: OUTSIDE_FILE,
      options,
      errors: [{ messageId: "useModuleIndex" }],
    },
    {
      name: "dynamic imports count as imports",
      code: `const load = () => import("metabase/settings/api");`,
      filename: OUTSIDE_FILE,
      options,
      errors: [{ messageId: "useModuleIndex" }],
    },
    {
      name: "module files must not deep-import via their own alias",
      code: `import { settingsApi } from "metabase/settings/api";`,
      filename: INSIDE_FILE,
      options,
      errors: [{ messageId: "useRelativeImport" }],
    },
    {
      name: "module files must not import their own index (self-cycle)",
      code: `import { useSetting } from "metabase/settings";`,
      filename: INSIDE_FILE,
      options,
      errors: [{ messageId: "useRelativeImport" }],
    },
  ],
});

describe("getPublicApiModules", () => {
  it("derives alias and modulePath from flagged elements", () => {
    const modules = getPublicApiModules();
    expect(modules).toContainEqual({
      alias: "metabase/settings",
      modulePath: "frontend/src/metabase/settings",
    });
  });

  it("rejects elements the alias derivation cannot handle", () => {
    expect(() =>
      getPublicApiModules([
        {
          type: "shared/thing",
          pattern: "enterprise/frontend/src/thing/**",
          enforcePublicApi: true,
        },
      ]),
    ).toThrow(/enforcePublicApi requires a folder element/);
    expect(() =>
      getPublicApiModules([
        {
          type: "shared/thing",
          pattern: "frontend/src/metabase/thing/**",
          mode: "full",
          enforcePublicApi: true,
        },
      ]),
    ).toThrow(/enforcePublicApi requires a folder element/);
  });
});
