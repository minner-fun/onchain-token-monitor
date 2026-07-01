import { useEffect, useState } from 'react'
import { DEMO_OVERVIEW, DEMO_ADDRS, DEMO_EVENTS, DEMO_HOLDERS, demoDetail } from './demo.js'

const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')

const getJson = (u) => fetch(BASE + u).then((r) => { if (!r.ok) throw 0; return r.json() })

// Poll overview/addresses/events/holders; fall back to demo data on failure
export function useMonitor() {
  const [s, setS] = useState({ source: 'loading', overview: DEMO_OVERVIEW, addresses: DEMO_ADDRS, events: DEMO_EVENTS, holders: DEMO_HOLDERS })
  useEffect(() => {
    let stop = false
    async function poll() {
      try {
        const [ov, ad, ev, ho] = await Promise.all([
          getJson('/api/overview'), getJson('/api/addresses'), getJson('/api/events?limit=20'), getJson('/api/holders'),
        ])
        if (stop) return
        setS({ source: 'api', overview: ov, addresses: ad.addresses || ad || [], events: ev.events || ev || [], holders: ho || DEMO_HOLDERS })
      } catch (e) { if (!stop) setS((p) => ({ ...p, source: 'error' })) }
    }
    poll(); const t = setInterval(poll, 60000)
    return () => { stop = true; clearInterval(t) }
  }, [])
  return s
}

// Fall back to anonymized demo detail when the API is unreachable.
export const fetchDetail = (addr) => getJson('/api/address/' + addr).catch(() => demoDetail(addr))
