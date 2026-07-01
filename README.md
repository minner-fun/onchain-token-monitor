# On-Chain Token Monitor

> An on-chain forensic + monitoring system for Solana tokens: maps supply and fund flows, classifies key wallets (treasury / market-maker / wash / CEX-deposit / holders), and runs a 24/7 collector that streams metrics to a dashboard and pushes alerts to Telegram.

## Overview
Crypto teams and traders often need to understand **who actually controls a token** and **get notified the moment it matters** — but doing this by hand across explorers, DEX data, and exchange flows is slow and easy to get wrong.

This project does it as a system. It reconstructs a token's supply structure from on-chain data, classifies the wallets that move the market, and turns that into a **live monitoring service**: a Python collector writes metrics into a database, a FastAPI backend serves them, a React dashboard renders them, and a Telegram bot fires alerts on the events that actually matter (a locked-treasury wallet moving, heavy distribution, a new large holder appearing).

It is built to be **reusable across tokens** — point it at a new mint, label the wallets, and it monitors.

> **A forensic report's value isn't how many conclusions it dares to draw — it's how honest it is.**
> I grade every finding — `✅ on-chain verified` / `🔶 inferred` / `⛔ unknowable` — and a black box (like the inside of a CEX) is labeled a black box, never guessed. **A report that flags its own blind spots is worth more than one that pretends to know everything.** That's my baseline for monitoring and analysis too: state as fact only what's provable, and be clear about what isn't.

