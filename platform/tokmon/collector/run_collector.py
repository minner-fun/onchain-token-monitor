# -*- coding: utf-8 -*-
"""Collector daemon: runs price/balance/flow/transfer on their own intervals,
writes SQLite + pushes Telegram.

Usage (run as a package from the parent of platform/):
  python -m tokmon.collector.run_collector            # long-running
  python -m tokmon.collector.run_collector --once     # run each job once, then exit (self-check)
"""
import sys
import time
import argparse
import threading

from ..core import config, db
from ..core.notify import log
from . import jobs


def _loop(name, fn, interval):
    while True:
        try:
            fn()
        except Exception as e:
            log(f"[{name}] error: {e}")
        time.sleep(interval)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--once", action="store_true", help="run each job once, then exit (self-check)")
    args = ap.parse_args()

    config.require_key()
    db.init()
    iv = config.CFG.intervals
    specs = [
        ("price",    jobs.job_price,    iv.get("price", 60)),
        ("balance",  jobs.job_balance,  iv.get("balance", 600)),
        ("flow",     jobs.job_flow,     iv.get("flow", 300)),
        ("transfer", jobs.job_transfer, iv.get("transfer", 60)),
        ("holders",  jobs.job_holders,  iv.get("holders", 1800)),
    ]

    if args.once:
        log("=== self-check: run each job once ===")
        jobs.job_price()
        jobs.job_balance()
        jobs.job_transfer(baseline=True)   # first pass builds baseline, no historical alerts
        jobs.job_flow()
        jobs.job_holders()
        log("=== self-check done, data written to " + config.DB_PATH + " ===")
        return

    log("=" * 60)
    log(" Collector started")
    log(f" DB: {config.DB_PATH} | watched addresses: {len(config.CFG.watchlist)}")
    for n, _, i in specs:
        log(f"   - job {n:<9} every {i}s")
    log(f" Telegram: {'on' if (config.TELEGRAM_BOT_TOKEN and config.TELEGRAM_CHAT_ID) else 'off'}")
    log("=" * 60)

    # transfer first pass builds baseline (silent) so going live doesn't replay history as alerts
    try:
        jobs.job_transfer(baseline=True)
    except Exception as e:
        log(f"[transfer baseline] error: {e}")

    threads = []
    for name, fn, interval in specs:
        t = threading.Thread(target=_loop, args=(name, fn, interval),
                             name=name, daemon=True)
        t.start(); threads.append(t)
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        log("Stopped.")


if __name__ == "__main__":
    main()
