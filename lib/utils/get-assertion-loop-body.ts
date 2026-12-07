import ts from "typescript"

export function getAssertionLoopBody(node: ts.Node): ts.Node | undefined {
  if (
    ts.isForStatement(node) ||
    ts.isForOfStatement(node) ||
    ts.isForInStatement(node) ||
    ts.isWhileStatement(node) ||
    ts.isDoStatement(node)
  ) {
    return node.statement
  }
  if (!ts.isCallExpression(node)) return
  const { expression, arguments: args } = node
  if (!ts.isPropertyAccessExpression(expression)) return
  if (!["forEach", "map"].includes(expression.name.text)) return
  const callback = args[0]
  if (
    callback &&
    (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))
  ) {
    return callback.body
  }
}
