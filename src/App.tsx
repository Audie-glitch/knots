import { useEffect, useMemo, useState } from 'react'
import GraphCanvas, { exportGraphSvg } from './GraphCanvas'
import { SAMPLE_EDGES } from './sample'
import { addEdgeToSource, addNodeToSource, graphToEdgeList, parseSource } from './parse'
import { loadSource, saveSource } from './storage'
import type { Graph } from './types'
import './App.css'

function emptyGraph(): Graph {
  return { nodes: [], edges: [] }
}

export default function App() {
  const [source, setSource] = useState(() => loadSource() ?? SAMPLE_EDGES)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [nodeId, setNodeId] = useState('')
  const [nodeLabel, setNodeLabel] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [reason, setReason] = useState('')
  const [toast, setToast] = useState<string | null>(null)
  const [stableGraph, setStableGraph] = useState<Graph>(() => {
    const first = parseSource(loadSource() ?? SAMPLE_EDGES)
    return first.ok ? first.graph : emptyGraph()
  })

  useEffect(() => {
    saveSource(source)
    const parsed = parseSource(source)
    if (parsed.ok) setStableGraph(parsed.graph)
  }, [source])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 1800)
    return () => window.clearTimeout(t)
  }, [toast])

  const parsed = useMemo(() => parseSource(source), [source])
  const graph = parsed.ok ? parsed.graph : stableGraph
  const selected = graph.nodes.find((n) => n.id === selectedId) ?? null

  const flash = (msg: string) => setToast(msg)

  const addNode = () => {
    const id = nodeId.trim()
    if (!id) return
    if (!parsed.ok) {
      flash('Fix the source first')
      return
    }
    setSource(addNodeToSource(source, id, nodeLabel.trim() || id))
    setNodeId('')
    setNodeLabel('')
    flash('Node added')
  }

  const addEdge = () => {
    const a = from.trim()
    const b = to.trim()
    if (!a || !b) return
    if (!parsed.ok) {
      flash('Fix the source first')
      return
    }
    setSource(addEdgeToSource(source, a, b, reason.trim() || undefined))
    setFrom('')
    setTo('')
    setReason('')
    flash('Edge added')
  }

  const copyEdges = async () => {
    const text = graphToEdgeList(graph)
    try {
      await navigator.clipboard.writeText(text)
      flash('Edge list copied')
    } catch {
      flash('Could not copy')
    }
  }

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <p className="mark">Knots</p>
          <h1>Knots</h1>
          <p className="tagline">A live graph from a text list. No diagram rebuild.</p>
        </div>
        <div className="top-actions no-print">
          <button type="button" className="btn ghost" onClick={() => setSource(SAMPLE_EDGES)}>
            Load sample
          </button>
          <button type="button" className="btn ghost" onClick={() => { setSource(''); setSelectedId(null) }}>
            Clear
          </button>
          <button type="button" className="btn ghost" onClick={() => { exportGraphSvg(); flash('SVG exported') }}>
            Export SVG
          </button>
          <button type="button" className="btn primary" onClick={() => void copyEdges()}>
            Copy edges
          </button>
        </div>
      </header>

      <div className="shell">
        <aside className="editor no-print">
          <div className="pane-head">
            <h2>Source</h2>
            <span className="pill">{parsed.kind === 'json' ? 'JSON' : 'Edge list'}</span>
          </div>
          <p className="hint">
            One edge per line: <code>Cause -&gt; Effect : why</code>. Or paste JSON with
            <code> nodes </code> and <code> edges </code>.
          </p>
          <textarea
            className="source"
            spellCheck={false}
            value={source}
            onChange={(e) => setSource(e.target.value)}
            aria-label="Graph source"
            placeholder={"Spec -> Design : product brief"}
          />
          {!parsed.ok && <p className="form-error">{parsed.error}</p>}
          <p className="status">
            {graph.nodes.length} nodes · {graph.edges.length} edges
            {selected ? ' · focused ' + selected.label : ''}
          </p>

          <form
            className="mini"
            onSubmit={(e) => {
              e.preventDefault()
              addNode()
            }}
          >
            <h3>Add a node</h3>
            <div className="fields">
              <label>
                Id
                <input value={nodeId} onChange={(e) => setNodeId(e.target.value)} placeholder="Legal" />
              </label>
              <label>
                Label <span className="opt">optional</span>
                <input value={nodeLabel} onChange={(e) => setNodeLabel(e.target.value)} placeholder="Legal review" />
              </label>
            </div>
            <button type="submit" className="btn primary" disabled={!nodeId.trim()}>
              Add node
            </button>
          </form>

          <form
            className="mini"
            onSubmit={(e) => {
              e.preventDefault()
              addEdge()
            }}
          >
            <h3>Add an edge</h3>
            <div className="fields">
              <label>
                From
                <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Design" />
              </label>
              <label>
                To
                <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="Copy" />
              </label>
            </div>
            <label>
              Reason <span className="opt">optional</span>
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="landing page" />
            </label>
            <button type="submit" className="btn primary" disabled={!from.trim() || !to.trim()}>
              Add edge
            </button>
          </form>
        </aside>

        <section className="stage">
          <div className="pane-head stage-head">
            <h2>Live graph</h2>
            <p className="muted">Drag a node. Click to highlight neighbors. Double-click to unpin.</p>
          </div>
          <GraphCanvas graph={graph} selectedId={selectedId} onSelect={setSelectedId} />
        </section>
      </div>

      {toast && <div className="toast no-print" role="status">{toast}</div>}
      <p className="colophon no-print">Local-only. Last graph is stored in this browser as knots-v1.</p>
    </div>
  )
}
