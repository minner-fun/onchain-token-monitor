# -*- coding: utf-8 -*-
"""Solana RPC: query an owner's balance for a given mint (uiAmount, already decimal-adjusted)."""
from .. import config
from ..http import post_json

MINT = config.CFG.mint


def token_balance(owner):
    """Token balance held by owner (summed across all their token accounts). Returns None on failure."""
    body = {
        "jsonrpc": "2.0", "id": 1, "method": "getTokenAccountsByOwner",
        "params": [owner, {"mint": MINT}, {"encoding": "jsonParsed"}],
    }
    res = post_json(config.HELIUS_RPC, body)
    if not res or "result" not in res:
        return None
    total = 0.0
    for acc in res["result"].get("value", []):
        try:
            amt = acc["account"]["data"]["parsed"]["info"]["tokenAmount"]["uiAmount"]
            total += float(amt or 0)
        except Exception:
            continue
    return total
