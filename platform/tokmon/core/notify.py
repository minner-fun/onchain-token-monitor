# -*- coding: utf-8 -*-
"""Notifications + event persistence: emit_event() writes to DB and pushes Telegram/console."""
import time
import datetime as dt
import requests

from . import config, db

SEV_ICON = {"critical": "🔴🔴", "warn": "🟠", "info": "🟡", "ok": "🟢"}


def _send_telegram(text):
    if not (config.TELEGRAM_BOT_TOKEN and config.TELEGRAM_CHAT_ID):
        return
    try:
        requests.post(
            f"https://api.telegram.org/bot{config.TELEGRAM_BOT_TOKEN}/sendMessage",
            json={"chat_id": config.TELEGRAM_CHAT_ID, "text": text,
                  "disable_web_page_preview": True}, timeout=15)
    except Exception as e:
        print(f"  (Telegram push failed: {e})", flush=True)


def emit_event(type_, severity, title, detail="", addr=None, tx=None,
               payload=None, push=True):
    """Record an event: write to the event table (= activity feed / alert history) and push a notification."""
    ts = int(time.time())
    db.insert_event(ts, type_, severity, addr, title, detail, tx, payload)
    icon = SEV_ICON.get(severity, "")
    lines = [f"{icon} {title}"]
    if detail:
        lines.append(detail)
    if tx:
        lines.append(f"https://solscan.io/tx/{tx}")
    msg = "\n".join(lines)
    stamp = dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print(f"[{stamp}] {msg}", flush=True)
    if push:
        _send_telegram(msg)


def log(msg):
    print(f"[{dt.datetime.now().strftime('%H:%M:%S')}] {msg}", flush=True)
