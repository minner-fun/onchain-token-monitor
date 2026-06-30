# -*- coding: utf-8 -*-
"""HTTP helpers with retry/backoff for 429s and empty responses."""
import time
import requests


def get_json(url, timeout=30, tries=4):
    for i in range(tries):
        try:
            r = requests.get(url, timeout=timeout)
            if r.status_code == 429:
                time.sleep(1.5 * (i + 1)); continue
            r.raise_for_status()
            txt = (r.text or "").strip()
            if not txt:
                time.sleep(1.0 * (i + 1)); continue
            return r.json()
        except Exception:
            time.sleep(1.0 * (i + 1))
    return None


def post_json(url, body, timeout=30, tries=4):
    for i in range(tries):
        try:
            r = requests.post(url, json=body, timeout=timeout)
            if r.status_code == 429:
                time.sleep(1.5 * (i + 1)); continue
            r.raise_for_status()
            return r.json()
        except Exception:
            time.sleep(1.0 * (i + 1))
    return None
