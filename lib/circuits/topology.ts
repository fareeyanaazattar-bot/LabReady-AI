import type {
  Circuit,
  CircuitTopology,
  CircuitTopologyCurrentPath,
} from "./types";

export type TopologyValidationIssue = {
  code:
    | "missing-node"
    | "duplicate-node"
    | "missing-edge"
    | "duplicate-edge"
    | "unknown-component"
    | "disconnected-current-path"
    | "unknown-polarity-node"
    | "missing-terminal-node";
  message: string;
};

export function validateCircuitTopology(
  circuit: Circuit,
): readonly TopologyValidationIssue[] {
  const topology = circuit.topology;
  if (!topology) return [];

  const issues: TopologyValidationIssue[] = [];
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();
  const componentIds = new Set(circuit.components.map((component) => component.id));

  for (const node of topology.nodes) {
    if (nodeIds.has(node.id)) {
      issues.push({
        code: "duplicate-node",
        message: `${circuit.slug}: duplicate topology node ${node.id}`,
      });
    }
    nodeIds.add(node.id);
  }

  for (const edge of topology.edges) {
    if (edgeIds.has(edge.id)) {
      issues.push({
        code: "duplicate-edge",
        message: `${circuit.slug}: duplicate topology edge ${edge.id}`,
      });
    }
    edgeIds.add(edge.id);

    if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to)) {
      issues.push({
        code: "missing-node",
        message: `${circuit.slug}: edge ${edge.id} references a missing node`,
      });
    }
    if (edge.componentId && !componentIds.has(edge.componentId)) {
      issues.push({
        code: "unknown-component",
        message: `${circuit.slug}: edge ${edge.id} references unknown component ${edge.componentId}`,
      });
    }
  }

  for (const terminal of topology.terminals) {
    if (!nodeIds.has(terminal.nodeId)) {
      issues.push({
        code: "missing-terminal-node",
        message: `${circuit.slug}: terminal ${terminal.id} references missing node ${terminal.nodeId}`,
      });
    }
  }

  for (const reference of topology.voltageReferences) {
    if (
      !nodeIds.has(reference.positiveNode) ||
      !nodeIds.has(reference.negativeNode)
    ) {
      issues.push({
        code: "unknown-polarity-node",
        message: `${circuit.slug}: voltage reference ${reference.id} has a missing polarity node`,
      });
    }
  }

  for (const path of topology.currentPaths) {
    if (!isContiguousPath(path, topology)) {
      issues.push({
        code: "disconnected-current-path",
        message: `${circuit.slug}: current path ${path.id} is not contiguous in the topology`,
      });
    }
  }

  return issues;
}

function isContiguousPath(
  path: CircuitTopologyCurrentPath,
  topology: CircuitTopology,
): boolean {
  if (path.edgeIds.length === 0) return false;

  const edges = new Map(topology.edges.map((edge) => [edge.id, edge]));
  let priorEnd: string | undefined;

  for (const edgeId of path.edgeIds) {
    const edge = edges.get(edgeId);
    if (!edge) return false;

    const start = edge.direction === "forward" ? edge.from : edge.to;
    const end = edge.direction === "forward" ? edge.to : edge.from;
    if (priorEnd && start !== priorEnd) return false;
    priorEnd = end;
  }

  return true;
}
