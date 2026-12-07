import ts from "typescript"
import type { Check, Finding } from "../types"
import { getCodeChanges, TEST_FILE_PATTERN } from "../utils/line-check-helpers"

const checkId = "props/prefer-object-refinement"

export const propsSchemaCheck: Check = {
  checkId,
  group: "diff",
  async run(ctx) {
    const repo = ctx.source.pr?.repoFullName ?? ctx.source.repoFullName
    if (repo?.toLowerCase() !== "tscircuit/props") return []

    const findings: Finding[] = []
    for (const change of getCodeChanges(ctx)) {
      if (
        !change.filePath.startsWith("lib/") ||
        TEST_FILE_PATTERN.test(change.filePath) ||
        change.addedLines.length === 0
      ) {
        continue
      }
      const source = await ctx.source.readFile(change.filePath)
      if (source === null) continue
      const file = ts.createSourceFile(
        change.filePath,
        source,
        ts.ScriptTarget.Latest,
        true,
      )
      const zodNames = new Set<string>()
      for (const stmt of file.statements) {
        if (
          !ts.isImportDeclaration(stmt) ||
          !ts.isStringLiteral(stmt.moduleSpecifier) ||
          stmt.moduleSpecifier.text !== "zod" ||
          stmt.importClause?.isTypeOnly
        ) {
          continue
        }
        const bindings = stmt.importClause?.namedBindings
        if (!bindings) continue
        if (ts.isNamespaceImport(bindings)) zodNames.add(bindings.name.text)
        if (ts.isNamedImports(bindings)) {
          for (const binding of bindings.elements) {
            if (
              !binding.isTypeOnly &&
              (binding.propertyName ?? binding.name).text === "z"
            ) {
              zodNames.add(binding.name.text)
            }
          }
        }
      }

      const addedLines = new Set(change.addedLines.map(({ line }) => line))
      for (const stmt of file.statements) {
        if (
          !ts.isVariableStatement(stmt) ||
          !stmt.modifiers?.some(
            ({ kind }) => kind === ts.SyntaxKind.ExportKeyword,
          )
        ) {
          continue
        }
        for (const { initializer } of stmt.declarationList.declarations) {
          if (!initializer || !ts.isCallExpression(initializer)) continue
          const { expression: union } = initializer
          if (
            !ts.isPropertyAccessExpression(union) ||
            union.name.text !== "union" ||
            !ts.isIdentifier(union.expression) ||
            !zodNames.has(union.expression.text)
          ) {
            continue
          }
          const cases = initializer.arguments[0]
          if (
            !cases ||
            !ts.isArrayLiteralExpression(cases) ||
            cases.elements.length < 2
          )
            continue
          const allInlineObjects = cases.elements.every((branch) => {
            if (!ts.isCallExpression(branch)) return false
            const { expression: factory } = branch
            return (
              ts.isPropertyAccessExpression(factory) &&
              ts.isIdentifier(factory.expression) &&
              zodNames.has(factory.expression.text) &&
              ["object", "strictObject", "looseObject"].includes(
                factory.name.text,
              ) &&
              branch.arguments[0] !== undefined &&
              ts.isObjectLiteralExpression(branch.arguments[0])
            )
          })
          if (!allInlineObjects) continue
          const unionLine =
            file.getLineAndCharacterOfPosition(union.name.getStart(file)).line +
            1
          if (!addedLines.has(unionLine)) continue
          findings.push({
            checkId,
            level: "warn",
            filePath: change.filePath,
            line: unionLine,
            message:
              "If this union only enforces a rule between fields, keep one Zod object and use refine or superRefine so Props generation can use the object shape. Keep the union if the variants really need different shapes.",
            why: "Seve on Props #1106: keep the schema simple; use refine for validation.",
          })
        }
      }
    }
    return findings
  },
}
