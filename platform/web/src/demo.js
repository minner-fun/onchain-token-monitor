// Demo data (fallback when apiBase is empty or backend is unreachable).
// Anonymized — addresses are placeholders, wallets are referred to by role.
export const PRICE_CURVE = [0.21,0.22,0.225,0.24,0.235,0.26,0.28,0.30,0.295,0.33,0.36,0.34,0.39,0.43,0.41,0.47,0.52,0.50,0.56,0.60,0.58,0.63,0.66,0.69,0.71,0.72,0.70,0.685,0.675,0.66]

export const DEMO_OVERVIEW = {
  price_usd: 0.66, change_24h: -6.0, vol_24h: 3800000, fdv: 660000000,
  ath: 0.72, ath_date: '—', total_supply: 1000000000,
  price_history: PRICE_CURVE,
  supply: { locked_pct: 75, parked_pct: 20, float_pct: 5, real_float_pct: 1.5 },
}

const A = (s) => s.padEnd(44, '1') // placeholder address generator
export const DEMO_ADDRS = [
  { addr:A('Bunker'),   role:'bunker', tier:'P0', label:'Bunker A (locked treasury)', balance:750000000, balance_usd:'$495.0M', delta_label:'7d 0', status_kind:'dormant', status_text:'Dormant', note:'never moved' },
  { addr:A('BunkerB'),  role:'bunker', tier:'P0', label:'Bunker B (parked reserve)', balance:200000000, balance_usd:'$132.0M', delta_label:'7d 0', status_kind:'dormant', status_text:'Dormant', note:'dormant since received' },
  { addr:A('OpA'),      role:'operator', tier:'P1', label:'Operator A (markup)', balance:null, delta_label:'24h net buy +$74K', status_kind:'buy', status_text:'Net buy', note:'exchange-funded' },
  { addr:A('OpB'),      role:'operator', tier:'P1', label:'Operator B', balance:null, delta_label:'24h net buy +$9K', status_kind:'neutral', status_text:'Neutral', note:'two-sided' },
  { addr:A('OpC'),      role:'operator', tier:'P1', label:'Operator C (distribution)', balance:null, delta_label:'24h net sell $31K', status_kind:'sell', status_text:'Net sell', note:'sell-only' },
  { addr:A('Wash1'),    role:'wash', tier:'P2', label:'Wash cluster #1', balance:null, delta_label:'gross $680K · net≈0', status_kind:'wash', status_text:'Wash · net≈0', note:'active' },
  { addr:A('Wash2'),    role:'wash', tier:'P2', label:'Wash cluster #2', balance:null, delta_label:'11,809 trades · net≈0', status_kind:'wash', status_text:'Wash · net≈0', note:'rotating' },
  { addr:A('Cex1'),     role:'cex_depositor', tier:'P2', label:'CEX deposit wallet', balance:null, delta_label:'7d 1.2M to CEX-1', status_kind:'deposit', status_text:'→ CEX deposit', note:'cumulative 4.4M' },
  { addr:A('Holder'),   role:'holder', tier:'P3', label:'Holder (sample)', balance:880453, balance_usd:'$580.0K', delta_label:'bought $312K · sold $0', status_kind:'hold', status_text:'Holding', note:'unrealized +$268K' },
]

export const DEMO_HOLDERS = {
  ts: 0,
  metrics: { top10_share_pct: 96.0, circulating: 50000000, float_top_share_pct: 15.0, float_holders_in_top: 16 },
  holders: [
    { rank:1, owner:A('Bunker'),  balance:750000000, pct_supply:75.0, role:'bunker', label:'Bunker A (locked treasury)', is_new:false, delta:null },
    { rank:2, owner:A('BunkerB'), balance:200000000, pct_supply:20.0, role:'bunker', label:'Bunker B (parked reserve)', is_new:false, delta:null },
    { rank:3, owner:A('Cex1own'), balance:21000000, pct_supply:2.1, role:'cex', label:'CEX-1 omnibus', is_new:false, delta:null },
    { rank:4, owner:A('Pool1'),   balance:1870000, pct_supply:0.19, role:'pool', label:'Pool 1', is_new:false, delta:null },
    { rank:5, owner:A('Unk1'),    balance:1200000, pct_supply:0.12, role:'other', label:short(A('Unk1')), is_new:true, delta:200000 },
    { rank:6, owner:A('Holder'),  balance:880453, pct_supply:0.088, role:'holder', label:'Holder (sample)', is_new:false, delta:null },
    { rank:7, owner:A('Unk2'),    balance:303785, pct_supply:0.03, role:'other', label:short(A('Unk2')), is_new:true, delta:303785 },
  ],
  changes: [], new_holders: [],
}

