# FinGraph EOD Data Ingestion

FinGraph uses an **offline / nightly EOD ingestion pipeline** so the Spring Boot backend has zero runtime dependencies on external market APIs (no API keys, no rate limits, reproducible results during demos/viva).

## Sources
1. **NIFTY 50 Constituents & Sectors**: NSE official index CSV (`ind_nifty50list.csv`) — provides symbol, company name, and NSE industry/sector classification.
2. **Historical Backfill (2–3 years)**: Yahoo Finance `.NS` daily OHLCV + adjusted close (`--mode=backfill --years=3`), overlaid with the latest NSE Bhavcopy.
3. **Nightly EOD Import**: NSE official UDiFF Equity Bhavcopy ZIP (`BhavCopy_NSE_CM_0_0_0_YYYYMMDD_F_0000.csv.zip`), published after ~6:30 PM IST on trading days (`--mode=daily`).

## Commands

### One-time 3-year backfill
```bash
node scripts/ingest_nse_eod.mjs --mode=backfill --years=3
```

### Daily import for today (or latest trading day)
```bash
node scripts/ingest_nse_eod.mjs --mode=daily --auto-latest
# Or for a specific date:
node scripts/ingest_nse_eod.mjs --mode=daily --date=2026-12-15
```

### Known Limitation: Corporate Actions
Raw NSE Bhavcopy prices are unadjusted for stock splits and bonus issues. After any split/bonus on a constituent symbol, re-run adjusted backfill for that symbol:
```bash
node scripts/ingest_nse_eod.mjs --mode=backfill --years=3 --symbol=SYMBOL
```

## Nightly Scheduling
- **Windows Task Scheduler**: Schedule `node "C:\...\scripts\ingest_nse_eod.mjs" --mode=daily --auto-latest` daily at 19:00 IST.
- **Linux Cron**: `0 19 * * 1-5 /usr/bin/node /path/to/scripts/ingest_nse_eod.mjs --mode=daily --auto-latest`
