import type { VarietyNode } from "@/domain/types";

/**
 * Traces all ancestor node IDs (following both primary `parentId` and hybrid
 * `secondaryParentId` bridges) up to the root species nodes for interactive tree highlighting.
 */
export function getAncestryLineageIds(
  nodes: VarietyNode[],
  targetId: string,
): Set<string> {
  const byId = new Map<string, VarietyNode>();
  for (const n of nodes) {
    byId.set(n.id, n);
  }

  const visited = new Set<string>();
  const stack: string[] = [targetId];

  while (stack.length > 0) {
    const currentId = stack.pop();
    if (!currentId || visited.has(currentId)) continue;
    const node = byId.get(currentId);
    if (!node) continue;

    visited.add(currentId);
    if (node.parentId) stack.push(node.parentId);
    if (node.secondaryParentId) stack.push(node.secondaryParentId);
  }

  return visited;
}
