import React, { useEffect, useState } from 'react'
import {
  C, MINT, colors, ROLE, STANCE, ROLE_ORDER, short, fmt, fmtUsd, relTime,
  statusMeta, deltaColor, deltaKindFromStatus, statusFromVerdict, defaultStatusText, stanceColor,
} from './theme.js'
import { Chart, PriceChart, genSpark, defaultSpark } from './charts.jsx'
import { useMonitor, fetchDetail } from './api.js'

const mono = "'IBM Plex Mono',monospace"
const FLIP = false
const c = colors(FLIP)

function useClock() {
  const [t, setT] = useState('—')
  useEffect(() => {
    const f = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); setT(p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds())) }
    f(); const id = setInterval(f, 1000); return () => clearInterval(id)
  }, [])
  return t
}
const copy = (text) => { try { navigator.clipboard.writeText(text) } catch (e) {} }

// ---------------- normalize events ----------------
function normEvents(events) {
  const now = Date.now() / 1000
  return events.map((e) => {
    const sevRaw = String(e.severity || e.sev || '').toLowerCase(), type = String(e.type || '').toLowerCase()
    let sev = 'good'
    if (/critical|crit/.test(sevRaw) || /bunker_out|supply_unlock/.test(type)) sev = 'crit'
    else if (/warn/.test(sevRaw) || /flow_flip|heavy_sell|cex_deposit|wash/.test(type)) sev = 'warn'
    const rel = e.ts ? relTime(Math.max(0, Math.floor((now - e.ts) / 60))) : (e.time || '')
    return { sev, rel, clock: e.time || '', title: e.title || '', detail: e.detail || '', addr: e.addr }
  })
}

// ==================================================================== TOP BAR
function TopBar({ source, clock, riskActive }) {
  const [cp, setCp] = useState(false)
  const srcMeta = ({ loading: { t: 'connecting…', col: C.DIM }, api: { t: 'live API', col: C.GREEN }, error: { t: 'API error · demo', col: C.ORANGE } })[source] || { t: 'demo data', col: C.DIM }
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 20, display: 'flex', alignItems: 'center', gap: 14, padding: '13px 26px', background: 'rgba(12,14,17,.86)', backdropFilter: 'blur(10px)', borderBottom: '1px solid #1c2128', flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, borderRadius: 9, background: 'linear-gradient(135deg,#2a2f3a,#181c22)', border: '1px solid #333a45', fontFamily: mono, fontWeight: 600, fontSize: 16 }}>◎</div>
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.25 }}>
        <div style={{ fontSize: 15, fontWeight: 600 }}>On-Chain Token Monitor</div>
        <div style={{ fontSize: 11.5, color: '#6b727d', fontFamily: mono, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span>Solana</span><span style={{ color: '#3a414c' }}>·</span>
          <span title={MINT}>{short(MINT)}</span>
          <span onClick={() => { copy(MINT); setCp(true); setTimeout(() => setCp(false), 1400) }} style={{ cursor: 'pointer', color: '#5b9dff', userSelect: 'none' }}>{cp ? 'copied ✓' : 'copy'}</span>
        </div>
      </div>
      <div style={{ flex: 1 }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 8, background: '#16191f', border: '1px solid #242a32' }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: srcMeta.col }} />
        <span style={{ fontSize: 11, color: '#9aa1ac' }}>{srcMeta.t}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '5px 11px', borderRadius: 20, background: '#16191f', border: '1px solid #242a32' }}>
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: C.GREEN, animation: 'bp-pulse 1.8s ease-in-out infinite' }} />
        <span style={{ fontSize: 11.5, color: '#9aa1ac', fontFamily: mono }}>polling</span>
        <span style={{ fontSize: 11.5, color: '#e8eaed', fontFamily: mono, fontWeight: 500 }}>{clock}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '5px 11px', borderRadius: 8, background: riskActive ? '#2a0f0f' : '#231a10', border: '1px solid ' + (riskActive ? '#6e2222' : '#4a3818') }}>
        <span style={{ fontSize: 11, color: '#7a8089' }}>Risk</span>
        <span style={{ fontSize: 12, fontWeight: 600, color: riskActive ? '#ff8585' : '#ffa53d' }}>{riskActive ? 'High · treasury outflow' : 'Medium · distribution active · treasury idle'}</span>
      </div>
    </div>
  )
}

