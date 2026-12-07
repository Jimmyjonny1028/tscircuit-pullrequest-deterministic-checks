import ts from "typescript"

export function isTestCall(call: ts.CallExpression): boolean {
  let callee = call.expression
  if (
    ts.isCallExpression(callee) &&
    ts.isPropertyAccessExpression(callee.expression) &&
    callee.expression.name.text === "each"
  ) {
    callee = callee.expression
  }
  while (ts.isPropertyAccessExpression(callee)) callee = callee.expression
  return ts.isIdentifier(callee) && ["test", "it"].includes(callee.text)
}
