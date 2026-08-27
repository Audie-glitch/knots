export interface SimNode {
  id: string
  label: string
  x: number
  y: number
  vx: number
  vy: number
  fx: number | null
  fy: number | null
}

export function mergeSim(
  current: SimNode[],
  ids: { id: string; label: string }[],
  width: number,
  height: number,
): SimNode[] {
  const prev = new Map(current.map((n) => [n.id, n]))
  const cx = width / 2
  const cy = height / 2
  const n = Math.max(ids.length, 1)
  return ids.map((item, i) => {
    const old = prev.get(item.id)
    if (old) return { ...old, label: item.label }
    const angle = (i / n) * Math.PI * 2 - Math.PI / 2
    const radius = Math.min(width, height) * 0.28
    return {
      id: item.id,
      label: item.label,
      x: cx + Math.cos(angle) * radius + (Math.random() - 0.5) * 12,
      y: cy + Math.sin(angle) * radius + (Math.random() - 0.5) * 12,
      vx: 0,
      vy: 0,
      fx: null,
      fy: null,
    }
  })
}

export function stepSim(
  nodes: SimNode[],
  edges: { from: string; to: string }[],
  width: number,
  height: number,
): void {
  const count = nodes.length
  if (count === 0) return
  const k = Math.sqrt((width * height) / count)
  const charge = k * k
  const rest = Math.max(90, k * 1.15)
  const damp = 0.78
  const byId = new Map(nodes.map((node) => [node.id, node]))

  for (let i = 0; i < count; i++) {
    const a = nodes[i]
    if (!a) continue
    for (let j = i + 1; j < count; j++) {
      const b = nodes[j]
      if (!b) continue
      let dx = b.x - a.x
      let dy = b.y - a.y
      let dist2 = dx * dx + dy * dy
      if (dist2 < 0.01) {
        dx = (Math.random() - 0.5) * 0.4
        dy = (Math.random() - 0.5) * 0.4
        dist2 = dx * dx + dy * dy
      }
      const dist = Math.sqrt(dist2)
      const force = charge / dist2
      const fx = (dx / dist) * force
      const fy = (dy / dist) * force
      a.vx -= fx
      a.vy -= fy
      b.vx += fx
      b.vy += fy
    }
  }

  for (const edge of edges) {
    const a = byId.get(edge.from)
    const b = byId.get(edge.to)
    if (!a || !b || a === b) continue
    const dx = b.x - a.x
    const dy = b.y - a.y
    const dist = Math.hypot(dx, dy) || 0.01
    const stretch = dist - rest
    const force = stretch * 0.045
    const fx = (dx / dist) * force
    const fy = (dy / dist) * force
    a.vx += fx
    a.vy += fy
    b.vx -= fx
    b.vy -= fy
  }

  const cx = width / 2
  const cy = height / 2
  const radius = 26
  for (const node of nodes) {
    node.vx += (cx - node.x) * 0.008
    node.vy += (cy - node.y) * 0.008
    if (node.fx != null && node.fy != null) {
      node.x = node.fx
      node.y = node.fy
      node.vx = 0
      node.vy = 0
    } else {
      node.vx *= damp
      node.vy *= damp
      node.x += node.vx
      node.y += node.vy
    }
    node.x = Math.min(width - radius - 8, Math.max(radius + 8, node.x))
    node.y = Math.min(height - radius - 8, Math.max(radius + 8, node.y))
  }
}
