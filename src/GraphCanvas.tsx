import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import type { Graph } from './types'
import { mergeSim, stepSim, type SimNode } from './layout'

const NODE_R = 26

function clientToSvg(svg: SVGSVGElement, clientX: number, clientY: number, width: number, height: number) {
  const rect = svg.getBoundingClientRect()
  const sx = rect.width ? width / rect.width : 1
  const sy = rect.height ? height / rect.height : 1
  return { x: (clientX - rect.left) * sx, y: (clientY - rect.top) * sy }
}

function neighborIds(id: string | null, graph: Graph): Set<string> {
  const set = new Set<string>()
  if (!id) return set
  set.add(id)
  for (const edge of graph.edges) {
    if (edge.from === id) set.add(edge.to)
    if (edge.to === id) set.add(edge.from)
  }
  return set
}

function edgeGeometry(a: SimNode, b: SimNode) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist
  return {
    x1: a.x + ux * NODE_R,
    y1: a.y + uy * NODE_R,
    x2: b.x - ux * (NODE_R + 9),
    y2: b.y - uy * (NODE_R + 9),
    mx: (a.x + b.x) / 2,
    my: (a.y + b.y) / 2 - 10,
  }
}

function shortLabel(text: string): string {
  return text.length > 16 ? text.slice(0, 15) + '…' : text
}

export function exportGraphSvg(): void {
  const svg = document.getElementById('knots-graph')
  if (!(svg instanceof SVGSVGElement)) return
  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink')
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + clone.outerHTML
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'knots.svg'
  link.click()
  URL.revokeObjectURL(url)
}

interface Props {
  graph: Graph
  selectedId: string | null
  onSelect: (id: string | null) => void
}

export default function GraphCanvas({ graph, selectedId, onSelect }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const simRef = useRef<SimNode[]>([])
  const graphRef = useRef(graph)
  const dragRef = useRef<{ id: string; moved: boolean } | null>(null)
  const [size, setSize] = useState({ width: 640, height: 520 })
  const [nodes, setNodes] = useState<SimNode[]>([])

  graphRef.current = graph

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const apply = (wdt: number, hgt: number) => {
      const width = Math.max(320, wdt)
      const height = Math.max(360, hgt)
      setSize({ width, height })
    }
    apply(el.clientWidth, el.clientHeight)
    const obs = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      apply(entry.contentRect.width, entry.contentRect.height)
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    simRef.current = mergeSim(simRef.current, graph.nodes, size.width, size.height)
    setNodes(simRef.current.map((n) => ({ ...n })))
  }, [graph, size.width, size.height])

  useEffect(() => {
    let frame = 0
    const tick = () => {
      stepSim(simRef.current, graphRef.current.edges, size.width, size.height)
      setNodes(simRef.current.map((n) => ({ ...n })))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [size.width, size.height])

  const hot = neighborIds(selectedId, graph)
  const byId = new Map(nodes.map((n) => [n.id, n]))

  const onPointerDown = (event: PointerEvent<SVGGElement>, id: string) => {
    event.stopPropagation()
    const svg = svgRef.current
    if (!svg) return
    const node = simRef.current.find((n) => n.id === id)
    if (!node) return
    const pt = clientToSvg(svg, event.clientX, event.clientY, size.width, size.height)
    node.fx = pt.x
    node.fy = pt.y
    dragRef.current = { id, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: PointerEvent<SVGGElement>) => {
    const drag = dragRef.current
    const svg = svgRef.current
    if (!drag || !svg) return
    const node = simRef.current.find((n) => n.id === drag.id)
    if (!node) return
    const pt = clientToSvg(svg, event.clientX, event.clientY, size.width, size.height)
    if (node.fx != null && node.fy != null) {
      const dx = pt.x - node.fx
      const dy = pt.y - node.fy
      if (dx * dx + dy * dy > 16) drag.moved = true
    }
    node.fx = Math.min(size.width - NODE_R - 8, Math.max(NODE_R + 8, pt.x))
    node.fy = Math.min(size.height - NODE_R - 8, Math.max(NODE_R + 8, pt.y))
  }

  const onPointerUp = (event: PointerEvent<SVGGElement>, id: string) => {
    const drag = dragRef.current
    dragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    if (!drag || !drag.moved) {
      onSelect(selectedId === id ? null : id)
    }
  }

  const onDoubleClick = (event: MouseEvent<SVGGElement>, id: string) => {
    event.stopPropagation()
    const node = simRef.current.find((n) => n.id === id)
    if (!node) return
    node.fx = null
    node.fy = null
  }

  return (
    <div className="canvas-wrap" ref={wrapRef}>
      <svg
        id="knots-graph"
        ref={svgRef}
        className="graph-svg"
        viewBox={'0 0 ' + size.width + ' ' + size.height}
        width="100%"
        height="100%"
        role="img"
        aria-label="Causal and dependency graph"
        onPointerDown={() => onSelect(null)}
      >
        <rect x="0" y="0" width={size.width} height={size.height} className="canvas-bg" />
        <defs>
          <marker id="knots-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#d4b06a" />
          </marker>
          <marker id="knots-arrow-hot" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#f0c14b" />
          </marker>
        </defs>
        {graph.nodes.length === 0 && (
          <text x={size.width / 2} y={size.height / 2} className="canvas-empty" textAnchor="middle">
            Paste edges on the left to draw a graph
          </text>
        )}
        {graph.edges.map((edge, i) => {
          const a = byId.get(edge.from)
          const b = byId.get(edge.to)
          if (!a || !b) return null
          const geo = edgeGeometry(a, b)
          const active = !selectedId || hot.has(edge.from) && hot.has(edge.to)
          return (
            <g key={edge.from + '->' + edge.to + ':' + i} className={active ? 'edge' : 'edge dim'}>
              <line
                x1={geo.x1}
                y1={geo.y1}
                x2={geo.x2}
                y2={geo.y2}
                stroke={active ? '#d4b06a' : '#5a5344'}
                strokeWidth={active ? 1.8 : 1.1}
                markerEnd={active ? 'url(#knots-arrow-hot)' : 'url(#knots-arrow)'}
              />
              {edge.label && (
                <text x={geo.mx} y={geo.my} className="edge-label" textAnchor="middle">
                  {shortLabel(edge.label)}
                </text>
              )}
            </g>
          )
        })}
        {nodes.map((node) => {
          const active = !selectedId || hot.has(node.id)
          const selected = selectedId === node.id
          return (
            <g
              key={node.id}
              className={selected ? 'node selected' : active ? 'node' : 'node dim'}
              transform={'translate(' + node.x + ' ' + node.y + ')'}
              onPointerDown={(e) => onPointerDown(e, node.id)}
              onPointerMove={onPointerMove}
              onPointerUp={(e) => onPointerUp(e, node.id)}
              onDoubleClick={(e) => onDoubleClick(e, node.id)}
              style={{ cursor: 'grab' }}
            >
              <circle r={NODE_R} fill={selected ? '#f0c14b' : '#f3e6c4'} stroke={selected ? '#c46a2b' : '#0b6e6a'} strokeWidth={selected ? 3 : 2} />
              <text y={4} textAnchor="middle" className="node-label">
                {shortLabel(node.label)}
              </text>
              <title>{node.label}</title>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

