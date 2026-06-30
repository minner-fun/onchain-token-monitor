# -*- coding: utf-8 -*-
"""SQLite storage layer: schema + writes/queries. Collector writes, API reads (WAL mode for concurrent reads)."""
import os
import json
import sqlite3
import threading

from . import config

_LOCAL = threading.local()

SCHEMA = """
CREATE TABLE IF NOT EXISTS address(
  addr TEXT PRIMARY KEY, role TEXT, tier TEXT, label TEXT
);
CREATE TABLE IF NOT EXISTS price_snapshot(
  ts INTEGER, price_usd REAL, vol24h REAL, fdv REAL, liquidity_usd REAL
);
CREATE INDEX IF NOT EXISTS ix_price_ts ON price_snapshot(ts);
CREATE TABLE IF NOT EXISTS balance_snapshot(
  addr TEXT, ts INTEGER, balance REAL, balance_usd REAL
);
CREATE INDEX IF NOT EXISTS ix_bal_addr_ts ON balance_snapshot(addr, ts);
CREATE TABLE IF NOT EXISTS flow_window(
  addr TEXT, ts INTEGER, window_h INTEGER,
  bought_usd REAL, sold_usd REAL, net_usd REAL, verdict TEXT
);
CREATE INDEX IF NOT EXISTS ix_flow_addr_ts ON flow_window(addr, ts);
CREATE TABLE IF NOT EXISTS event(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER, type TEXT, severity TEXT, addr TEXT,
  title TEXT, detail TEXT, tx TEXT, payload TEXT
);
CREATE INDEX IF NOT EXISTS ix_event_ts ON event(ts);
CREATE TABLE IF NOT EXISTS cursor(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS holder_snapshot(
  ts INTEGER, rank INTEGER, token_account TEXT, owner TEXT,
  balance REAL, balance_usd REAL, label TEXT
);
CREATE INDEX IF NOT EXISTS ix_holder_ts ON holder_snapshot(ts);
"""


def conn():
    c = getattr(_LOCAL, "conn", None)
    if c is None:
        os.makedirs(os.path.dirname(config.DB_PATH), exist_ok=True)
        c = sqlite3.connect(config.DB_PATH, timeout=30)
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA journal_mode=WAL;")
        c.execute("PRAGMA busy_timeout=5000;")
        _LOCAL.conn = c
    return c


def init(cfg=config.CFG):
    c = conn()
    c.executescript(SCHEMA)
    for w in cfg.watchlist:
        c.execute(
            "INSERT INTO address(addr,role,tier,label) VALUES(?,?,?,?) "
            "ON CONFLICT(addr) DO UPDATE SET role=excluded.role,tier=excluded.tier,label=excluded.label",
            (w["addr"], w.get("role"), w.get("tier"), w.get("label")))
    c.commit()


# ---- writes ----
def insert_price(ts, price, vol24h, fdv, liq):
    conn().execute("INSERT INTO price_snapshot VALUES(?,?,?,?,?)",
                   (ts, price, vol24h, fdv, liq)); conn().commit()


def insert_balance(addr, ts, balance, balance_usd):
    conn().execute("INSERT INTO balance_snapshot VALUES(?,?,?,?)",
                   (addr, ts, balance, balance_usd)); conn().commit()


def insert_flow(addr, ts, window_h, bought, sold, net, verdict):
    conn().execute("INSERT INTO flow_window VALUES(?,?,?,?,?,?,?)",
                   (addr, ts, window_h, bought, sold, net, verdict)); conn().commit()


def insert_event(ts, type_, severity, addr, title, detail, tx=None, payload=None):
    conn().execute(
        "INSERT INTO event(ts,type,severity,addr,title,detail,tx,payload) VALUES(?,?,?,?,?,?,?,?)",
        (ts, type_, severity, addr, title, detail, tx,
         json.dumps(payload, ensure_ascii=False) if payload else None)); conn().commit()


def get_cursor(key, default=None):
    r = conn().execute("SELECT value FROM cursor WHERE key=?", (key,)).fetchone()
    return r["value"] if r else default


def set_cursor(key, value):
    conn().execute("INSERT INTO cursor(key,value) VALUES(?,?) "
                   "ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, str(value)))
    conn().commit()


def last_balance(addr):
    r = conn().execute("SELECT balance FROM balance_snapshot WHERE addr=? ORDER BY ts DESC LIMIT 1",
                       (addr,)).fetchone()
    return r["balance"] if r else None


def insert_holder(ts, rank, token_account, owner, balance, balance_usd, label):
    conn().execute("INSERT INTO holder_snapshot VALUES(?,?,?,?,?,?,?)",
                   (ts, rank, token_account, owner, balance, balance_usd, label)); conn().commit()


def get_meta(key, default=None):
    r = conn().execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
    return r["value"] if r else default


def set_meta(key, value):
    conn().execute("INSERT INTO meta(key,value) VALUES(?,?) "
                   "ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, str(value)))
    conn().commit()
