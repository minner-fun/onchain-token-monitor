# -*- coding: utf-8 -*-
"""Display formatting helpers."""


def usd(n):
    if n is None:
        return None
    n = float(n)
    a = abs(n)
    if a >= 1e9:
        return f"${n/1e9:.2f}B"
    if a >= 1e6:
        return f"${n/1e6:.2f}M"
    if a >= 1e3:
        return f"${n/1e3:.1f}K"
    return f"${n:,.0f}"


def signed_usd(n):
    if n is None:
        return None
    return ("+" if n >= 0 else "-") + usd(abs(n))


# status_kind inference: role + flow verdict -> frontend semantics.
# Keys match the verdicts written by jobs._verdict().
VERDICT_KIND = {"net buy": "buy", "net sell": "sell", "wash/neutral": "neutral", "idle": "neutral"}
KIND_TEXT = {
    "dormant": "Dormant", "buy": "Net buy", "sell": "Net sell",
    "neutral": "Neutral", "wash": "Wash", "deposit": "→ CEX deposit",
    "alert": "Alert", "hold": "Holding",
}


def status_for(role, verdict, has_recent_alert=False):
    if has_recent_alert and role == "bunker":
        return "alert"
    if role == "bunker":
        return "dormant"
    if role == "operator":
        return VERDICT_KIND.get(verdict, "neutral")
    if role == "wash":
        return "wash"
    if role == "cex_depositor":
        return "deposit"
    if role == "holder":
        return "hold"
    return "neutral"
