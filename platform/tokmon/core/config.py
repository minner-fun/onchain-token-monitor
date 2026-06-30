# -*- coding: utf-8 -*-
"""Config loading: reads config.yaml + environment variables (.env)."""
import os
import sys
import yaml

for _s in ("stdout", "stderr"):           # force UTF-8 on Windows consoles
    try:
        getattr(sys, _s).reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))   # platform/
CONFIG_PATH = os.environ.get("MONITOR_CONFIG", os.path.join(ROOT, "config", "config.yaml"))


def _load_env():
    """Load platform/.env, falling back locally to ../scripts/.env (reuse existing Helius/Telegram keys)."""
    for path in (os.path.join(ROOT, ".env"),
                 os.path.join(os.path.dirname(ROOT), "scripts", ".env")):
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, v = line.split("=", 1)
                        os.environ.setdefault(k.strip(), v.strip())
            break


_load_env()

HELIUS_API_KEY     = os.environ.get("HELIUS_API_KEY", "")
TELEGRAM_BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_CHAT_ID   = os.environ.get("TELEGRAM_CHAT_ID", "")
HELIUS_BASE        = "https://api.helius.xyz"
HELIUS_RPC         = f"https://mainnet.helius-rpc.com/?api-key={HELIUS_API_KEY}"
ALCHEMY_RPC_URL    = os.environ.get("ALCHEMY_RPC_URL", "")   # contains a key, comes only from .env
DB_PATH            = os.environ.get("MONITOR_DB", os.path.join(ROOT, "data", "monitor.db"))


class Config:
    def __init__(self, path=CONFIG_PATH):
        with open(path, "r", encoding="utf-8") as f:
            raw = yaml.safe_load(f)
        self.asset = raw["asset"]
        self.mint = self.asset["mint"]
        self.total_supply = float(self.asset.get("total_supply") or 0)
        self.intervals = raw.get("collector", {}).get("intervals", {})
        self.flow = raw.get("flow", {})
        self.watchlist = raw.get("watchlist", [])
        self.cex = {c["addr"]: c.get("label", "CEX") for c in raw.get("cex_addresses", [])}
        # token-side vaults of known DEX pools (token-account level) — used to label/exclude top holders
        self.pools = {p["addr"]: p.get("label", "pool") for p in raw.get("pools", [])}
        # label table: address -> display name (owner level + cex + pool token account)
        self.labels = {w["addr"]: w.get("label", "") for w in self.watchlist}
        self.labels.update(self.cex)
        self.labels.update(self.pools)

    def addrs(self, *roles):
        return [w["addr"] for w in self.watchlist if (not roles or w.get("role") in roles)]

    def meta(self, addr):
        for w in self.watchlist:
            if w["addr"] == addr:
                return w
        if addr in self.cex:
            return {"addr": addr, "role": "cex", "tier": "-", "label": self.cex[addr]}
        return {"addr": addr, "role": "", "tier": "", "label": ""}

    def label(self, addr):
        if not addr:
            return "?"
        short = addr[:4] + ".." + addr[-4:]
        name = self.labels.get(addr)
        return f"{name}[{short}]" if name else short


def require_key():
    if not HELIUS_API_KEY:
        raise SystemExit("Missing HELIUS_API_KEY (platform/.env or ../scripts/.env).")


CFG = Config()
