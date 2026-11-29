/**
 * Which direction each step spends its points in (`docs/STEPS.md`).
 *
 * Shared by the compiler and the verifier: both write a build's `tree`, and the
 * route has to describe the tree that ends up in the JSON. Deriving it in one
 * place is what stops `builds:verify` from publishing a tree whose route was
 * computed against the pre-repair checkpoints, or dropping the route entirely.
 *
 * Keyed by gate id because the page draws a *gate's* tree, repair included. A
 * geometry whose version does not match the checkpoint tree version cannot
 * describe the tree the page draws, so the route is dropped rather than
 * invented.
 */
import { stepRoute } from '../../src/core/builds/tree-route.ts';

/**
 * @param {object} options
 * @param {object} options.tree      build tree (checkpoints, endgame, …)
 * @param {object} options.gates     gate report keyed by gate id
 * @param {object} options.seed      build seed (for `tree.targets`)
 * @param {object|null} options.geometry committed tree geometry
 * @param {string} [options.treeVersion] version the checkpoints were planned on
 */
export function withRoute({ tree, gates, seed, geometry, treeVersion }) {
  if (!geometry || !gates) return tree;
  if (treeVersion && geometry.version !== treeVersion) return tree;
  const targets = seed.tree?.targets ?? [];
  const route = {};
  let previous = [];
  for (const [stepId, gate] of Object.entries(gates)) {
    const current = (gate.tree?.nodes ?? []).map((node) => node.id);
    if (current.length === 0) continue;
    const derived = stepRoute({
      nodes: geometry.nodes,
      edges: geometry.edges,
      previous,
      current,
      targets,
    });
    if (derived.limbs.length > 0) route[stepId] = derived;
    previous = current;
  }
  return Object.keys(route).length > 0 ? { ...tree, route } : tree;
}