// ==================================================================== MARKET
function MarketCard({ ov }) {
  const up = (ov.change_24h ?? 0) >= 0
  const seg = (() => { const s = ov.supply || {}; return [
    { pct: s.locked_pct ?? 75, color: '#d4a93f', label: 'Locked', sub: 'locked until listing', showPct: true },
    { pct: s.parked_pct ?? 20, color: '#8a7bd8', label: 'Parked', sub: 'project-held · dormant', showPct: true },
    { pct: s.float_pct ?? 5, color: '#3fd17a', label: 'Float', sub: `active float ~${s.real_float_pct ?? 1.5}%`, showPct: false },
  ] })()
  const card = { background: C.card, border: '1px solid #232932', borderRadius: 14, padding: '22px 24px' }
  const stat = (t, v) => <div style={{ background: '#0f1216', border: '1px solid #1e242c', borderRadius: 10, padding: '13px 15px' }}><div style={{ fontSize: 11, color: '#7a8089', marginBottom: 6 }}>{t}</div><div style={{ fontSize: 19, fontWeight: 600, fontFamily: mono }}>{v}</div></div>
  return (
    <div style={card}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#9aa1ac', letterSpacing: 1.2 }}>Market overview</span>
        <span style={{ fontSize: 10.5, color: '#5a616b', fontFamily: mono, letterSpacing: 1 }}>MARKET</span>
        <div style={{ flex: 1, height: 1, background: '#1f242c' }} />
        <span style={{ fontSize: 11, color: '#6b727d', fontFamily: mono }}>price ~60s · balances ~10m · flow ~5m</span>
      </div>
      <div style={{ display: 'flex', gap: 26, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 200 }}>
          <div style={{ fontSize: 12, color: '#7a8089', marginBottom: 4 }}>Price / USD</div>
          <div style={{ fontSize: 46, fontWeight: 600, fontFamily: mono, lineHeight: 1, letterSpacing: -1 }}>${Number(ov.price_usd ?? 0).toFixed(4)}</div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 10, padding: '4px 10px', borderRadius: 7, background: (up ? c.up : c.down) + '18', border: '1px solid ' + (up ? c.up : c.down) + '44' }}>
            <span style={{ fontSize: 13, color: up ? c.up : c.down }}>{up ? '▲' : '▼'}</span>
            <span style={{ fontSize: 13, fontWeight: 600, fontFamily: mono, color: up ? c.up : c.down }}>{Math.abs(ov.change_24h ?? 0).toFixed(1)}%</span>
            <span style={{ fontSize: 11.5, color: '#7a8089' }}>24h</span>
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 280 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 11, color: '#6b727d' }}>range low → ATH → retrace</span>
            <span style={{ fontSize: 11, color: '#6b727d', fontFamily: mono }}>ATH ${Number(ov.ath ?? 0).toFixed(3)} · {ov.ath_date || '—'}</span>
          </div>
          <PriceChart vals={ov.price_history && ov.price_history.length ? ov.price_history : [Number(ov.price_usd ?? 0)]} up={c.up} />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginTop: 20 }}>
        {stat('24h volume', fmtUsd(ov.vol_24h))}
        {stat('FDV', fmtUsd(ov.fdv))}
        {stat('All-time high', '$' + Number(ov.ath ?? 0).toFixed(3))}
        {stat('Total supply', Number(ov.total_supply ?? 1e9).toLocaleString('en-US'))}
      </div>
      <div style={{ marginTop: 22, paddingTop: 20, borderTop: '1px solid #1f242c' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 12 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Supply structure</span>
          <span style={{ fontSize: 11.5, color: '#ff8a5c' }}>~95% locked / dormant · active float only ~{(ov.supply || {}).real_float_pct ?? 1.5}%</span>
        </div>
        <div style={{ display: 'flex', height: 34, borderRadius: 8, overflow: 'hidden', border: '1px solid #232932' }}>
          {seg.map((s, i) => (
            <div key={i} title={s.label + ' ' + s.pct + '%'} style={{ width: s.pct + '%', background: s.color, display: 'flex', alignItems: 'center', padding: '0 12px', minWidth: 0 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#0c0e11', fontFamily: mono, whiteSpace: 'nowrap', overflow: 'hidden' }}>{s.showPct ? s.pct + '%' : ''}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 22, marginTop: 12, flexWrap: 'wrap' }}>
          {seg.map((s, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: s.color }} />
              <span style={{ fontSize: 12, color: '#c4cad3' }}>{s.label}</span>
              <span style={{ fontSize: 11.5, color: '#6b727d', fontFamily: mono }}>{s.sub}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ==================================================================== HOLDERS
const ROLE_C = { bunker: '#d4a93f', operator: '#a987ff', wash: '#4fd6d0', cex_depositor: '#ff9a52', holder: '#5b9dff', cex: '#ff9a52', pool: '#57c8b0', other: '#6b7280' }

function HoldersCard({ data }) {
  const d = data || {}, m = d.metrics || {}, hs = (d.holders || []).slice(0, 12)
  const newCount = (d.new_holders || []).length
  const card = { background: C.card, border: '1px solid #232932', borderRadius: 14, padding: '20px 22px' }
  const stat = (t, v, sub) => (
    <div style={{ background: '#0f1216', border: '1px solid #1e242c', borderRadius: 10, padding: '11px 14px' }}>
      <div style={{ fontSize: 11, color: '#7a8089', marginBottom: 5 }}>{t}</div>
      <div style={{ fontSize: 18, fontWeight: 600, fontFamily: mono }}>{v}</div>
      {sub && <div style={{ fontSize: 10.5, color: '#5a616b', marginTop: 2 }}>{sub}</div>}
    </div>
  )
  return (
    <div style={card}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#9aa1ac', letterSpacing: 1.2 }}>Holders</span>
        <span style={{ fontSize: 10.5, color: '#5a616b', fontFamily: mono, letterSpacing: 1 }}>TOP HOLDERS</span>
        <div style={{ flex: 1, height: 1, background: '#1f242c' }} />
        {newCount > 0 && <span style={{ fontSize: 11, color: '#ffa53d' }}>⚠ {newCount} new large holders</span>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 16 }}>
        {stat('Top-10 share', (m.top10_share_pct ?? '—') + '%', 'incl. treasury')}
        {stat('Circulating', m.circulating ? (m.circulating / 1e6).toFixed(1) + 'M' : '—', 'supply − locked')}
        {stat('Float concentration', (m.float_top_share_pct ?? '—') + '%', 'top float wallets / circulating')}
      </div>
      <div style={{ border: '1px solid #1f242c', borderRadius: 11, overflow: 'hidden' }}>
        {hs.map((h) => {
          const col = ROLE_C[h.role] || '#6b7280'
          const dUp = h.delta != null && h.delta > 0, dDn = h.delta != null && h.delta < 0
          return (
            <div key={h.rank} style={{ display: 'grid', gridTemplateColumns: '26px minmax(0,1fr) 120px 120px', alignItems: 'center', gap: 12, padding: '9px 14px', borderBottom: '1px solid #161a20', background: h.is_new ? '#1a1712' : 'transparent' }}>
              <span style={{ fontSize: 11.5, color: '#6b727d', fontFamily: mono }}>#{h.rank}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                <span style={{ flex: 'none', width: 7, height: 7, borderRadius: '50%', background: col }} />
                <span style={{ fontSize: 12.5, color: '#e8eaed', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.label || short(h.owner)}</span>
                {h.is_new && <span style={{ flex: 'none', fontSize: 9.5, fontWeight: 600, color: '#0c0e11', background: '#ffa53d', padding: '1px 6px', borderRadius: 10 }}>NEW</span>}
              </div>
              <div style={{ textAlign: 'right', fontFamily: mono }}>
                <div style={{ fontSize: 12.5, color: '#e8eaed' }}>{fmt(Math.round(h.balance))}</div>
                <div style={{ fontSize: 10.5, color: '#5a616b' }}>{h.pct_supply}%</div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 11, fontFamily: mono, color: dUp ? c.up : (dDn ? c.down : '#5a616b') }}>
                {h.delta == null ? '—' : (dUp ? '↑ +' : '↓ ') + fmt(Math.round(Math.abs(h.delta))) + ' tokens'}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ==================================================================== ADDRESS GROUPS
function AddressRow({ a, breachAddr, onOpen }) {
  const [hover, setHover] = useState(false)
  const [cp, setCp] = useState(false)
  const meta = ROLE[a.role] || ROLE.holder
  const isHit = breachAddr && a.addr === breachAddr
  const kind = isHit ? 'alert' : (a.status_kind || statusFromVerdict(a.role, a.stance || a.status))
  const sm = isHit ? { glyph: '⚠', color: C.RED } : statusMeta(kind, FLIP)
  const sparkVals = Array.isArray(a.spark) && a.spark.length ? a.spark : genSpark(defaultSpark(a.role))
  const balText = a.balance != null ? fmt(isHit ? a.balance - 1000000 : a.balance) + ' tokens' : '—'
  const dKind = deltaKindFromStatus(kind)
  return (
    <div onClick={() => onOpen(a.addr)} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 150px 104px 168px 14px', alignItems: 'center', gap: 14, padding: '11px 16px', borderBottom: '1px solid #161a20', cursor: 'pointer', background: isHit ? '#211414' : (hover ? '#171b21' : 'transparent') }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
        <span style={{ flex: 'none', width: 8, height: 8, borderRadius: '50%', background: meta.color, boxShadow: `0 0 0 3px ${meta.color}22` }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.label || short(a.addr)}</div>
          {!hover ? (
            <div style={{ fontSize: 11, color: '#6b727d', fontFamily: mono }}>{a.tier} · {short(a.addr)}</div>
          ) : (
            <div onClick={(e) => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap', marginTop: 3 }}>
              <span style={{ fontSize: 10.5, color: '#9aa1ac', fontFamily: mono, wordBreak: 'break-all' }}>{a.addr}</span>
              <span onClick={(e) => { e.stopPropagation(); copy(a.addr); setCp(true); setTimeout(() => setCp(false), 1400) }} style={{ flex: 'none', fontSize: 10.5, color: '#5b9dff', cursor: 'pointer', fontFamily: mono }}>{cp ? 'copied ✓' : 'copy address'}</span>
              <a href={'https://solscan.io/account/' + a.addr} target="_blank" onClick={(e) => e.stopPropagation()} style={{ flex: 'none', fontSize: 10.5, color: '#5b9dff', textDecoration: 'none', fontFamily: mono }}>solscan ↗</a>
            </div>
          )}
        </div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontSize: 13, fontFamily: mono, color: isHit ? C.RED : (a.balance != null ? '#e8eaed' : '#5a616b') }}>{balText}</div>
        <div style={{ fontSize: 10.5, color: '#5a616b' }}>{isHit ? '⚠ outflow detected' : (a.note || '')}</div>
      </div>
      <div style={{ height: 28, opacity: 0.95 }}><Chart vals={sparkVals} color={sm.color} w={88} h={28} fill={false} sw={1.6} /></div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 20, background: sm.color + '18', border: '1px solid ' + sm.color + '44' }}>
          <span style={{ fontSize: 12, color: sm.color }}>{sm.glyph}</span>
          <span style={{ fontSize: 11.5, fontWeight: 500, color: sm.color }}>{isHit ? 'sent 1M ↓' : (a.status_text || defaultStatusText(kind))}</span>
        </span>
        <span style={{ fontSize: 10.5, color: isHit ? C.RED : deltaColor(dKind, FLIP), fontFamily: mono }}>{isHit ? '−1,000,000 tokens → CEX' : (a.delta_label || '—')}</span>
      </div>
      <span style={{ fontSize: 16, color: '#3a414c' }}>›</span>
    </div>
  )
}

function AddressGroups({ addresses, breachAddr, onOpen }) {
  return (
    <div style={{ flex: '1.75 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#9aa1ac', letterSpacing: 1.2 }}>Watchlist</span>
        <span style={{ fontSize: 10.5, color: '#5a616b', fontFamily: mono, letterSpacing: 1 }}>WATCHLIST</span>
        <div style={{ flex: 1, minWidth: 20 }} />
        <div style={{ display: 'flex', gap: 13, flexWrap: 'wrap', fontSize: 11, color: '#7a8089' }}>
          <span style={{ color: '#57c8b0' }}>✓ dormant</span><span style={{ color: c.up }}>↑ buy</span><span style={{ color: c.down }}>↓ sell</span><span style={{ color: '#6b7280' }}>─ wash</span><span style={{ color: '#ffa53d' }}>⚠ alert</span>
        </div>
      </div>
      {ROLE_ORDER.map((role) => {
        const meta = ROLE[role]; const rows = addresses.filter((a) => a.role === role)
        if (!rows.length) return null
        const breached = breachAddr && rows.some((a) => a.addr === breachAddr)
        const st = STANCE[role]; const sc = breached ? C.RED : stanceColor(role, FLIP)
        return (
          <div key={role} style={{ background: C.card, border: '1px solid ' + (breached ? '#8a2a2a' : (role === 'bunker' ? '#4a3a18' : '#232932')), borderRadius: 13, overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '13px 16px', background: breached ? '#2a1414' : meta.color + '0c', borderBottom: '1px solid #1f242c' }}>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, borderRadius: 8, background: meta.color + '1c', fontSize: 15 }}>{meta.icon}</span>
              <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.3, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: meta.color }}>{meta.name}</span>
                  <span style={{ fontSize: 11, color: '#6b727d', fontFamily: mono, padding: '1px 7px', borderRadius: 20, background: '#0f1216', border: '1px solid #242a32' }}>{rows.length}</span>
                </div>
                <span style={{ fontSize: 11, color: '#6b727d' }}>{meta.desc}</span>
              </div>
              <div style={{ flex: 1, minWidth: 8 }} />
              <span style={{ display: 'inline-flex', flex: 'none', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 20, background: sc + '14', border: '1px solid ' + sc + '33' }}>
                <span style={{ fontSize: 11, color: '#7a8089' }}>stance</span>
                <span style={{ fontSize: 12, color: sc }}>{breached ? '⚠' : st.glyph}</span>
                <span style={{ fontSize: 12, fontWeight: 600, color: sc }}>{breached ? 'outflow alert' : st.text}</span>
              </span>
            </div>
            {rows.map((a) => <AddressRow key={a.addr} a={a} breachAddr={breachAddr} onOpen={onOpen} />)}
          </div>
        )
      })}
    </div>
  )
}

// ==================================================================== EVENT FEED
function EventFeed({ events }) {
  const [filter, setFilter] = useState('all')
  let evs = normEvents(events)
  if (filter !== 'all') evs = evs.filter((e) => e.sev === filter)
  evs.sort((a, b) => ((b.sev === 'crit') ? 1 : 0) - ((a.sev === 'crit') ? 1 : 0))
  const sevColor = (s) => s === 'crit' ? C.RED : (s === 'warn' ? C.ORANGE : c.up)
  const filters = [{ k: 'all', l: 'all' }, { k: 'crit', l: '🔴 critical' }, { k: 'warn', l: '🟠 warn' }]
  return (
    <div style={{ flex: '1 1 340px', minWidth: 300, position: 'sticky', top: 78 }}>
      <div style={{ background: C.card, border: '1px solid #232932', borderRadius: 13, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '14px 16px', borderBottom: '1px solid #1f242c', flexWrap: 'wrap' }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: C.GREEN, animation: 'bp-pulse 1.8s ease-in-out infinite' }} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Event feed</span>
          <div style={{ flex: 1 }} />
          <div style={{ display: 'flex', gap: 2, padding: 2, borderRadius: 8, background: '#0f1216', border: '1px solid #242a32' }}>
            {filters.map((f) => <span key={f.k} onClick={() => setFilter(f.k)} style={{ fontSize: 11, padding: '3px 9px', borderRadius: 6, cursor: 'pointer', background: filter === f.k ? '#2a2f3a' : 'transparent', color: filter === f.k ? '#e8eaed' : '#7a8089' }}>{f.l}</span>)}
          </div>
        </div>
        <div style={{ maxHeight: 760, overflowY: 'auto', padding: '6px 0' }}>
          {evs.length === 0 && <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: 12, color: '#5a616b' }}>no events at this level</div>}
          {evs.map((e, i) => {
            const sc = sevColor(e.sev), latest = i === 0
            return (
              <div key={i} style={{ display: 'flex', gap: 12, padding: '11px 16px', background: latest ? '#15191f' : 'transparent', borderLeft: '2px solid ' + (latest ? sc : 'transparent') }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 3 }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: sc, boxShadow: `0 0 0 3px ${sc}22` }} />
                  <span style={{ width: 1, flex: 1, background: '#222831', marginTop: 5 }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                    <span title={e.clock} style={{ fontSize: 11, color: '#9aa1ac', fontFamily: mono }}>{e.rel}</span>
                    <span style={{ fontSize: 10, fontWeight: 600, color: sc, letterSpacing: 0.5 }}>{e.sev === 'crit' ? 'CRITICAL' : (e.sev === 'warn' ? 'WARN' : 'INFO')}</span>
                    {latest && <span style={{ fontSize: 9.5, fontWeight: 600, color: '#0c0e11', background: sc, padding: '1px 6px', borderRadius: 10 }}>latest</span>}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 500, marginTop: 2 }}>{e.title}</div>
                  <div style={{ fontSize: 11.5, color: '#7a8089', marginTop: 2, fontFamily: mono, lineHeight: 1.5 }}>{e.detail}</div>
                  <a href={'https://solscan.io/token/' + MINT} target="_blank" style={{ display: 'inline-block', marginTop: 5, fontSize: 11, color: '#5b9dff', fontFamily: mono, textDecoration: 'none' }}>tx ↗</a>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ==================================================================== BANNER
function Banner({ breach }) {
  if (!breach) return null
  return (
    <div style={{ background: 'linear-gradient(90deg,#3c1414,#280e0e)', borderBottom: '1px solid #6e2222' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: '14px 26px', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <span style={{ flex: 'none', width: 12, height: 12, borderRadius: '50%', background: '#ff4d4d', boxShadow: '0 0 12px #ff4d4d', animation: 'bp-alarm 1s ease-in-out infinite' }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#ff8585' }}>🔴 Treasury wallet outflow — top risk signal (supply unlock)</div>
          <div style={{ fontSize: 12, color: '#e0b5b5', fontFamily: mono, marginTop: 3 }}>{breach.detail}</div>
        </div>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: '#c98a8a', fontFamily: mono }}>{breach.rel}</span>
        <a href={'https://solscan.io/account/' + (breach.addr || '')} target="_blank" style={{ fontSize: 12, color: '#ff9a9a', textDecoration: 'none', fontFamily: mono, padding: '5px 12px', border: '1px solid #6e2222', borderRadius: 7 }}>view tx ↗</a>
      </div>
    </div>
  )
}

// ==================================================================== DETAIL
function Detail({ addr, row, onBack }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState(false)
  const [cp, setCp] = useState(false)
  useEffect(() => { let s = false; setD(null); setErr(false); fetchDetail(addr).then((j) => !s && setD(j)).catch(() => !s && setErr(true)); return () => { s = true } }, [addr])
  const meta = ROLE[(d && d.role) || (row && row.role) || 'holder'] || ROLE.holder
  const label = (d && d.label) || (row && row.label) || short(addr)
  const tier = (d && d.tier) || (row && row.tier) || ''
  const curve = (d && d.balance_curve) || []
  const dBP = (n) => n == null ? '—' : (n > 0 ? '+' : '') + fmt(Math.round(n)) + ' tokens'
  const vmeta = (v) => { const k = statusFromVerdict('operator', v); const m = statusMeta(k === 'buy' ? 'buy' : (k === 'sell' ? 'sell' : 'neutral'), FLIP); return m }
  const card = { background: C.card, border: '1px solid #232932', borderRadius: 13, padding: '18px 20px' }
  return (
    <div>
      <div style={{ position: 'sticky', top: 0, zIndex: 20, display: 'flex', alignItems: 'center', gap: 14, padding: '13px 26px', background: 'rgba(12,14,17,.86)', backdropFilter: 'blur(10px)', borderBottom: '1px solid #1c2128' }}>
        <span onClick={onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13, color: '#9aa1ac', padding: '6px 12px', borderRadius: 8, background: '#16191f', border: '1px solid #242a32' }}>← back</span>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 11.5, color: '#6b727d', fontFamily: mono }}>balance history recorded since deploy</span>
      </div>
      <div style={{ maxWidth: 1080, margin: '0 auto', padding: '24px 26px 60px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ background: C.card, border: '1px solid ' + ((d && d.role) === 'bunker' ? '#4a3a18' : '#232932'), borderRadius: 14, padding: '20px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 42, height: 42, borderRadius: 11, background: meta.color + '1c', fontSize: 21 }}>{meta.icon}</span>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 20, fontWeight: 600 }}>{label}</span>
                <span style={{ fontSize: 11, fontWeight: 600, color: meta.color, padding: '2px 9px', borderRadius: 20, background: meta.color + '1c' }}>{tier}</span>
                <span style={{ fontSize: 12, color: meta.color }}>{meta.name}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: '#7a8089', fontFamily: mono, wordBreak: 'break-all' }}>{addr}</span>
                <span onClick={() => { copy(addr); setCp(true); setTimeout(() => setCp(false), 1400) }} style={{ cursor: 'pointer', fontSize: 11, color: '#5b9dff', fontFamily: mono }}>{cp ? 'copied ✓' : 'copy'}</span>
                <a href={'https://solscan.io/account/' + addr} target="_blank" style={{ fontSize: 11, color: '#5b9dff', textDecoration: 'none', fontFamily: mono }}>solscan ↗</a>
              </div>
            </div>
          </div>
        </div>

        {err && <div style={{ ...card, color: '#ffa53d' }}>API unavailable — detail not loaded.</div>}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 16 }}>
          <div style={card}><div style={{ fontSize: 11.5, color: '#7a8089', marginBottom: 6 }}>Current balance</div><div style={{ fontSize: 30, fontWeight: 600, fontFamily: mono, lineHeight: 1 }}>{d && d.balance != null ? fmt(Math.round(d.balance)) + ' tokens' : '— tokens'}</div><div style={{ fontSize: 13, color: '#9aa1ac', fontFamily: mono, marginTop: 6 }}>≈ {(d && d.balance_usd) || '—'}</div></div>
          <div style={card}><div style={{ fontSize: 11.5, color: '#7a8089', marginBottom: 6 }}>7d change</div><div style={{ fontSize: 21, fontWeight: 600, fontFamily: mono, color: d && d.delta_7d > 0 ? c.up : (d && d.delta_7d < 0 ? c.down : C.DIM) }}>{d ? dBP(d.delta_7d) : '—'}</div></div>
          <div style={card}><div style={{ fontSize: 11.5, color: '#7a8089', marginBottom: 6 }}>30d change</div><div style={{ fontSize: 21, fontWeight: 600, fontFamily: mono, color: d && d.delta_30d > 0 ? c.up : (d && d.delta_30d < 0 ? c.down : C.DIM) }}>{d ? dBP(d.delta_30d) : '—'}</div></div>
        </div>

        <div style={card}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 14 }}><span style={{ fontSize: 13, fontWeight: 600 }}>Balance curve</span><span style={{ fontSize: 11.5, color: '#6b727d' }}>recorded since deploy{curve.length ? '' : ' (not enough data yet)'}</span></div>
          <Chart vals={curve.length ? curve.map((p) => p.balance) : [0, 0]} color={meta.color} w={1000} h={120} sw={2.2} pad={4} />
        </div>

        <div>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Rolling net flow</div>
          {d && d.has_windows ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 14 }}>
              {d.windows.map((w, i) => {
                const m = vmeta(w.verdict); const net = w.net_usd || 0
                return (
                  <div key={i} style={card}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, fontFamily: mono }}>{w.window}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 20, background: m.color + '18', border: '1px solid ' + m.color + '44' }}><span style={{ fontSize: 12, color: m.color }}>{m.glyph}</span><span style={{ fontSize: 11.5, fontWeight: 600, color: m.color }}>{w.verdict}</span></span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}><span style={{ color: '#7a8089' }}>Bought</span><span style={{ fontFamily: mono, color: c.up }}>{fmtUsd(w.bought_usd)}</span></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 10 }}><span style={{ color: '#7a8089' }}>Sold</span><span style={{ fontFamily: mono, color: c.down }}>{fmtUsd(w.sold_usd)}</span></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 9, borderTop: '1px solid #1f242c' }}><span style={{ fontSize: 12, color: '#9aa1ac' }}>Net</span><span style={{ fontSize: 14, fontWeight: 600, fontFamily: mono, color: net > 0 ? c.up : (net < 0 ? c.down : C.DIM) }}>{(net > 0 ? '+' : '') + fmtUsd(net)}</span></div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div style={{ ...card, fontSize: 13, color: '#7a8089', lineHeight: 1.6 }}>No market-making / net-flow signal for this wallet.</div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16 }}>
          <CounterCard title="↘ Inflow sources" titleColor={c.up} items={(d && d.inflow) || []} barColor={c.up} />
          <CounterCard title="↗ Outflow destinations" titleColor={c.down} items={(d && d.outflow) || []} barColor={c.down} />
        </div>

        <div style={{ background: C.card, border: '1px solid #232932', borderRadius: 13, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid #1f242c', fontSize: 13, fontWeight: 600 }}>Recent transactions</div>
          {((d && d.recent_txs) || []).slice(0, 12).map((t, i) => {
            const isIn = t.dir === 'in'; const col = isIn ? c.up : c.down
            return (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '74px 80px minmax(0,1fr) 130px 40px', alignItems: 'center', gap: 12, padding: '11px 18px', borderBottom: '1px solid #161a20' }}>
                <span style={{ fontSize: 12, color: '#7a8089', fontFamily: mono }}>{t.ts ? new Date(t.ts * 1000).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit' }) : ''}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 8px', borderRadius: 6, background: col + '18', fontSize: 11, fontWeight: 600, color: col, width: 'fit-content' }}>{isIn ? '↘ in' : '↗ out'}</span>
                <span style={{ fontSize: 13, color: '#c4cad3' }}>{t.counterparty}</span>
                <span style={{ fontSize: 13, fontFamily: mono, color: col, textAlign: 'right' }}>{fmt(Math.round(t.amount))} tokens</span>
                <a href={'https://solscan.io/tx/' + (t.tx || '')} target="_blank" style={{ fontSize: 11, color: '#5b9dff', textDecoration: 'none', fontFamily: mono, textAlign: 'right' }}>tx ↗</a>
              </div>
            )
          })}
          {(!d || !(d.recent_txs || []).length) && <div style={{ padding: '20px 18px', fontSize: 12.5, color: '#5a616b' }}>No recent transactions.</div>}
        </div>
      </div>
    </div>
  )
}

