export interface GraphNode {
  id: string
  label: string
}

export interface GraphEdge {
  from: string
  to: string
  label?: string
}

export interface Graph {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export type SourceKind = 'edges' | 'json'

export interface ParseOk {
  ok: true
  graph: Graph
  kind: SourceKind
}

export interface ParseErr {
  ok: false
  error: string
  kind: SourceKind
}

export type ParseResult = ParseOk | ParseErr

export interface PersistPayload {
  source: string
}
