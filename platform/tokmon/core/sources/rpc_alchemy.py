# -*- coding: utf-8 -*-
"""Alchemy Solana RPC: top holders (getTokenLargestAccounts) + owner resolution.
Lightweight, free-tier friendly; avoids getBlock / frequent getProgramAccounts."""
from .. import config
from ..http import post_json

MINT = config.CFG.mint


def _rpc(method, params):
    if not config.ALCHEMY_RPC_URL:
        return None
    return post_json(config.ALCHEMY_RPC_URL,
                     {"jsonrpc": "2.0", "id": 1, "method": method, "params": params})


def top_holders():
    """Returns the largest token accounts (up to 20) + resolved owners:
    [{token_account, owner, balance}], sorted by balance desc. Returns [] on failure."""
    r = _rpc("getTokenLargestAccounts", [MINT])
    if not r or "result" not in r:
        return []
    vals = (r["result"] or {}).get("value", [])
    accts = [v["address"] for v in vals]
    if not accts:
        return []
    owners = {}
    mr = _rpc("getMultipleAccounts", [accts, {"encoding": "jsonParsed"}])
    if mr and "result" in mr:
        for acct, info in zip(accts, (mr["result"] or {}).get("value", [])):
            try:
                owners[acct] = info["data"]["parsed"]["info"]["owner"]
            except Exception:
                owners[acct] = None
    out = []
    for v in vals:
        out.append({"token_account": v["address"],
                    "owner": owners.get(v["address"]),
                    "balance": float(v.get("uiAmount") or 0)})
    out.sort(key=lambda h: -h["balance"])
    return out
