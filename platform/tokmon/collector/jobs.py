# -*- coding: utf-8 -*-
"""Collector jobs: price / balance / flow / transfer. Writes SQLite, pushes Telegram."""
import time

from ..core import config, db
from ..core.notify import emit_event, log
from ..core.sources import helius, price as price_src, rpc, rpc_alchemy

CFG = config.CFG


def _last_price():
    r = db.conn().execute(
        "SELECT price_usd FROM price_snapshot ORDER BY ts DESC LIMIT 1").fetchone()
    return r["price_usd"] if r else None


def _verdict(net, gross, thr):
    if gross <= 0:
        return "idle"
    if abs(net) / gross < thr:
        return "wash/neutral"
    return "net buy" if net > 0 else "net sell"


def _clear_dir(net, gross, thr):
    if gross > 0 and abs(net) / gross >= thr:
        return "buy" if net > 0 else "sell"
    return None


# ---------------------------------------------------------------- price
def job_price():
    m = price_src.market()
    if m["price"] is None:
        log("price: fetch failed"); return
    ts = int(time.time())
    db.insert_price(ts, m["price"], m["vol24h"], m["fdv"], m["liquidity"])
    try:                                    # maintain ATH
        if m["price"] > float(db.get_meta("ath") or 0):
            import datetime as _dt
            db.set_meta("ath", m["price"])
            db.set_meta("ath_date", _dt.datetime.utcfromtimestamp(ts).strftime("%Y-%m-%d"))
    except Exception:
        pass
    log(f"price: ${m['price']:.4f} vol24h={m['vol24h']} fdv={m['fdv']}")


# ---------------------------------------------------------------- balance
def job_balance():
    price = _last_price()
    ts = int(time.time())
    for w in CFG.watchlist:
        addr = w["addr"]
        bal = rpc.token_balance(addr)
        if bal is None:
            continue
        prev = db.last_balance(addr)
        db.insert_balance(addr, ts, bal, bal * price if price else None)
        # treasury/locked balance drop = unlock/distribution — major signal
        if w.get("role") == "bunker" and prev is not None and bal < prev - 1:
            emit_event("supply_unlock", "critical",
                       f"{w['label']} balance dropped {prev - bal:,.0f} tokens",
                       detail=f"{prev:,.0f} → {bal:,.0f} tokens", addr=addr)
    log("balance: snapshot done")


# ---------------------------------------------------------------- flow
def job_flow():
    windows = CFG.flow.get("windows", [1, 6, 24])
    sw = CFG.flow.get("signal_window", min(windows))
    thr = CFG.flow.get("wash_threshold", 0.10)
    heavy_usd = CFG.flow.get("heavy_sell_usd", 20000)
    price = _last_price()
    now = time.time(); ts = int(now)
    for addr in CFG.addrs("operator"):
        meta = CFG.meta(addr); lbl = meta.get("label") or CFG.label(addr)
        buckets, _ = helius.flow_windows(addr, windows, now)
        for h in windows:
            b = buckets[h]
            in_bp, out_bp = b["in"], b["out"]            # in = tokens bought, out = tokens sold
            net = in_bp - out_bp; gross = in_bp + out_bp
            p = price or 0
            db.insert_flow(addr, ts, h, in_bp * p, out_bp * p, net * p,
                           _verdict(net, gross, thr))
        # signal-window flip / heavy distribution
        sb = buckets[sw]; net_bp = sb["in"] - sb["out"]; gross_bp = sb["in"] + sb["out"]
        net_usd = net_bp * price if price else None
        cur = _clear_dir(net_bp, gross_bp, thr)
        last = db.get_cursor(f"flowdir:{addr}")
        alerted_sell = db.get_cursor(f"flowsell:{addr}") == "1"
        usd_txt = f" (~${net_usd:,.0f})" if net_usd is not None else ""
        if cur and last and cur != last:
            if cur == "sell":
                emit_event("flow_flip", "warn", f"{lbl} {sw}h flipped to NET SELL",
                           detail=f"net {net_bp:+,.0f} tokens{usd_txt} · markup may be ending", addr=addr, push=False)
            else:
                emit_event("flow_flip", "ok", f"{lbl} {sw}h flipped to NET BUY",
                           detail=f"net {net_bp:+,.0f} tokens{usd_txt}", addr=addr, push=False)
        heavy = (cur == "sell" and net_usd is not None and abs(net_usd) >= heavy_usd)
        if heavy and not alerted_sell:
            emit_event("heavy_sell", "warn", f"{lbl} heavy distribution",
                       detail=f"{sw}h net sell ~${abs(net_usd):,.0f} (≥${heavy_usd:,.0f})", addr=addr)
            db.set_cursor(f"flowsell:{addr}", "1")
        if cur == "buy":
            db.set_cursor(f"flowsell:{addr}", "0")
        if cur:
            db.set_cursor(f"flowdir:{addr}", cur)
    log("flow: operator net-flow updated")


