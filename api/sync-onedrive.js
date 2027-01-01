// Vercel Serverless Function & API Proxy for Live OneDrive Sync
// Bank Indonesia KPw DIY · PSEKUIN UPN Veteran Yogyakarta

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import XLSX from 'xlsx';
import { compileWorkbook, MASTER_REQUIRED_SHEETS } from '../src/services/masterCompiler.js';
import { parseAlpsEwsWorkbook, parseEwsWorkbook } from '../src/services/ewsDataParser.js';
import { downloadOneDriveExcel } from '../src/services/oneDriveDownloader.js';
import { REF_KOMODITAS, REF_WILAYAH, REF_SATUAN, REF_KLASTER_RESPONDEN } from '../src/data/seedData.js';

export const config = {
  maxDuration: 60,
};

// Warm Lambda in-memory cache (keyed by dataset type)
const _memCache = {
  master: null,       // { meta, rawJson, gzipBuffer }
  ews_alps: null,
  ews_hubungan: null,
};
// M19: batasi panggilan action=sync (maks 1x per 60 detik per dataset)
const SYNC_COOLDOWN_MS = 60 * 1000;
const _lastForcedSyncAt = {
  master: 0,
  ews_alps: 0,
  ews_hubungan: 0,
};

function sendCompressedJson(req, res, jsonString, prebuiltGzip = null, sourceHeader = 'onedrive_live_compiled', extraHeaders = {}) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Data-Source', sourceHeader);
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Vary', 'Accept-Encoding');
  for (const [k, v] of Object.entries(extraHeaders)) {
    if (v !== undefined && v !== null && v !== '') res.setHeader(k, String(v));
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (acceptEncoding.includes('gzip')) {
    const gz = prebuiltGzip || zlib.gzipSync(Buffer.from(jsonString, 'utf-8'));
    res.setHeader('Content-Encoding', 'gzip');
    return res.status(200).send(gz);
  }
  return res.status(200).send(jsonString);
}

// M05: pastikan nama usaha dan nama narasumber tidak pernah terkirim lewat API
function sanitizeDatasetPII(dataset) {
  if (!dataset || typeof dataset !== 'object') return dataset;
  const anonymizeRows = (rows) => Array.isArray(rows)
    ? rows.map((r) => {
        if (!r || typeof r !== 'object') return r;
        const { nama_narasumber: _nn, nama_usaha: _nu, alamat: _al, telepon: _tl, ...rest } = r;
        if (rest.id_responden && rest.nama_responden) {
          rest.nama_responden = rest.id_responden;
        }
        return rest;
      })
    : rows;

  return {
    ...dataset,
    laporan_ringkasan: anonymizeRows(dataset.laporan_ringkasan),
    arus_masuk: anonymizeRows(dataset.arus_masuk),
    arus_keluar: anonymizeRows(dataset.arus_keluar),
    respondents: Array.isArray(dataset.respondents)
      ? dataset.respondents.map((r) => {
          const { nama_narasumber: _nn, nama_usaha: _nu, telepon: _tl, ...rest } = r || {};
          return { ...rest, nama_responden: rest.id_responden || rest.uid || 'Responden' };
        })
      : dataset.respondents,
  };
}

function readStaticEntry(cacheKey) {
  const filename =
    cacheKey === 'ews_alps'
      ? 'ewsAlpsDatabase.json'
      : cacheKey === 'ews_hubungan'
      ? 'ewsDatabase.json'
      : 'masterDatabase.json';
  const jsonPath = path.join(process.cwd(), 'public', 'data', filename);
  if (!fs.existsSync(jsonPath)) return null;
  let rawJson = fs.readFileSync(jsonPath, 'utf-8');
  let parsedMeta = null;
  try {
    const parsed = JSON.parse(rawJson);
    parsedMeta = parsed?.meta || null;
    if (cacheKey === 'master') {
      rawJson = JSON.stringify(sanitizeDatasetPII(parsed));
    }
  } catch {
    parsedMeta = null;
  }
  return { rawJson, meta: parsedMeta };
}