function CounterCard({ title, titleColor, items, barColor }) {
  const max = Math.max(1, ...items.map((x) => x.amount || 0))
  return (
    <div style={{ background: C.card, border: '1px solid #232932', borderRadius: 13, padding: '18px 20px' }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14, color: titleColor }}>{title}</div>
      {items.length === 0 && <div style={{ fontSize: 12.5, color: '#5a616b' }}>—</div>}
      {items.map((it, i) => (
        <div key={i} style={{ marginBottom: 13 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
            <span style={{ fontSize: 12.5, color: '#c4cad3' }}>{it.counterparty}</span>
            <span style={{ fontSize: 12, fontFamily: mono, color: '#9aa1ac' }}>{fmt(Math.round(it.amount))} tokens</span>
          </div>
          <div style={{ height: 6, borderRadius: 4, background: '#0f1216', overflow: 'hidden' }}><div style={{ width: (it.amount / max * 100) + '%', height: '100%', background: barColor, opacity: 0.7 }} /></div>
        </div>
      ))}
    </div>
  )
}

// ==================================================================== APP
export default function App() {
  const { source, overview, addresses, events, holders } = useMonitor()
  const clock = useClock()
  const [view, setView] = useState('cockpit')
  const [sel, setSel] = useState(null)

  const critEvent = normEvents(events).find((e) => e.sev === 'crit')
  const breach = critEvent ? { addr: critEvent.addr, detail: critEvent.detail || critEvent.title, rel: critEvent.rel } : null

  if (view === 'detail' && sel) {
    const row = addresses.find((a) => a.addr === sel)
    return <Detail addr={sel} row={row} onBack={() => setView('cockpit')} />
  }
  return (
    <div>
      <TopBar source={source} clock={clock} riskActive={!!breach} />
      <Banner breach={breach} />
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: '24px 26px 60px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <MarketCard ov={overview} />
        <HoldersCard data={holders} />
        <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <AddressGroups addresses={addresses} breachAddr={breach && breach.addr} onOpen={(a) => { setSel(a); setView('detail'); window.scrollTo(0, 0) }} />
          <EventFeed events={events} />
        </div>
      </div>
    </div>
  )
}