# ---------------------------------------------------------------- holders
def _holder_label(token_account, owner):
    """Label a top holder: pool (by token account) / watchlist or CEX (by owner). '' if unknown."""
    if token_account in CFG.pools:
        return CFG.pools[token_account]
    if owner and owner in CFG.labels:
        return CFG.labels[owner]
    if owner and owner in CFG.cex:
        return CFG.cex[owner]
    return ""


def job_holders():
    if not config.ALCHEMY_RPC_URL:
        log("holders: ALCHEMY_RPC_URL not set, skipping"); return
    holders = rpc_alchemy.top_holders()
    if not holders:
        log("holders: failed to fetch top holders"); return
    price = _last_price(); ts = int(time.time())
    first = db.get_meta("holders_baselined") != "1"   # first run: build baseline silently
    for rank, h in enumerate(holders, 1):
        acct, owner, bal = h["token_account"], h["owner"], h["balance"]
        label = _holder_label(acct, owner)
        db.insert_holder(ts, rank, acct, owner, bal, bal * price if price else None, label)
        # new-large-holder discovery: enters top, not known (pool/watchlist/CEX) -> candidate (dedup)
        if not label and bal > 0 and not db.get_meta(f"seen_holder:{acct}"):
            if not first:
                emit_event("new_top_holder", "info",
                           f"New large holder in top {rank}: {bal:,.0f} tokens",
                           detail=f"account {acct[:6]}… · owner {(owner or '?')[:6]}… · unlabeled (possible new operator/accumulator)",
                           addr=owner)
            db.set_meta(f"seen_holder:{acct}", "1")
    db.set_meta("holders_baselined", "1")
    log(f"holders: top{len(holders)} snapshot done{' (baseline)' if first else ''}")


# ---------------------------------------------------------------- transfer
# Watch: any bunker outflow (critical) + any watched wallet depositing to a CEX (warn).
# Operator swaps are not alerted (too noisy).
_TRANSFER_ROLES = ("bunker", "operator", "cex_depositor", "wash")


def job_transfer(baseline=False):
    for addr in CFG.addrs(*_TRANSFER_ROLES):
        meta = CFG.meta(addr); role = meta.get("role"); lbl = meta.get("label") or CFG.label(addr)
        ckey = f"sig:{addr}"
        last_sig = db.get_cursor(ckey)
        txns = helius.new_txs_since(addr, last_sig)
        if not txns:
            continue
        if last_sig is None and baseline:
            db.set_cursor(ckey, txns[0].get("signature")); continue
        for txn in reversed(txns):                 # oldest -> newest
            for tr in helius.token_transfers(txn):
                if tr["from"] != addr or tr["amount"] <= 0:
                    continue
                dest = tr["to"]; sig = txn.get("signature")
                if dest in CFG.cex:                 # deposit to an exchange
                    emit_event("cex_deposit", "warn",
                               f"{lbl} deposited {tr['amount']:,.0f} tokens → {CFG.cex[dest]}",
                               addr=addr, tx=sig)
                elif role == "bunker":              # any treasury/locked outflow
                    emit_event("bunker_out", "critical",
                               f"{lbl} sent {tr['amount']:,.0f} tokens → {CFG.label(dest)}",
                               addr=addr, tx=sig)
        db.set_cursor(ckey, txns[0].get("signature"))
    log("transfer: scan done")
