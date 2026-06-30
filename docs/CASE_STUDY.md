# On-Chain Forensic Report — Sample (anonymized)

> This is an **anonymized sample** of the forensic report I deliver. The subject token, exchange, and wallet addresses are generalized into roles (`Bunker A`, `Operator A`, …). Real reports name the token, list full addresses, and include the reproducible query set — available to clients on request.
>
> Evidence is graded: ✅ **verified** (on-chain, checkable) · 🔶 **inferred** (behaviour-based) · ⛔ **unknowable** (off-chain / CEX-internal). The report describes **on-chain behaviour and timing only**; it makes no legal claims about any party.

## Subject
A mid-cap Solana token. A large majority of supply is held in a small number of dormant wallets, the genuinely active float is very thin, and the token went through a multi-fold rally on a major catalyst before retracing.

## Executive summary
- ✅ **Supply is extremely concentrated:** ~95%+ of total supply sits in **two dormant wallets** (one large locked treasury, one parked reserve), both untouched through the studied period.
- ✅ **Real float is tiny:** the genuinely circulating, actively-traded float is on the order of **~1–2% of supply**, yet it supports tens of millions of dollars of reported DEX volume.
- ✅ **A large share of that volume is wash:** a cluster of wallets round-trips two-sided with net flow ≈ 0 and very high trade counts — manufactured volume, not genuine demand.
- 🔶 **Market makers run the price:** a small set of operator wallets accumulate on washouts and distribute into strength; during the rally they were the dominant net sellers while real retail demand provided the buy side.
- ✅ **The key risk is dormant, not active:** the two mega-wallets (~95%+ of supply) **never moved** — the supply-unlock event that would dominate price had not triggered.
- ⛔ **CEX is a black box:** the largest real buying/selling likely happens on centralized-exchange order books, which on-chain data cannot see. All on-chain sell pressure shown here is a **lower bound**.

## 1. Supply structure — who holds what
Tracing from the mint event through the genesis treasury to current balances:

| Bucket | Role | Share | State |
|---|---|---|---|
| Locked treasury | `Bunker A` | ~75% | Dormant — never moved |
| Parked reserve | `Bunker B` | ~20% | Received once, dormant since |
| Exchange omnibus | `CEX-1` | low single-digit % | Commingled custody |
| Active float | operators / pools / holders | **~1–2%** | The part that actually trades |

**Takeaway:** the token is a textbook **low-float / high-FDV** structure. Price is set on a very thin slice of supply, which makes it easy to move and fragile to any release of the dormant ~95%.

## 2. Wallet role map
Every significant wallet was classified by behaviour and fund source:
- **`Bunker A/B`** — the dormant mega-holdings (locked + parked). Highest-priority watch targets.
- **`Operator A/B`** — high-volume, two-sided wallets that drive price (accumulate / distribute). Funded via exchange withdrawals.
- **`Wash cluster`** — ~10+ wallets, each thousands of trades, net flow ≈ 0. Manufacture volume.
- **`CEX-deposit` wallets** — move inventory to exchanges (the observable proxy for off-chain selling).
- **`Pools`** — DEX liquidity vaults.
- **`Holders`** — genuine buyers, including bag-holders who bought and held.

## 3. Wash trading — how much volume is real?
Aggregating DEX trades per wallet surfaced a set of accounts that **buy and sell in near-equal amounts** (net ≈ 0) across **thousands of trades each**. In aggregate this accounts for a **large fraction of total reported volume**.

**Interpretation (🔶):** the price is being *marked*, not *bid* up — order-book depth is far thinner than the headline volume suggests. The wash also serves a marketing function: visible "activity" that draws in real buyers.

## 4. Market-maker behaviour — accumulation vs distribution
The operator wallets show **switch-style market making**: net-buying to lift/defend price, net-selling to distribute, flipping between the two.

During the studied rally (price roughly **3x** to an all-time high, then a ~30% pullback):
- ✅ Operators **ignited** the move with net buying early, then **flipped to net sellers** for the leg overall — i.e. they **accumulated low and distributed into the rally**.
- 🔶 The buy side was a **broad set of new retail wallets** (a real catalyst brought genuine demand). The operators used that demand as **exit liquidity** while keeping price trending up.

This resolves the apparent paradox of "marking up while selling": price is set at the margin, so the operators only need to ignite and supply — the incoming real demand is the fuel.

## 5. Smart money vs retail
- ✅ **Net distributors** = the operator/withdrawal-funded wallets (they net-sold into the market).
- ✅ **Bag-holders** = genuine retail that bought on DEX and held (e.g. a sampled wallet that bought a six-figure USD amount and sold nothing).
- ⛔ **The biggest real buyers/sellers are on the CEX and invisible** — so the on-chain distribution figure is a floor, not the full picture.

## 6. The key risk — the dormant mega-wallets
The single most important monitorable event is **any movement from `Bunker A` or `Bunker B`** (the ~95%+ dormant supply). Through the studied period they were **completely static** — the supply-unlock / large-treasury-move risk had **not** triggered. This is the one signal where being early matters and is achievable, so it is the top-priority alert in the monitoring setup.

## 7. What we can and cannot see
- ✅ **Visible:** supply structure, wallet roles, wash volume, operator net-flow, CEX deposits (the bridge), holder concentration, retail samples.
- ⛔ **Invisible:** CEX order-book fills, prices, and counterparties; the true cost basis of sellers. **On-chain sell pressure is therefore a lower bound.**

## Methodology (reproducible)
1. **Mint → genesis treasury → first-hop distribution** (self-expanding entity graph; classify and prune each large recipient).
2. **Supply buckets** — locked / parked / float, point-in-time.
3. **Per-wallet net buy/sell** from DEX trades → distributor leaderboard + wash detection (net ≈ 0, high count).
4. **CEX-deposit timeline** — inventory crossing to exchanges; spikes at local tops = distribution into strength.
5. **Holder concentration + new-large-holder discovery** — so a rotated/unknown actor doesn't slip past a static list.

All steps are reproducible from public on-chain data (DEX trade tables, transfers, exchange-label sets) plus standard Solana RPC.

## Get this for your token
This sample is anonymized. A full report names the token, lists the real addresses with roles, includes the query set, and ends with a **wallet watchlist + a monitoring setup** so you keep seeing the important moves after the report.

→ See the [README](../README.md) for the two offers (**forensic report** + **managed monitoring**) and contact.
