# -*- coding: utf-8 -*-
"""Helius source: address tx fetch + token transfer parsing + rolling net buy/sell. Chain-specific layer."""
import time

from .. import config
from ..http import get_json

MINT = config.CFG.mint
PAGE_CAP = 15


def _addr_txs(address, before=None, until=None, limit=100):
    url = (f"{config.HELIUS_BASE}/v0/addresses/{address}/transactions"
           f"?api-key={config.HELIUS_API_KEY}&limit={limit}")
    if before:
        url += f"&before={before}"
    if until:
        url += f"&until={until}"
    data = get_json(url)
    return data if isinstance(data, list) else []


def new_txs_since(address, until_sig):
    """New transactions after until_sig (newest first)."""
    return _addr_txs(address, until=until_sig)


def latest_sig(address):
    txs = _addr_txs(address, limit=1)
    return txs[0].get("signature") if txs else None


def token_transfers(txn):
    """Extract the token-transfer list from one tx: [{from,to,amount}]."""
    out = []
    for t in txn.get("tokenTransfers", []):
        if t.get("mint") == MINT:
            out.append({"from": t.get("fromUserAccount"),
                        "to": t.get("toUserAccount"),
                        "amount": float(t.get("tokenAmount") or 0)})
    return out


def recent_txs(address, max_secs, now=None):
    """Page through address transactions within the last max_secs; returns (txns, capped)."""
    now = now or time.time()
    out, before, pages, capped = [], None, 0, False
    cutoff = now - max_secs
    while pages < PAGE_CAP:
        txns = _addr_txs(address, before=before)
        if not txns:
            break
        out.extend(txns)
        before = txns[-1].get("signature")
        pages += 1
        if (txns[-1].get("timestamp") or 0) < cutoff:
            break
        time.sleep(0.25)
    else:
        capped = True
    return out, capped


def flow_windows(address, windows, now=None):
    """Returns {window_h: {'in':.., 'out':..}} plus a capped flag (token units)."""
    now = now or time.time()
    max_secs = max(windows) * 3600
    txns, capped = recent_txs(address, max_secs, now)
    buckets = {h: {"in": 0.0, "out": 0.0} for h in windows}
    for txn in txns:
        age = now - (txn.get("timestamp") or 0)
        if age > max_secs:
            continue
        for tr in token_transfers(txn):
            for h in windows:
                if age <= h * 3600:
                    if tr["from"] == address:
                        buckets[h]["out"] += tr["amount"]
                    if tr["to"] == address:
                        buckets[h]["in"] += tr["amount"]
    return buckets, capped
