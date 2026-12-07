import { expect, test } from "bun:test"
import { runChecks } from "lib/index"
import { addedFileDiff, createMemorySource } from "./fixtures/memory-source"

test("warns for the exported inline object union reviewed in Props #1106", async () => {
  const filePath = "lib/simulation/simulation-ibis-model.ts"
  const code = [
    'import { z } from "zod"',
    "export const simulationIbisModelProps = z.union([",
    "  z.strictObject({ ...ibisModelWithAsset.shape, componentRef }),",
    "  z.strictObject({ ...ibisModelWithUrl.shape, componentRef }),",
    "])",
  ].join("\n")
  const report = await runChecks(
    createMemorySource({
      repoFullName: "tscircuit/props",
      files: { [filePath]: code },
      diffText: addedFileDiff(filePath, code),
    }),
    { checkIdPrefixes: ["props/prefer-object-refinement"] },
  )
  expect(report.errorCount).toBe(0)
  expect(report.warnCount).toBe(1)
  expect(report.findings[0]?.line).toBe(2)
})

test("leaves refinements, scalar unions, discriminated unions, and local helpers alone", async () => {
  const filePath = "lib/example.ts"
  const code = [
    'import { z } from "zod"',
    "export const value = z.union([z.string(), z.number()])",
    "export const variant = z.discriminatedUnion('kind', [z.object({ kind: z.literal('a') }), z.object({ kind: z.literal('b') })])",
    "export const model = z.object({ url: z.string().optional(), asset: z.string().optional() }).refine(({ url, asset }) => Boolean(url) !== Boolean(asset))",
    "const internal = z.union([z.object({ a: z.string() }), z.object({ b: z.string() })])",
  ].join("\n")
  const report = await runChecks(
    createMemorySource({
      repoFullName: "tscircuit/props",
      files: { [filePath]: code },
      diffText: addedFileDiff(filePath, code),
    }),
    { checkIdPrefixes: ["props/prefer-object-refinement"] },
  )
  expect(report.findings).toEqual([])
})

test("does not apply the Props convention to other repositories", async () => {
  const filePath = "lib/example.ts"
  const code =
    'import { z } from "zod"\nexport const model = z.union([z.object({}), z.strictObject({})])'
  const report = await runChecks(
    createMemorySource({
      repoFullName: "tscircuit/core",
      files: { [filePath]: code },
      diffText: addedFileDiff(filePath, code),
    }),
    { checkIdPrefixes: ["props/prefer-object-refinement"] },
  )
  expect(report.findings).toEqual([])
})

test("does not flag an existing union when only a later line changes", async () => {
  const filePath = "lib/example.ts"
  const code = [
    'import { z } from "zod"',
    "export const model = z.union([z.object({}), z.strictObject({})])",
    "export const label = 'new'",
  ].join("\n")
  const report = await runChecks(
    createMemorySource({
      repoFullName: "tscircuit/props",
      files: { [filePath]: code },
      diffText: [
        `diff --git a/${filePath} b/${filePath}`,
        `--- a/${filePath}`,
        `+++ b/${filePath}`,
        "@@ -3,1 +3,1 @@",
        "-export const label = 'old'",
        "+export const label = 'new'",
      ].join("\n"),
    }),
    { checkIdPrefixes: ["props/prefer-object-refinement"] },
  )
  expect(report.findings).toEqual([])
})
