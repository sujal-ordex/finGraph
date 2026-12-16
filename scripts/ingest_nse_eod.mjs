#!/usr/bin/env node
/**
 * FinGraph Standalone EOD Ingestion & Backfill Script
 *
 * Keeps market data ingestion strictly decoupled from the Spring Boot runtime.
 * Runtime Java services read ONLY from MySQL.
 *
 * Usage:
 *   node scripts/ingest_nse_eod.mjs --mode=backfill --years=3
 *   node scripts/ingest_nse_eod.mjs --mode=daily --date=2026-12-15
 *   node scripts/ingest_nse_eod.mjs --mode=daily --auto-latest
 *
 * Environment variables (optional):
 *   DB_HOST=localhost DB_PORT=3306 DB_NAME=fingraph DB_USER=root DB_PASSWORD=...
 *   MYSQL_BIN="C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';
const NIFTY50_CSV_URL = 'https://nsearchives.nseindia.com/content/indices/ind_nifty50list.csv';

// ---------------------------------------------------------------------------
// CLI & Config
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const args = {
    mode: 'daily',
    years: 3,
    date: null,
    autoLatest: false,
    symbol: null,
    dryRun: false,
    dbHost: process.env.DB_HOST || 'localhost',
    dbPort: process.env.DB_PORT || '3306',
    dbName: process.env.DB_NAME || 'fingraph',
    dbUser: process.env.DB_USER || 'root',
    dbPassword: process.env.DB_PASSWORD || process.env.MYSQL_PWD || 'sujalSQL',
    mysqlBin: process.env.MYSQL_BIN || findMysqlBinary(),
  };

  for (const raw of argv.slice(2)) {
    if (raw === '--auto-latest') args.autoLatest = true;
    else if (raw === '--dry-run') args.dryRun = true;
    else if (raw.startsWith('--mode=')) args.mode = raw.slice(7);
    else if (raw.startsWith('--years=')) args.years = Math.max(1, parseInt(raw.slice(8), 10) || 3);
    else if (raw.startsWith('--date=')) args.date = raw.slice(7);
    else if (raw.startsWith('--symbol=')) args.symbol = raw.slice(9).trim().toUpperCase();
    else if (raw.startsWith('--db-host=')) args.dbHost = raw.slice(10);
    else if (raw.startsWith('--db-port=')) args.dbPort = raw.slice(10);
    else if (raw.startsWith('--db-name=')) args.dbName = raw.slice(10);
    else if (raw.startsWith('--db-user=')) args.dbUser = raw.slice(10);
    else if (raw.startsWith('--db-password=')) args.dbPassword = raw.slice(14);
  }
  return args;
}

function findMysqlBinary() {
  const winDefault = 'C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysql.exe';
  if (fs.existsSync(winDefault)) return winDefault;
  return 'mysql';
}

function getIstDateString(offsetDays = 0) {
  const now = new Date();
  // Shift to IST (+05:30)
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000 - offsetDays * 86400 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// CSV & ZIP Helpers (Zero third-party dependencies)
// ---------------------------------------------------------------------------
function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = parseCsvLine(line);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = vals[idx] ?? '';
    });
    return row;
  });
}

function extractFirstCsvFromZip(zipBuffer) {
  const eocdSig = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
  const eocdIdx = zipBuffer.lastIndexOf(eocdSig);
  if (eocdIdx < 0) throw new Error('Invalid ZIP buffer: EOCD signature not found');

  const cdOffset = zipBuffer.readUInt32LE(eocdIdx + 16);
  const compMethod = zipBuffer.readUInt16LE(cdOffset + 10);
  const compSize = zipBuffer.readUInt32LE(cdOffset + 20);
  const localHdrOffset = zipBuffer.readUInt32LE(cdOffset + 42);
  const localFnLen = zipBuffer.readUInt16LE(localHdrOffset + 26);
  const localExLen = zipBuffer.readUInt16LE(localHdrOffset + 28);
  const dataStart = localHdrOffset + 30 + localFnLen + localExLen;
  const compressed = zipBuffer.subarray(dataStart, dataStart + compSize);

  if (compMethod === 8) return zlib.inflateRawSync(compressed).toString('utf8');
  if (compMethod === 0) return compressed.toString('utf8');
  throw new Error(`Unsupported ZIP compression method: ${compMethod}`);
}

// ---------------------------------------------------------------------------
// Source Adapter 1: NSE NIFTY 50 Official Constituents
// ---------------------------------------------------------------------------
async function fetchNifty50Constituents() {
  const res = await fetch(NIFTY50_CSV_URL, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) {
    throw new Error(`Failed to fetch NIFTY 50 CSV: HTTP ${res.status}`);
  }
  const csvText = await res.text();
  const rows = parseCsv(csvText);

  return rows
    .filter((r) => r['Symbol'] && r['Series'] === 'EQ')
    .map((r) => ({
      symbol: r['Symbol'].trim().toUpperCase(),
      companyName: r['Company Name'].trim(),
      sector: r['Industry'].trim(),
      industry: r['Industry'].trim(),
      isin: r['ISIN Code']?.trim() || '',
    }));
}

// ---------------------------------------------------------------------------
// Source Adapter 2: NSE Official UDiFF Equity Bhavcopy (Daily EOD)
// ---------------------------------------------------------------------------
async function fetchNseBhavcopyForDate(dateStr, allowedSymbolsSet) {
  const compactDate = dateStr.replaceAll('-', '');
  const url = `https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_${compactDate}_F_0000.csv.zip`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (res.status === 404) {
    return null; // Weekend or NSE trading holiday
  }
  if (!res.ok) {
    throw new Error(`Failed to fetch NSE Bhavcopy for ${dateStr}: HTTP ${res.status}`);
  }

  const zipBuf = Buffer.from(await res.arrayBuffer());
  const csvText = extractFirstCsvFromZip(zipBuf);
  const rows = parseCsv(csvText);

  const prices = [];
  for (const r of rows) {
    const sym = (r['TckrSymb'] || '').trim().toUpperCase();
    const series = (r['SctySrs'] || '').trim().toUpperCase();
    if (series !== 'EQ' || !allowedSymbolsSet.has(sym)) continue;

    const close = parseFloat(r['ClsPric']);
    if (!Number.isFinite(close) || close <= 0) continue;

    prices.push({
      symbol: sym,
      priceDate: (r['TradDt'] || dateStr).trim(),
      open: parseFloat(r['OpnPric']) || close,
      high: parseFloat(r['HghPric']) || close,
      low: parseFloat(r['LwPric']) || close,
      close,
      adjustedClose: close,
      volume: parseInt(r['TtlTradgVol'], 10) || 0,
    });
  }
  return prices;
}

// ---------------------------------------------------------------------------
// Source Adapter 3: Yahoo Finance Chart API (.NS adjusted historical backfill)
// ---------------------------------------------------------------------------
async function fetchYahooHistorical(symbol, years = 3) {
  const yahooSymbol = `${symbol}.NS`;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=${years}y&interval=1d`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) {
    throw new Error(`Yahoo chart HTTP ${res.status} for ${yahooSymbol}`);
  }
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result || !Array.isArray(result.timestamp)) {
    throw new Error(`No chart data returned for ${yahooSymbol}`);
  }

  const timestamps = result.timestamp;
  const quote = result.indicators?.quote?.[0] || {};
  const adjArr = result.indicators?.adjclose?.[0]?.adjclose || [];

  const byDate = new Map();
  for (let i = 0; i < timestamps.length; i++) {
    const close = quote.close?.[i];
    if (close === null || close === undefined || !Number.isFinite(close) || close <= 0) continue;

    // Convert epoch seconds to IST trading date
    const istDate = new Date(timestamps[i] * 1000 + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const open = Number.isFinite(quote.open?.[i]) ? quote.open[i] : close;
    const high = Number.isFinite(quote.high?.[i]) ? quote.high[i] : close;
    const low = Number.isFinite(quote.low?.[i]) ? quote.low[i] : close;
    const adjClose = Number.isFinite(adjArr[i]) && adjArr[i] > 0 ? adjArr[i] : close;
    const volume = Number.isFinite(quote.volume?.[i]) ? Math.round(quote.volume[i]) : 0;

    byDate.set(istDate, {
      symbol,
      priceDate: istDate,
      open: round4(open),
      high: round4(high),
      low: round4(low),
      close: round4(close),
      adjustedClose: round4(adjClose),
      volume,
    });
  }

  return Array.from(byDate.values()).sort((a, b) => a.priceDate.localeCompare(b.priceDate));
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

// ---------------------------------------------------------------------------
// MySQL Persistence Helpers
// ---------------------------------------------------------------------------
function sqlEscape(val) {
  if (val === null || val === undefined) return 'NULL';
  return "'" + String(val).replaceAll('\\', '\\\\').replaceAll("'", "''") + "'";
}

function runMysqlBatch(args, sqlContent) {
  if (args.dryRun) {
    console.log(`[dry-run] Would execute ${sqlContent.split('\n').length} SQL lines.`);
    return '';
  }

  const mysqlArgs = [
    `-h${args.dbHost}`,
    `-P${args.dbPort}`,
    `-u${args.dbUser}`,
    '--default-character-set=utf8mb4',
    args.dbName,
  ];

  return execFileSync(args.mysqlBin, mysqlArgs, {
    input: sqlContent,
    encoding: 'utf8',
    env: { ...process.env, MYSQL_PWD: args.dbPassword },
    maxBuffer: 50 * 1024 * 1024,
  });
}

function buildUniverseSyncSql(constituents) {
  const lines = ['START TRANSACTION;'];

  // Migrate any legacy .BSE symbols in-place so existing portfolio holdings stay linked
  for (const c of constituents) {
    const legacySymbol = `${c.symbol}.BSE`;
    lines.push(
      `UPDATE stocks SET symbol=${sqlEscape(c.symbol)}, company_name=${sqlEscape(c.companyName)}, ` +
        `exchange='NSE', sector=${sqlEscape(c.sector)}, industry=${sqlEscape(c.industry)}, ` +
        `currency='INR', region='India', provider_symbol=${sqlEscape(c.symbol)}, status='ACTIVE' ` +
        `WHERE symbol=${sqlEscape(legacySymbol)} AND NOT EXISTS (SELECT 1 FROM (SELECT id FROM stocks WHERE symbol=${sqlEscape(c.symbol)}) t);`
    );
  }

  // Upsert all NIFTY 50 constituents
  for (const c of constituents) {
    lines.push(
      `INSERT INTO stocks (symbol, company_name, exchange, sector, industry, currency, region, provider_symbol, status) ` +
        `VALUES (${sqlEscape(c.symbol)}, ${sqlEscape(c.companyName)}, 'NSE', ${sqlEscape(c.sector)}, ${sqlEscape(c.industry)}, 'INR', 'India', ${sqlEscape(c.symbol)}, 'ACTIVE') ` +
        `ON DUPLICATE KEY UPDATE company_name=VALUES(company_name), exchange='NSE', sector=VALUES(sector), ` +
        `industry=VALUES(industry), currency='INR', region='India', provider_symbol=VALUES(provider_symbol), status='ACTIVE';`
    );
  }

  // Remove any unreferenced non-NIFTY-50 stocks (e.g. old foreign test symbols)
  const symbolList = constituents.map((c) => sqlEscape(c.symbol)).join(',');
  lines.push(
    `DELETE FROM stocks WHERE symbol NOT IN (${symbolList}) ` +
      `AND id NOT IN (SELECT DISTINCT stock_id FROM holdings) ` +
      `AND id NOT IN (SELECT DISTINCT stock_id FROM transactions);`
  );

  lines.push('COMMIT;');
  return lines.join('\n');
}

function buildPricesUpsertSql(prices) {
  if (prices.length === 0) return '';
  const lines = ['START TRANSACTION;'];
  const chunkSize = 250;

  for (let i = 0; i < prices.length; i += chunkSize) {
    const chunk = prices.slice(i, i + chunkSize);
    for (const p of chunk) {
      if (!/^[A-Z0-9&-]+$/.test(p.symbol) || !/^\d{4}-\d{2}-\d{2}$/.test(p.priceDate)) continue;
      lines.push(
        `INSERT INTO stock_prices (stock_id, price_date, open_price, high_price, low_price, close_price, adjusted_close, volume) ` +
          `SELECT id, ${sqlEscape(p.priceDate)}, ${p.open}, ${p.high}, ${p.low}, ${p.close}, ${p.adjustedClose}, ${p.volume} ` +
          `FROM stocks WHERE symbol=${sqlEscape(p.symbol)} AND exchange='NSE' ` +
          `ON DUPLICATE KEY UPDATE open_price=VALUES(open_price), high_price=VALUES(high_price), ` +
          `low_price=VALUES(low_price), close_price=VALUES(close_price), adjusted_close=VALUES(adjusted_close), volume=VALUES(volume);`
      );
    }
  }

  lines.push('COMMIT;');
  return lines.join('\n');
}

function checkCorporateActionAnomalies(symbol, prices) {
  const anomalies = [];
  for (let i = 1; i < prices.length; i++) {
    const prev = prices[i - 1].adjustedClose || prices[i - 1].close;
    const curr = prices[i].adjustedClose || prices[i].close;
    if (prev > 0) {
      const pct = (curr - prev) / prev;
      if (Math.abs(pct) > 0.35) {
        anomalies.push(`${symbol} on ${prices[i].priceDate}: ${(pct * 100).toFixed(1)}%`);
      }
    }
  }
  return anomalies;
}

// ---------------------------------------------------------------------------
// Main Execution
// ---------------------------------------------------------------------------
async function main() {
  const args = parseArgs(process.argv);
  console.log(`[FinGraph EOD Ingest] Mode=${args.mode}, DB=${args.dbHost}:${args.dbPort}/${args.dbName}`);

  const constituents = await fetchNifty50Constituents();
  console.log(`[Universe] Loaded ${constituents.length} NIFTY 50 constituents with NSE Industry/Sector labels.`);

  const targetConstituents = args.symbol
    ? constituents.filter((c) => c.symbol === args.symbol)
    : constituents;

  if (targetConstituents.length === 0) {
    throw new Error(`No matching NIFTY 50 symbol found for ${args.symbol}`);
  }

  const universeSql = buildUniverseSyncSql(constituents);
  runMysqlBatch(args, universeSql);
  console.log('[Universe] Synced stocks table in MySQL (NSE / INR / India).');

  const allowedSet = new Set(targetConstituents.map((c) => c.symbol));

  if (args.mode === 'backfill') {
    let totalRows = 0;
    const allAnomalies = [];

    for (let idx = 0; idx < targetConstituents.length; idx++) {
      const c = targetConstituents[idx];
      try {
        const prices = await fetchYahooHistorical(c.symbol, args.years);
        const anomalies = checkCorporateActionAnomalies(c.symbol, prices);
        allAnomalies.push(...anomalies);

        const sql = buildPricesUpsertSql(prices);
        if (sql) runMysqlBatch(args, sql);
        totalRows += prices.length;
        console.log(`  [${idx + 1}/${targetConstituents.length}] ${c.symbol} (${c.sector}): ${prices.length} daily bars`);
      } catch (err) {
        console.error(`  [ERROR] ${c.symbol}: ${err.message}`);
      }
    }

    // Overlay latest available NSE Bhavcopy so the latest EOD bar comes directly from NSE
    for (let offset = 0; offset <= 4; offset++) {
      const d = getIstDateString(offset);
      const bhavPrices = await fetchNseBhavcopyForDate(d, allowedSet);
      if (bhavPrices && bhavPrices.length > 0) {
        runMysqlBatch(args, buildPricesUpsertSql(bhavPrices));
        console.log(`[NSE Bhavcopy] Overlaid ${bhavPrices.length} official NSE EOD bars for ${d}.`);
        break;
      }
    }

    console.log(`[Backfill Complete] Upserted ${totalRows} historical EOD price rows.`);
    if (allAnomalies.length > 0) {
      console.log(`[Notice] Large single-day moves (>35%) detected (verify corporate actions/demergers): ${allAnomalies.join(', ')}`);
    }
  } else if (args.mode === 'daily') {
    let loaded = null;
    if (args.date) {
      loaded = await fetchNseBhavcopyForDate(args.date, allowedSet);
      if (!loaded) {
        console.log(`[NSE Bhavcopy] No bhavcopy published for ${args.date} (holiday or weekend).`);
        return;
      }
    } else {
      const maxLookback = args.autoLatest ? 5 : 0;
      for (let offset = 0; offset <= maxLookback; offset++) {
        const d = getIstDateString(offset);
        const rows = await fetchNseBhavcopyForDate(d, allowedSet);
        if (rows && rows.length > 0) {
          loaded = rows;
          console.log(`[NSE Bhavcopy] Fetched ${rows.length} EOD bars for ${d}.`);
          break;
        }
      }
    }

    if (!loaded || loaded.length === 0) {
      console.log('[NSE Bhavcopy] No matching EOD rows found.');
      return;
    }

    runMysqlBatch(args, buildPricesUpsertSql(loaded));
    console.log(`[Daily Import Complete] Upserted ${loaded.length} EOD price bars into MySQL.`);
  } else {
    throw new Error(`Unknown --mode=${args.mode}. Use 'backfill' or 'daily'.`);
  }
}

main().catch((err) => {
  console.error('[Fatal]', err);
  process.exit(1);
});