export const DEMO_EVENTS = [
  { time:'16:42', severity:'warn', type:'cex_deposit', title:'CEX deposit wallet → CEX-1', detail:'Deposited 108,000 tokens to an exchange' },
  { time:'15:46', severity:'warn', type:'heavy_sell', title:'Operator A heavy distribution', detail:'1h net sell ≈ $28K · markup may be ending' },
  { time:'11:05', severity:'warn', type:'wash', title:'Wash cluster volume up 2.3x', detail:'#1 1h gross $680K (net≈0)' },
  { time:'09:12', severity:'warn', type:'cex_deposit', title:'CEX deposits accelerating', detail:'412,000 tokens to CEX-1 in last 6h' },
  { time:'08:05', severity:'info', type:'new_top_holder', title:'New large holder entered top', detail:'Unknown wallet now holds 303,785 tokens' },
]

function short(a) { return a ? a.slice(0, 6) + '…' + a.slice(-4) : '' }

// ---- Demo address-detail (fallback for the detail view when the API is down) ----
const PX = 0.66 // demo price
const uShort = (n) => {
  const a = Math.abs(n)
  if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B'
  if (a >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M'
  if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K'
  return '$' + Math.round(n)
}
// deterministic curve (no Math.random — keeps demo stable)
function curve(base, n, amp, trend, seed) {
  const out = []
  for (let i = 0; i < n; i++) {
    const v = base + trend * i + amp * Math.sin(i * 0.7 + seed) * Math.cos(i * 0.31 + seed)
    out.push({ ts: 0, balance: Math.max(0, Math.round(v)) })
  }
  return out
}

export function demoDetail(addr) {
  const row = DEMO_ADDRS.find((r) => r.addr === addr) || {}
  const role = row.role || 'holder'
  const base = { addr, role, tier: row.tier || '', label: row.label || short(addr) }

  if (role === 'operator') {
    return {
      ...base,
      balance: 420000, balance_usd: uShort(420000 * PX),
      delta_7d: -180000, delta_30d: 640000,
      balance_curve: curve(320000, 40, 42000, 2600, 2),
      has_windows: true,
      windows: [
        { window: '1h', bought_usd: 2800, sold_usd: 20500, net_usd: -17700, verdict: 'net sell' },
        { window: '6h', bought_usd: 58000, sold_usd: 63400, net_usd: -5400, verdict: 'net sell' },
        { window: '24h', bought_usd: 214000, sold_usd: 140000, net_usd: 74000, verdict: 'net buy' },
      ],
      inflow: [
        { counterparty: 'CEX-1 omnibus', amount: 512000 },
        { counterparty: 'Pool 1', amount: 88000 },
        { counterparty: 'Wash cluster #1', amount: 42000 },
      ],
      outflow: [
        { counterparty: 'Pool 1', amount: 96000 },
        { counterparty: 'CEX deposit wallet', amount: 61000 },
        { counterparty: 'Wash cluster #2', amount: 33000 },
      ],
      recent_txs: [
        { ts: 0, dir: 'out', amount: 20500, counterparty: 'Pool 1', tx: '' },
        { ts: 0, dir: 'in', amount: 31000, counterparty: 'CEX-1 omnibus', tx: '' },
        { ts: 0, dir: 'out', amount: 18800, counterparty: 'Pool 1', tx: '' },
        { ts: 0, dir: 'in', amount: 26000, counterparty: 'CEX-1 omnibus', tx: '' },
        { ts: 0, dir: 'out', amount: 12400, counterparty: 'Wash cluster #2', tx: '' },
        { ts: 0, dir: 'in', amount: 14200, counterparty: 'CEX-1 omnibus', tx: '' },
      ],
    }
  }

  if (role === 'bunker') {
    const bal = row.balance || 750000000
    return {
      ...base,
      balance: bal, balance_usd: uShort(bal * PX),
      delta_7d: 0, delta_30d: 0,
      balance_curve: curve(bal, 40, 0, 0, 0),
      has_windows: false, windows: [],
      inflow: [{ counterparty: 'Deployer (initial allocation)', amount: bal }],
      outflow: [],
      recent_txs: [],
    }
  }

  if (role === 'wash') {
    return {
      ...base,
      balance: 12800, balance_usd: uShort(12800 * PX),
      delta_7d: 400, delta_30d: -900,
      balance_curve: curve(13000, 40, 6000, 0, 5),
      has_windows: true,
      windows: [
        { window: '1h', bought_usd: 42000, sold_usd: 41600, net_usd: 400, verdict: 'wash/neutral' },
        { window: '6h', bought_usd: 210000, sold_usd: 209000, net_usd: 1000, verdict: 'wash/neutral' },
        { window: '24h', bought_usd: 680000, sold_usd: 681200, net_usd: -1200, verdict: 'wash/neutral' },
      ],
      inflow: [
        { counterparty: 'Wash cluster #2', amount: 340000 },
        { counterparty: 'Pool 1', amount: 120000 },
      ],
      outflow: [
        { counterparty: 'Wash cluster #2', amount: 338000 },
        { counterparty: 'Pool 1', amount: 121000 },
      ],
      recent_txs: [
        { ts: 0, dir: 'in', amount: 8600, counterparty: 'Wash cluster #2', tx: '' },
        { ts: 0, dir: 'out', amount: 8600, counterparty: 'Wash cluster #2', tx: '' },
        { ts: 0, dir: 'in', amount: 9100, counterparty: 'Pool 1', tx: '' },
        { ts: 0, dir: 'out', amount: 9050, counterparty: 'Pool 1', tx: '' },
      ],
    }
  }

  if (role === 'cex_depositor') {
    return {
      ...base,
      balance: 96000, balance_usd: uShort(96000 * PX),
      delta_7d: -1200000, delta_30d: -4400000,
      balance_curve: curve(1400000, 40, 60000, -34000, 3),
      has_windows: false, windows: [],
      inflow: [
        { counterparty: 'Operator A (markup)', amount: 3100000 },
        { counterparty: 'Operator C (distribution)', amount: 1300000 },
      ],
      outflow: [
        { counterparty: 'CEX-1 omnibus', amount: 4400000 },
      ],
      recent_txs: [
        { ts: 0, dir: 'out', amount: 108000, counterparty: 'CEX-1 omnibus', tx: '' },
        { ts: 0, dir: 'in', amount: 96000, counterparty: 'Operator A (markup)', tx: '' },
        { ts: 0, dir: 'out', amount: 152000, counterparty: 'CEX-1 omnibus', tx: '' },
        { ts: 0, dir: 'in', amount: 140000, counterparty: 'Operator C (distribution)', tx: '' },
      ],
    }
  }

  // holder / other
  const bal = row.balance || 880453
  return {
    ...base,
    balance: bal, balance_usd: uShort(bal * PX),
    delta_7d: 120000, delta_30d: bal,
    balance_curve: curve(0, 40, 0, bal / 39, 1),
    has_windows: false, windows: [],
    inflow: [{ counterparty: 'Pool 1', amount: bal }],
    outflow: [],
    recent_txs: [
      { ts: 0, dir: 'in', amount: Math.round(bal * 0.6), counterparty: 'Pool 1', tx: '' },
      { ts: 0, dir: 'in', amount: Math.round(bal * 0.4), counterparty: 'Pool 1', tx: '' },
    ],
  }
}