function compileMasterBuffer(buffer, existingRespondents = []) {
  const wb = XLSX.read(Buffer.from(buffer), { type: 'buffer', sheets: MASTER_REQUIRED_SHEETS });
  const { dataset } = compileWorkbook(wb, {
    REF_KOMODITAS,
    REF_WILAYAH,
    REF_SATUAN,
    REF_KLASTER_RESPONDEN,
    respondents: existingRespondents,
  });
  return dataset;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const dbParam = req.query?.db;
  const isEwsAlps = dbParam === 'ews_alps';
  const isEwsHubungan = dbParam === 'ews' || dbParam === 'harga_arus';
  const requestedSync = req.query?.action === 'sync';
  const cacheKey = isEwsAlps ? 'ews_alps' : isEwsHubungan ? 'ews_hubungan' : 'master';

  const now = Date.now();
  const canForceSync = requestedSync && (now - _lastForcedSyncAt[cacheKey] >= SYNC_COOLDOWN_MS);
  if (requestedSync && !canForceSync) {
    res.setHeader('X-Sync-Throttled', 'true');
  }
  const forceSync = canForceSync;
  if (forceSync) _lastForcedSyncAt[cacheKey] = now;

  // Item 2: baca tautan Master hanya dari environment variable (jangan ditulis di kode)
  const oneDriveUrl = isEwsAlps
    ? (process.env.VITE_ONEDRIVE_EWS_URL || '')
    : isEwsHubungan
    ? (process.env.VITE_ONEDRIVE_HARGA_ARUS_URL || '')
    : (process.env.ONEDRIVE_EXCEL_URL || process.env.VITE_ONEDRIVE_MASTER_URL || '');

  const staticEntry = !_memCache[cacheKey] ? readStaticEntry(cacheKey) : null;
  const baselineMeta = forceSync ? null : (_memCache[cacheKey]?.meta || staticEntry?.meta || null);

  let syncFailureReason = null;
  try {
    if (!oneDriveUrl) {
      throw new Error(`Environment variable URL OneDrive untuk ${cacheKey} belum diset`);
    }
    // 1. Check OneDrive metadata (~200ms) & download only if newer or forceSync=true
    const dlResult = await downloadOneDriveExcel(oneDriveUrl, baselineMeta);

    if (dlResult.unchanged) {
      if (_memCache[cacheKey]) {
        return sendCompressedJson(
          req,
          res,
          _memCache[cacheKey].rawJson,
          _memCache[cacheKey].gzipBuffer,
          'onedrive_verified_up_to_date'
        );
      }
      if (staticEntry) {
        const gz = zlib.gzipSync(Buffer.from(staticEntry.rawJson, 'utf-8'));
        _memCache[cacheKey] = {
          meta: staticEntry.meta,
          rawJson: staticEntry.rawJson,
          gzipBuffer: gz,
        };
        return sendCompressedJson(req, res, staticEntry.rawJson, gz, 'onedrive_verified_static');
      }
    }

    if (dlResult.buffer) {
      let dataset = null;
      if (isEwsAlps) {
        const wb = XLSX.read(dlResult.buffer, { type: 'buffer' });
        dataset = parseAlpsEwsWorkbook(wb);
      } else if (isEwsHubungan) {
        const wb = XLSX.read(dlResult.buffer, { type: 'buffer' });
        dataset = parseEwsWorkbook(wb);
      } else {
        dataset = compileMasterBuffer(dlResult.buffer);
      }

      const freshMeta = {
        ...(dataset.meta || {}),
        sourceLastModified: dlResult.meta?.lastModifiedDateTime || new Date().toISOString(),
        sourceSize: dlResult.meta?.size || dlResult.buffer.length,
        compiledAt: new Date().toISOString(),
        idValidationStatus: isEwsAlps || isEwsHubungan ? 'not_applicable' : 'not_checked',
      };
      dataset.meta = freshMeta;

      const isValid = isEwsAlps || isEwsHubungan
        ? Array.isArray(dataset.heatmap) && dataset.heatmap.length > 0
        : Array.isArray(dataset.laporan_ringkasan) && dataset.laporan_ringkasan.length > 0;

      if (isValid) {
        const rawJson = JSON.stringify(dataset);
        const gzipBuffer = zlib.gzipSync(Buffer.from(rawJson, 'utf-8'));
        _memCache[cacheKey] = { meta: freshMeta, rawJson, gzipBuffer };
        return sendCompressedJson(req, res, rawJson, gzipBuffer, 'onedrive_live_compiled', {
          'X-Sync-Status': 'ok',
          'X-Data-Date': freshMeta.sourceLastModified,
          'X-Id-Validation': freshMeta.idValidationStatus,
        });
      }
    }
  } catch (liveErr) {
    syncFailureReason = liveErr.message;
    console.warn(`[API Sync OneDrive] Live OneDrive pull warning (${cacheKey}), falling back to cached/static:`, liveErr.message);
  }

  // 2. Fallback to warm memory cache or static JSON (gzipped so it never exceeds Vercel 4.5MB limit)
  if (_memCache[cacheKey]) {
    return sendCompressedJson(
      req,
      res,
      _memCache[cacheKey].rawJson,
      _memCache[cacheKey].gzipBuffer,
      'memory_cache_fallback',
      {
        'X-Sync-Status': 'failed',
        'X-Data-Date': _memCache[cacheKey].meta?.sourceLastModified || _memCache[cacheKey].meta?.compiledAt || '',
        'X-Id-Validation': _memCache[cacheKey].meta?.idValidationStatus || 'not_checked',
        ...(syncFailureReason ? { 'X-Sync-Error': syncFailureReason.slice(0, 120) } : {}),
      }
    );
  }

  const fallbackStatic = staticEntry || readStaticEntry(cacheKey);
  if (fallbackStatic) {
    const gz = zlib.gzipSync(Buffer.from(fallbackStatic.rawJson, 'utf-8'));
    _memCache[cacheKey] = {
      meta: fallbackStatic.meta,
      rawJson: fallbackStatic.rawJson,
      gzipBuffer: gz,
    };
    return sendCompressedJson(req, res, fallbackStatic.rawJson, gz, 'static_json_fallback', {
      'X-Sync-Status': 'failed',
      'X-Data-Date': fallbackStatic.meta?.sourceLastModified || fallbackStatic.meta?.compiledAt || '',
      'X-Id-Validation': fallbackStatic.meta?.idValidationStatus || 'not_checked',
      ...(syncFailureReason ? { 'X-Sync-Error': syncFailureReason.slice(0, 120) } : {}),
    });
  }

  return res.status(404).json({ error: 'Dataset file not found' });
}