## Services — work with me
I use this system to deliver two things. (Custom development is also available once we've worked together.)

### 1. Token Forensic Report — *for people about to buy or vet a token who can't see who really controls it*
You give me a token; I deliver a report on **who actually controls it**: supply structure (locked vs real float), wallet role map (treasury / market-maker / wash / CEX-deposit / holders), wash-trade share, smart-money-vs-retail breakdown, and a watchlist of the wallets that decide the token's risk. **Every finding is evidence-graded, and blind spots are labeled honestly.**
- **For:** traders/funds doing due diligence before buying, projects vetting a partner or competitor, researchers.
- **Sample:** see [`docs/CASE_STUDY.md`](docs/CASE_STUDY.md) — a real (anonymized) report produced with this system.

### 2. Managed Monitoring — *for people who want a token / treasury / wallet watched 24/7*
I deploy, run, tune, and maintain this monitoring system for you: a **live dashboard + Telegram alerts** that fire only on what matters (a locked-treasury wallet moving, heavy distribution, a new large holder, CEX-deposit spikes).
- **For:** projects watching their own token/treasury, traders watching specific tokens or whales.

*Also available: on-chain / exchange monitoring, data pipelines, and market-making / risk infrastructure.*

> **Want a report on a specific token, or monitoring set up for yours?** Scope-based pricing — see [Contact](#contact).

## Problem
For any token, the questions that decide risk are:
- How much supply is **locked / dormant** vs genuinely **circulating**?
- Which wallets are the **market makers**, and are they accumulating or distributing right now?
- Is the trading volume **real**, or inflated by wash trading?
- When does a **dormant mega-wallet** start moving (the single most important risk event)?

Answering these manually is slow, and by the time you notice the important move on a chart, it has already happened.

## Solution
A two-part system:

1. **Forensic mapping (one-off, reproducible):** From the mint event, trace genesis treasury → distribution → current balances. Classify every significant wallet into roles. Detect wash trading (two-sided, net≈0, high-count) and distribution-into-strength (CEX deposit spikes at local tops). Quantify the real circulating float.
2. **Live monitoring (continuous):** A scheduler runs jobs — price, balances, operator net-flow, transfer watch, top-holder discovery — into SQLite. The API exposes them; the dashboard shows them; Telegram pushes the high-signal alerts.

## Key Features
- **Supply map & concentration** — locked / parked / circulating breakdown; float-concentration trend.
- **Wallet role classification** — treasury, market-maker, wash, CEX-deposit, holder, pools.
- **Market-maker flow detection** — rolling net buy/sell per operator wallet; markup↔distribution flip detection.
- **Wash-trade detection** — flags net≈0 high-frequency round-tripping that inflates apparent volume.
- **Top-holder auto-discovery** — surfaces *new* large holders entering the top, so a rotated/unknown actor doesn't slip past a static watchlist.
- **Tiered Telegram alerts** — treasury movement (critical), heavy distribution, new large holder, CEX-deposit spikes. Low-signal noise stays in the dashboard, not your phone.
- **Reusable** — config-driven; add a token by editing one YAML file.

## Tech Stack
- **Python** — collector / data jobs
- **FastAPI** — backend API
- **SQLite** — storage (WAL: single writer, many readers)
- **React + Vite** — dashboard (dark, polling)
- **Solana RPC** (Helius / Alchemy) + **DuneSQL** — on-chain data sources
- **Docker Compose** — collector + api + web
- **GitHub Actions** — build → GHCR → SSH deploy

## Architecture
```mermaid
flowchart TD
    subgraph Sources[On-chain data]
      RPC[Solana RPC - Helius / Alchemy]
      DEX[DEX trades / transfers]
      PX[Price API - DexScreener / Jupiter]
    end
    Sources --> COL[Collector - scheduled jobs]
    COL --> DB[(SQLite)]
    COL --> TG[Telegram alerts]
    DB --> API[FastAPI]
    API --> WEB[React dashboard]
    USER[User] --> WEB
```

The collector and dashboard read the **same data** — alerts are the *push* side, the dashboard is the *pull* side of one pipeline.

## Screenshots / Demo

**Dashboard — market overview & classified wallets**

![Dashboard overview](docs/screenshots/dashboard-1.png)

**Dashboard — holder concentration & event feed**

![Dashboard holders and events](docs/screenshots/dashboard-2.png)

**Address detail — balance curve, rolling net flow, counterparties**

![Address detail](docs/screenshots/address-detail-1.png)

**Telegram alerts — graded by severity (critical / warn / info)**

![Telegram alerts](docs/screenshots/tg-alert.png)

## Quick Start
```bash
git clone https://github.com/minner-fun/onchain-token-monitor.git && cd onchain-token-monitor/platform
cp .env.example .env          # fill RPC keys (+ optional Telegram)
pip install -r requirements.txt

python -m tokmon.collector.run_collector --once   # self-test: writes data/monitor.db
uvicorn tokmon.api.main:app --port 8000            # API
cd web && npm install && npm run dev              # dashboard (proxies /api → :8000)
# or run the whole stack:
docker compose up --build -d                      # dashboard at http://localhost:8080
```

## Environment Variables
Create `.env` (never commit real secrets):
```
HELIUS_API_KEY=
ALCHEMY_RPC_URL=https://solana-mainnet.g.alchemy.com/v2/YOUR_KEY
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
```

## Usage
- Configure the target token + wallet roles in `platform/config/*.yaml`.
- Run the collector (continuous) — it writes metrics and pushes Telegram alerts.
- Open the dashboard to see the supply map, classified wallets, holder concentration, and the event feed.
- Adjust alert thresholds in the config; push to deploy.

## Example Output
A monitoring event (shape):
```json
{
  "type": "treasury_outflow",
  "severity": "critical",
  "wallet": "Bunker A (locked supply)",
  "title": "Locked-treasury wallet sent 1,000,000 tokens",
  "detail": "→ CEX deposit address",
  "tx": "https://solscan.io/tx/..."
}
```

## Case Study (anonymized)
Applied to a **mid-cap Solana token** where a large majority of supply sits dormant in a few wallets and the active float is very thin. The analysis found:
- ~95%+ of supply concentrated in **two dormant wallets** (locked + parked); genuine active float on the order of **~1–2%**.
- A meaningful share of reported DEX volume was **wash trading** (net≈0, high-frequency round-tripping).
- A small set of **market-maker wallets** drove price via switch-style behaviour — accumulating on washouts, distributing into strength — using genuine retail demand during a multi-fold rally as exit liquidity.
- The dormant mega-wallets **never moved** through the studied period — the key risk event had not triggered.

> Wallets are referred to by role (`Bunker A/B`, `Operator A/B`, `Wash cluster`, `CEX-deposit`). **The full, de-anonymized dataset (named token + real addresses + Dune query set) is available to clients on request** — or I can run the same analysis on your token.

## What This Project Proves
- I can build **on-chain data pipelines** end to end (RPC/DEX → processing → storage → API → UI).
- I can do **forensic wallet classification** and detect wash trading / distribution patterns.
- I can ship a **production-shaped service**: Dockerized, CI/CD, alerting, dashboard.
- I can turn a manual research workflow into an **automated, reusable tool**.

## What I Can Build for You
Primary offers are above ([Services](#services--work-with-me)): **token forensic reports** and **managed monitoring**. Once we've worked together, I also build custom on-chain automation:
- on-chain monitoring & alerting systems (Telegram / Discord)
- wallet-analysis and supply/holder dashboards
- DEX / market-maker flow and wash-trade detection
- exchange / on-chain data pipelines with a dashboard
- smart-contract + backend integrations

If your Web3 workflow is still manual, I can help turn it into an automated tool.

## Roadmap
- Real-time `accountSubscribe` stream for sub-minute treasury-move detection
- Trader-level auto-discovery (find market-maker wallets from DEX flow, not a static list)
- Multi-token support in one deployment
- Concentration / distribution trend charts

## Security & Disclaimer
- This project is for **research and monitoring**. It is **not financial advice** and does not guarantee profit.
- It describes **on-chain behaviour and timing only** — it does not make legal allegations about any party.
- Never commit private keys. Use isolated keys and review dependencies before production use.

## Contact
Interested in a similar on-chain automation tool, or a forensic analysis of a specific token?
- Portfolio: https://minner.fun
- X: https://x.com/Minner_Qi
- Email: minner.fun@gmail.com
