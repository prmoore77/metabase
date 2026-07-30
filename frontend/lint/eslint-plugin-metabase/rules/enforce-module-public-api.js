/**
 * @fileoverview Modules with a public API (an index listing their exports)
 * must be imported through it. Outside the module, import the module root
 * alias (e.g. `metabase/settings`); inside the module, use relative imports —
 * a file importing its own module's alias creates a self-cycle through the
 * index.
 *
 * The flagged modules are declared in `frontend/lint/module-boundaries.mjs`
 * (`enforcePublicApi: true`) and passed to this rule as options by
 * eslint.config.mjs — the rule itself is registry-agnostic because this
 * plugin is CJS and the registry is ESM.
 */

module.exports = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Enforce importing modules with a public API through their index",
      category: "Best Practices",
      recommended: true,
    },
    schema: [
      {
        type: "object",
        properties: {
          modules: {
            type: "array",
            items: {
              type: "object",
              properties: {
                // Import alias of the module root, e.g. "metabase/settings"
                alias: { type: "string" },
                // Repo-relative module directory, e.g. "frontend/src/metabase/settings"
                modulePath: { type: "string" },
              },
              required: ["alias", "modulePath"],
              additionalProperties: false,
            },
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      useModuleIndex:
        "Import from the module's public interface ('{{alias}}') instead of a file inside it.",
      useRelativeImport:
        "Files inside a module must use relative imports, not the module's own '{{alias}}' alias.",
    },
  },
  create(context) {
    const modules = (context.options[0] && context.options[0].modules) || [];
    if (modules.length === 0) {
      return {};
    }

    const filename = context.filename.replaceAll("\\", "/");

    const checkSource = (sourceNode) => {
      const source = sourceNode && sourceNode.value;
      if (typeof source !== "string") {
        return;
      }
      for (const { alias, modulePath } of modules) {
        const isModuleFile = filename.includes(`/${modulePath}/`);
        if (source === alias) {
          if (isModuleFile) {
            context.report({
              node: sourceNode,
              messageId: "useRelativeImport",
              data: { alias },
            });
          }
          return;
        }
        if (source.startsWith(`${alias}/`)) {
          context.report({
            node: sourceNode,
            messageId: isModuleFile ? "useRelativeImport" : "useModuleIndex",
            data: { alias },
          });
          return;
        }
      }
    };

    return {
      ImportDeclaration(node) {
        checkSource(node.source);
      },
      ExportNamedDeclaration(node) {
        if (node.source) {
          checkSource(node.source);
        }
      },
      ExportAllDeclaration(node) {
        checkSource(node.source);
      },
      ImportExpression(node) {
        checkSource(node.source);
      },
    };
  },
};
