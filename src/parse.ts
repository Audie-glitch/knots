import type { Graph, GraphEdge, GraphNode, ParseResult, SourceKind } from './types'

const EDGE_RE = /^(.+?)\s*(?:->|-->|→)\s*(.+?)(?:\s*:\s*(.*))?$/
const LABEL_RE = /^(.+?)\s*=\s*(.+)$/

function asId(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error('Each ' + field + ' must be a non-empty string')
  }
  return value.trim()
}

function optionalLabel(value: unknown): string | undefined {
  if (value == null) return undefined
  if (typeof value !== 'string') {
    throw new Error('labels must be strings')
  }
  const t = value.trim()
  return t || undefined
}

function collect(nodes: Map<string, GraphNode>, id: string, label?: string): void {
  const prev = nodes.get(id)
  const nextLabel = label || prev?.label || id
  nodes.set(id, { id, label: nextLabel })
}

function finish(nodes: Map<string, GraphNode>, edges: GraphEdge[], kind: SourceKind): ParseResult {
  return { ok: true, kind, graph: { nodes: [...nodes.values()], edges } }
}

export function parseSource(text: string): ParseResult {
  const trimmed = text.trim()
  if (!trimmed) {
    return { ok: true, kind: 'edges', graph: { nodes: [], edges: [] } }
  }
  if (trimmed.startsWith('{')) return parseJson(trimmed)
  return parseEdges(text)
}

export function detectKind(text: string): SourceKind {
  return text.trim().startsWith('{') ? 'json' : 'edges'
}

function parseEdges(text: string): ParseResult {
  const nodes = new Map<string, GraphNode>()
  const edges: GraphEdge[] = []
  const lines = text.split(/\r?\n/)

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? ''
    const line = raw.trim()
    if (!line || line.startsWith('#') || line.startsWith('//')) continue

    const edge = line.match(EDGE_RE)
    if (edge) {
      const from = (edge[1] ?? '').trim()
      const to = (edge[2] ?? '').trim()
      const label = (edge[3] ?? '').trim()
      if (!from || !to) {
        return { ok: false, kind: 'edges', error: 'Line ' + (i + 1) + ': both sides of -> are required.' }
      }
      collect(nodes, from)
      collect(nodes, to)
      edges.push(label ? { from, to, label } : { from, to })
      continue
    }

    const named = line.match(LABEL_RE)
    if (named) {
      const id = (named[1] ?? '').trim()
      const label = (named[2] ?? '').trim()
      if (!id) {
        return { ok: false, kind: 'edges', error: 'Line ' + (i + 1) + ': node id is empty.' }
      }
      collect(nodes, id, label || id)
      continue
    }

    collect(nodes, line)
  }

  return finish(nodes, edges, 'edges')
}

function parseJson(text: string): ParseResult {
  try {
    const data = JSON.parse(text) as { nodes?: unknown; edges?: unknown }
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, kind: 'json', error: 'JSON must be an object with optional nodes and edges arrays.' }
    }

    const nodes = new Map<string, GraphNode>()
    const edges: GraphEdge[] = []

    if (data.nodes !== undefined) {
      if (!Array.isArray(data.nodes)) {
        return { ok: false, kind: 'json', error: 'nodes must be an array.' }
      }
      for (const item of data.nodes) {
        if (!item || typeof item !== 'object') {
          return { ok: false, kind: 'json', error: 'each node must be an object with id.' }
        }
        const rec = item as { id?: unknown; label?: unknown }
        const id = asId(rec.id, 'node id')
        collect(nodes, id, optionalLabel(rec.label))
      }
    }

    if (data.edges !== undefined) {
      if (!Array.isArray(data.edges)) {
        return { ok: false, kind: 'json', error: 'edges must be an array.' }
      }
      for (const item of data.edges) {
        if (!item || typeof item !== 'object') {
          return { ok: false, kind: 'json', error: 'each edge must be an object with from and to.' }
        }
        const rec = item as { from?: unknown; to?: unknown; label?: unknown }
        const from = asId(rec.from, 'edge from')
        const to = asId(rec.to, 'edge to')
        const label = optionalLabel(rec.label)
        collect(nodes, from)
        collect(nodes, to)
        edges.push(label ? { from, to, label } : { from, to })
      }
    }

    return finish(nodes, edges, 'json')
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON'
    return { ok: false, kind: 'json', error: message }
  }
}

export function graphToEdgeList(graph: Graph): string {
  const connected = new Set<string>()
  const lines: string[] = []
  for (const edge of graph.edges) {
    connected.add(edge.from)
    connected.add(edge.to)
    lines.push(edge.label ? edge.from + ' -> ' + edge.to + ' : ' + edge.label : edge.from + ' -> ' + edge.to)
  }
  for (const node of graph.nodes) {
    if (connected.has(node.id)) continue
    lines.push(node.label && node.label !== node.id ? node.id + ' = ' + node.label : node.id)
  }
  return lines.join('\n')
}

export function graphToJson(graph: Graph): string {
  return JSON.stringify(
    {
      nodes: graph.nodes.map((n) => (n.label === n.id ? { id: n.id } : { id: n.id, label: n.label })),
      edges: graph.edges.map((e) => (e.label ? { from: e.from, to: e.to, label: e.label } : { from: e.from, to: e.to })),
    },
    null,
    2,
  )
}

export function addNodeToSource(source: string, id: string, label?: string): string {
  const kind = detectKind(source)
  const parsed = parseSource(source)
  const graph = parsed.ok ? parsed.graph : { nodes: [], edges: [] }
  const nextLabel = (label || id).trim()
  const exists = graph.nodes.some((n) => n.id === id)
  const nodes = exists
    ? graph.nodes.map((n) => (n.id === id ? { ...n, label: nextLabel } : n))
    : [...graph.nodes, { id, label: nextLabel }]
  const next = { nodes, edges: graph.edges }
  return kind === 'json' ? graphToJson(next) : graphToEdgeList(next)
}

export function addEdgeToSource(source: string, from: string, to: string, label?: string): string {
  const kind = detectKind(source)
  const parsed = parseSource(source)
  const graph = parsed.ok ? parsed.graph : { nodes: [], edges: [] }
  const nodes = new Map(graph.nodes.map((n) => [n.id, n] as const))
  if (!nodes.has(from)) nodes.set(from, { id: from, label: from })
  if (!nodes.has(to)) nodes.set(to, { id: to, label: to })
  const edge = label ? { from, to, label } : { from, to }
  const next = { nodes: [...nodes.values()], edges: [...graph.edges, edge] }
  return kind === 'json' ? graphToJson(next) : graphToEdgeList(next)
}
