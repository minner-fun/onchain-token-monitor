# -*- coding: utf-8 -*-
"""Price / market source: DexScreener (price/vol/FDV/liquidity) first, Jupiter price as fallback."""
from .. import config
from ..http import get_json

MINT = config.CFG.mint


def market():
    """Returns {price, vol24h, fdv, liquidity}; missing fields are None."""
    # DexScreener: pick the pair with the highest liquidity
    try:
        pairs = (get_json(f"https://api.dexscreener.com/latest/dex/tokens/{MINT}")
                 or {}).get("pairs") or []
        pairs = [p for p in pairs if p.get("priceUsd")]
        if pairs:
            best = max(pairs, key=lambda p: (p.get("liquidity") or {}).get("usd", 0) or 0)
            return {
                "price": float(best["priceUsd"]),
                "vol24h": (best.get("volume") or {}).get("h24"),
                "fdv": best.get("fdv"),
                "liquidity": (best.get("liquidity") or {}).get("usd"),
            }
    except Exception:
        pass
    # Jupiter fallback (price only)
    for url in (f"https://api.jup.ag/price/v2?ids={MINT}",
                f"https://lite-api.jup.ag/price/v2?ids={MINT}"):
        try:
            node = ((get_json(url) or {}).get("data") or {}).get(MINT)
            if node and node.get("price"):
                return {"price": float(node["price"]), "vol24h": None,
                        "fdv": None, "liquidity": None}
        except Exception:
            pass
    return {"price": None, "vol24h": None, "fdv": None, "liquidity": None}
