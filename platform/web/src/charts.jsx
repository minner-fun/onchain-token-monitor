import React, { useId, useState } from 'react'

// Line / area chart
export function Chart({ vals, color, w = 100, h = 28, fill = true, sw = 1.6, pad = 3 }) {
  const gid = useId().replace(/:/g, '')
  if (!vals || !vals.length) return <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} />
  const min = Math.min(...vals), max = Math.max(...vals)
  const flat = (max - min) < 1e-9, rng = flat ? 1 : (max - min), n = vals.length
  const X = (i) => pad + (n > 1 ? (i / (n - 1)) * (w - 2 * pad) : 0)
  const Y = (v) => flat ? h / 2 : (h - pad) - ((v - min) / rng) * (h - 2 * pad)
  let d = ''; vals.forEach((v, i) => { d += (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1) + ' ' })
  const area = d + 'L' + X(n - 1).toFixed(1) + ' ' + (h - pad) + ' L' + X(0).toFixed(1) + ' ' + (h - pad) + ' Z'
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" style={{ display: 'block' }}>
      {fill && (
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.26} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
      )}
      {fill && <path d={area} fill={`url(#${gid})`} stroke="none" />}
      <path d={d} fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round"
        strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

const mono = "'IBM Plex Mono',monospace"

// Price curve + hover crosshair / tooltip
export function PriceChart({ vals, up }) {
  const [hov, setHov] = useState(null)
  if (!vals || !vals.length) vals = [0]
  const n = vals.length, min = Math.min(...vals), max = Math.max(...vals), rng = (max - min) || 1, H = 92
  const yPct = (v) => (1 - (v - min) / rng) * 100
  const dayForIdx = (idx) => 'd' + (n - 1 - idx) // days before latest
  return (
    <div>
      <div style={{ position: 'relative', height: H + 'px' }}>
        <div style={{ position: 'absolute', inset: 0 }}><Chart vals={vals} color={up} w={520} h={H} sw={2} pad={3} /></div>
        <div style={{ position: 'absolute', top: 1, left: 2, fontSize: 10, color: '#6b727d', fontFamily: mono, pointerEvents: 'none' }}>High ${max.toFixed(3)}</div>
        <div style={{ position: 'absolute', bottom: 1, left: 2, fontSize: 10, color: '#6b727d', fontFamily: mono, pointerEvents: 'none' }}>Low ${min.toFixed(3)}</div>
        <div style={{ position: 'absolute', right: -3, top: `calc(${yPct(vals[n - 1]).toFixed(1)}% - 4px)`, width: 8, height: 8, borderRadius: '50%', background: up, boxShadow: `0 0 8px ${up}`, pointerEvents: 'none' }} />
        {hov != null && (() => {
          const v = vals[hov], L = (hov / (n - 1) * 100)
          return <>
            <div style={{ position: 'absolute', top: 0, bottom: 0, left: L + '%', width: 1, background: '#5a616b', pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', left: `calc(${L.toFixed(2)}% - 4px)`, top: `calc(${yPct(v).toFixed(1)}% - 4px)`, width: 8, height: 8, borderRadius: '50%', background: '#fff', border: `2px solid ${up}`, pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', left: L + '%', top: -4, transform: 'translate(-50%,-100%)', background: '#1c2128', border: '1px solid #2e353f', borderRadius: 6, padding: '4px 8px', fontSize: 11, fontFamily: mono, whiteSpace: 'nowrap', color: '#e8eaed', pointerEvents: 'none', zIndex: 3 }}>${v.toFixed(4)}  ·  {dayForIdx(hov)}</div>
          </>
        })()}
        <div style={{ position: 'absolute', inset: 0, cursor: 'crosshair' }}
          onMouseMove={(ev) => { const w = ev.currentTarget.clientWidth || 1; const f = Math.max(0, Math.min(1, (ev.nativeEvent.offsetX || 0) / w)); setHov(Math.round(f * (n - 1))) }}
          onMouseLeave={() => setHov(null)} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5 }}>
        <span style={{ fontSize: 10, color: '#5a616b', fontFamily: mono }}>earliest</span>
        <span style={{ fontSize: 10, color: '#5a616b', fontFamily: mono }}>{dayForIdx(Math.floor(n / 2))}</span>
        <span style={{ fontSize: 10, color: '#5a616b', fontFamily: mono }}>latest</span>
      </div>
    </div>
  )
}

// Demo sparkline data
export function genSpark(spec, n = 24) {
  if (!spec) return Array(n).fill(50)
  if (spec.raw) return spec.raw
  if (spec.flat) return Array(n).fill(50)
  const out = []
  for (let i = 0; i < n; i++) out.push(spec.base + spec.trend * i + spec.amp * Math.sin(i * 0.9 + spec.seed) * Math.cos(i * 0.42 + spec.seed))
  return out
}
export const defaultSpark = (role) => ({
  bunker: { flat: true }, operator: { base: 50, amp: 7, trend: 0, seed: 1 },
  wash: { base: 50, amp: 13, trend: 0, seed: 5 }, cex_depositor: { base: 55, amp: 8, trend: -0.7, seed: 9 },
  holder: { base: 30, amp: 5, trend: 1.6, seed: 12 },
})[role] || { base: 50, amp: 6, trend: 0, seed: 1 }
