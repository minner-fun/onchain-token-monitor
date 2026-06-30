// Design tokens + role/status maps + formatting helpers.
export const C = {
  GREEN: '#3fd17a', RED: '#ff5c5c', ORANGE: '#ffa53d', BLUE: '#5b9dff',
  DIM: '#8b929e', GRAY: '#6b7280', TEAL: '#57c8b0',
  bg: '#0c0e11', card: '#13161b', inner: '#0f1216', text: '#e8eaed',
}
export const MINT = 'So11111111111111111111111111111111111111112' // placeholder; set per token

// up/down colors (default green-up / red-down)
export function colors(flip = false) {
  return { up: flip ? C.RED : C.GREEN, down: flip ? C.GREEN : C.RED }
}

export const ROLE = {
  bunker:        { icon: '🔒', name: 'Treasury / Locked', color: '#d4a93f', desc: 'Dormant mega-holdings · any outflow is a major risk signal' },
  operator:      { icon: '🎮', name: 'Market maker',      color: '#a987ff', desc: 'Few wallets driving price · accumulating or distributing' },
  wash:          { icon: '🤖', name: 'Wash trader',       color: '#4fd6d0', desc: 'Two-sided round-tripping that inflates volume' },
  cex_depositor: { icon: '🚰', name: 'CEX depositor',     color: '#ff9a52', desc: 'Moves inventory to exchanges · spikes = distribution' },
  holder:        { icon: '🐳', name: 'Holder',            color: '#5b9dff', desc: 'Retail / bag-holder samples · balance & PnL' },
}
export const STANCE = {
  bunker: { glyph: '✓', text: 'Dormant' }, operator: { glyph: '↓', text: 'Net selling' },
  wash: { glyph: '─', text: 'Wash' }, cex_depositor: { glyph: '↗', text: 'Distributing' },
  holder: { glyph: '●', text: 'Holding' },
}
export const ROLE_ORDER = ['bunker', 'operator', 'wash', 'cex_depositor', 'holder']

export const short = (a) => (a ? a.slice(0, 6) + '…' + a.slice(-4) : '')
export const fmt = (n) => Number(n).toLocaleString('en-US')
export function fmtUsd(v) {
  const n = Number(v); if (!isFinite(n)) return '$—'
  if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B'
  if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M'
  if (Math.abs(n) >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K'
  return '$' + n.toFixed(2)
}
export function relTime(m) {
  if (m == null) return ''
  if (m < 1) return 'just now'; if (m < 60) return m + 'm ago'
  if (m < 1440) return Math.floor(m / 60) + 'h ago'; return Math.floor(m / 1440) + 'd ago'
}
export function statusMeta(kind, flip = false) {
  const c = colors(flip)
  return ({
    dormant: { glyph: '✓', color: C.TEAL }, buy: { glyph: '↑', color: c.up },
    sell: { glyph: '↓', color: c.down }, neutral: { glyph: '─', color: C.GRAY },
    wash: { glyph: '─', color: C.GRAY }, alert: { glyph: '⚠', color: C.ORANGE },
    deposit: { glyph: '↗', color: C.ORANGE }, hold: { glyph: '●', color: C.BLUE },
  })[kind] || { glyph: '─', color: C.GRAY }
}
export function deltaColor(kind, flip = false) {
  const c = colors(flip)
  return ({ up: c.up, down: c.down, warn: C.ORANGE, cex: C.ORANGE, flat: C.DIM })[kind] || C.DIM
}
export function deltaKindFromStatus(k) {
  return ({ dormant: 'flat', buy: 'up', sell: 'down', neutral: 'flat', wash: 'flat', alert: 'warn', deposit: 'warn', hold: 'up' })[k] || 'flat'
}
export function statusFromVerdict(role, v) {
  const s = String(v || '').toLowerCase()
  if (/dormant/.test(s)) return 'dormant'
  if (/markup|buy/.test(s)) return 'buy'
  if (/heavy|sell/.test(s)) return 'sell'
  if (/wash/.test(s)) return 'wash'
  if (/deposit|cex/.test(s)) return 'deposit'
  if (/hold/.test(s)) return 'hold'
  return ({ bunker: 'dormant', cex_depositor: 'deposit', wash: 'wash', holder: 'hold' })[role] || 'neutral'
}
export function defaultStatusText(k) {
  return ({ dormant: 'Dormant', buy: 'Net buy', sell: 'Net sell', neutral: 'Neutral', wash: 'Wash · net≈0', alert: 'Alert', deposit: '→ CEX deposit', hold: 'Holding' })[k] || '—'
}
export function stanceColor(role, flip = false) {
  const c = colors(flip)
  return ({ bunker: C.TEAL, operator: c.down, wash: C.GRAY, cex_depositor: C.ORANGE, holder: C.BLUE })[role]
}
