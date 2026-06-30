# -*- coding: utf-8 -*-
"""FastAPI: serves /api/* by reading SQLite."""
import time
import datetime as dt

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from ..core import config, db
from ..core.sources import helius
from .format import usd, signed_usd, status_for, KIND_TEXT

CFG = config.CFG
TOTAL = CFG.total_supply or 1e9

app = FastAPI(title="Token Monitor API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.on_event("startup")
def _startup():
    db.init()


# ---------------- helpers ----------------
def _now():
    return int(time.time())


def _latest_price():
    r = db.conn().execute(
        "SELECT price_usd,vol24h,fdv FROM price_snapshot ORDER BY ts DESC LIMIT 1").fetchone()
    return r


def _price_before(ts):
    r = db.conn().execute(
        "SELECT price_usd FROM price_snapshot WHERE ts<=? ORDER BY ts DESC LIMIT 1", (ts,)).fetchone()
    return r["price_usd"] if r else None


def _hhmm(ts):
    return dt.datetime.fromtimestamp(ts).strftime("%H:%M")


def _bal_delta(addr, days):
    now = _now()
    r1 = db.conn().execute("SELECT balance FROM balance_snapshot WHERE addr=? ORDER BY ts DESC LIMIT 1",
                           (addr,)).fetchone()
    if not r1:
        return None
    r0 = db.conn().execute(
        "SELECT balance FROM balance_snapshot WHERE addr=? AND ts<=? ORDER BY ts DESC LIMIT 1",
        (addr, now - days * 86400)).fetchone()
    return r1["balance"] - (r0["balance"] if r0 else r1["balance"])


def _latest_flow(addr, h):
    return db.conn().execute(
        "SELECT bought_usd,sold_usd,net_usd,verdict FROM flow_window "
        "WHERE addr=? AND window_h=? ORDER BY ts DESC LIMIT 1", (addr, h)).fetchone()


def _spark(addr, n=24):
    rows = db.conn().execute(
        "SELECT balance FROM balance_snapshot WHERE addr=? ORDER BY ts DESC LIMIT ?",
        (addr, n)).fetchall()
    return [r["balance"] for r in rows][::-1] or None


def _delta_label(role, addr):
    if role == "operator":
        fr = _latest_flow(addr, 24)
        if not fr or fr["net_usd"] is None:
            return "—"
        net = fr["net_usd"]
        return f"24h {'net buy' if net > 0 else 'net sell'} {signed_usd(net)}"
    d = _bal_delta(addr, 7)
    if d is None:
        return "—"
    if abs(d) < 1:
        return "7d flat"
    return f"7d {'+' if d > 0 else ''}{d:,.0f} tokens"


# ---------------- endpoints ----------------
@app.get("/api/overview")
def overview():
    p = _latest_price()
    price = p["price_usd"] if p else None
    p24 = _price_before(_now() - 86400)
    change = ((price - p24) / p24 * 100) if (price and p24) else 0.0
    # last price of each day -> a clean daily curve
    hist = [r["price_usd"] for r in db.conn().execute(
        "SELECT price_usd FROM price_snapshot WHERE ts IN "
        "(SELECT MAX(ts) FROM price_snapshot GROUP BY date(ts,'unixepoch')) ORDER BY ts")]
    # supply buckets: bunker balances (largest = locked, next = parked)
    bunkers = sorted(((db.last_balance(a) or 0, a) for a in CFG.addrs("bunker")), reverse=True)
    locked = bunkers[0][0] if bunkers else 0
    parked = bunkers[1][0] if len(bunkers) > 1 else 0
    locked_pct = round(locked / TOTAL * 100, 1)
    parked_pct = round(parked / TOTAL * 100, 1)
    float_pct = round(max(0.0, 100 - locked_pct - parked_pct), 1)
    return {
        "price_usd": price,
        "change_24h": round(change, 2),
        "vol_24h": p["vol24h"] if p else None,
        "fdv": p["fdv"] if p else None,
        "ath": float(db.get_meta("ath") or 0) or None,
        "ath_date": db.get_meta("ath_date") or CFG.asset.get("ath_date_seed"),
        "total_supply": TOTAL,
        "price_history": hist,
        "supply": {
            "locked_pct": locked_pct, "parked_pct": parked_pct, "float_pct": float_pct,
            "real_float_pct": CFG.asset.get("real_float_pct", 1.5),
        },
    }


@app.get("/api/addresses")
def addresses():
    p = _latest_price()
    price = p["price_usd"] if p else None
    now = _now()
    out = []
    for w in CFG.watchlist:
        addr, role = w["addr"], w["role"]
        bal = db.last_balance(addr)
        fr = _latest_flow(addr, 24)
        verdict = fr["verdict"] if fr else None
        alert = db.conn().execute(
            "SELECT 1 FROM event WHERE addr=? AND severity='critical' AND ts>? LIMIT 1",
            (addr, now - 7 * 86400)).fetchone() is not None
        kind = status_for(role, verdict, alert)
        out.append({
            "addr": addr, "role": role, "tier": w.get("tier"), "label": w.get("label"),
            "balance": bal,
            "balance_usd": usd(bal * price) if (bal and price) else None,
            "status_kind": kind, "stance": verdict,
            "status_text": KIND_TEXT.get(kind, ""),
            "delta_label": _delta_label(role, addr),
            "note": w.get("note", ""),
            "spark": _spark(addr),
        })
    return {"addresses": out}


@app.get("/api/events")
def events(limit: int = 20):
    rows = db.conn().execute(
        "SELECT ts,type,severity,addr,title,detail FROM event ORDER BY ts DESC LIMIT ?",
        (limit,)).fetchall()
    return {"events": [{
        "time": _hhmm(r["ts"]), "ts": r["ts"], "type": r["type"],
        "severity": r["severity"], "title": r["title"], "detail": r["detail"],
    } for r in rows]}


@app.get("/api/holders")
def holders():
    row = db.conn().execute("SELECT MAX(ts) m FROM holder_snapshot").fetchone()
    if not row or not row["m"]:
        return {"ts": None, "holders": [], "metrics": {}, "changes": [], "new_holders": []}
    ts = row["m"]
    cur = db.conn().execute(
        "SELECT rank,token_account,owner,balance,balance_usd,label FROM holder_snapshot "
        "WHERE ts=? ORDER BY rank", (ts,)).fetchall()
    prow = db.conn().execute("SELECT MAX(ts) m FROM holder_snapshot WHERE ts<?", (ts,)).fetchone()
    prev = {}
    if prow and prow["m"]:
        for r in db.conn().execute("SELECT owner,balance FROM holder_snapshot WHERE ts=?", (prow["m"],)):
            if r["owner"]:
                prev[r["owner"]] = r["balance"]
    bunkers = set(CFG.addrs("bunker"))
    p = _latest_price(); price = p["price_usd"] if p else None

    def role_of(acct, owner):
        if acct in CFG.pools: return "pool"
        if owner in bunkers: return "bunker"
        if owner in CFG.cex: return "cex"
        return CFG.meta(owner).get("role") or "other"

    holders, locked = [], 0.0
    for r in cur:
        role = role_of(r["token_account"], r["owner"])
        if role == "bunker":
            locked += r["balance"]
        pb = prev.get(r["owner"])
        holders.append({
            "rank": r["rank"], "owner": r["owner"], "token_account": r["token_account"],
            "balance": r["balance"], "balance_usd": r["balance_usd"],
            "label": r["label"] or CFG.label(r["owner"]), "role": role,
            "pct_supply": round(r["balance"] / TOTAL * 100, 3),
            "is_new": bool(prev) and r["owner"] is not None and r["owner"] not in prev,
            "delta": (r["balance"] - pb) if pb is not None else None,
        })
    circ = max(1.0, TOTAL - locked)
    floatish = [h for h in holders if h["role"] in ("operator", "wash", "cex_depositor", "holder", "other")]
    metrics = {
        "top10_share_pct": round(sum(h["balance"] for h in holders[:10]) / TOTAL * 100, 2),
        "circulating": circ,
        "float_top_share_pct": round(sum(h["balance"] for h in floatish) / circ * 100, 2),
        "float_holders_in_top": len(floatish),
    }
    changes = [{"owner": h["owner"], "label": h["label"], "delta": h["delta"],
                "delta_usd": (h["delta"] * price) if (h["delta"] is not None and price) else None}
               for h in holders if h["delta"] is not None and abs(h["delta"]) > 0]
    changes.sort(key=lambda x: -abs(x["delta"]))
    return {"ts": ts, "holders": holders, "metrics": metrics,
            "changes": changes[:10], "new_holders": [h for h in holders if h["is_new"]]}


@app.get("/api/address/{addr}")
def address_detail(addr: str):
    meta = CFG.meta(addr)
    p = _latest_price()
    price = p["price_usd"] if p else None
    bal = db.last_balance(addr)
    curve = [{"ts": r["ts"], "balance": r["balance"]} for r in db.conn().execute(
        "SELECT ts,balance FROM balance_snapshot WHERE addr=? ORDER BY ts DESC LIMIT 90",
        (addr,)).fetchall()][::-1]
    windows = []
    for h in CFG.flow.get("windows", [1, 6, 24]):
        fr = _latest_flow(addr, h)
        if fr:
            windows.append({"window": f"{h}h", "net_usd": fr["net_usd"],
                            "bought_usd": fr["bought_usd"], "sold_usd": fr["sold_usd"],
                            "verdict": fr["verdict"]})
    cin, cout, txs = _counterparties(addr)
    return {
        "addr": addr, "role": meta.get("role"), "tier": meta.get("tier"),
        "label": meta.get("label"),
        "balance": bal, "balance_usd": usd(bal * price) if (bal and price) else None,
        "delta_7d": _bal_delta(addr, 7), "delta_30d": _bal_delta(addr, 30),
        "balance_curve": curve,
        "windows": windows, "has_windows": bool(windows),
        "inflow": cin, "outflow": cout, "recent_txs": txs,
    }


def _counterparties(addr, max_secs=3 * 86400):
    """Detail view: live Helius fetch — aggregate counterparties (inflow sources / outflow destinations) + recent txs."""
    try:
        txns, _ = helius.recent_txs(addr, max_secs)
    except Exception:
        txns = []
    src, dst = {}, {}
    txs = []
    for txn in txns:
        sig, ts = txn.get("signature"), txn.get("timestamp")
        for tr in helius.token_transfers(txn):
            amt = tr["amount"]
            if amt <= 0:
                continue
            if tr["to"] == addr and tr["from"]:
                src[tr["from"]] = src.get(tr["from"], 0) + amt
                if len(txs) < 30:
                    txs.append({"ts": ts, "dir": "in", "amount": amt,
                                "counterparty": CFG.label(tr["from"]), "tx": sig})
            elif tr["from"] == addr and tr["to"]:
                dst[tr["to"]] = dst.get(tr["to"], 0) + amt
                if len(txs) < 30:
                    txs.append({"ts": ts, "dir": "out", "amount": amt,
                                "counterparty": CFG.label(tr["to"]), "tx": sig})

    def top(d):
        return [{"counterparty": CFG.label(k), "amount": v}
                for k, v in sorted(d.items(), key=lambda kv: -kv[1])[:6]]
    return top(src), top(dst), txs
