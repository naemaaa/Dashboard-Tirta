import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import XLSX from 'xlsx'

const DEFAULT_URLS = {
  master: 'https://1drv.ms/x/c/91bfd97920eb749f/IQCdNxmxmw1dQJNhiEWiOvOPAUMNVvmVa5NbtHLSnE2LAoA?e=awmD8v',
  ews_alps: 'https://1drv.ms/x/c/91bfd97920eb749f/IQAMDh9u-137Q7cGzN_Lr-Y6AQXyHpEbl1qAq2ow_4yne_k?e=M3kKsn',
  ews_hubungan: 'https://1drv.ms/x/c/91bfd97920eb749f/IQCyJrPPrgQnSoxn3iqtZcvYAZu6P0BlyGGmzpyx5rjIlu4?e=QRx7I9',
}

function sendDevJson(req, res, jsonStr, sourceTag = 'onedrive_live_sync') {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('X-Data-Source', sourceTag)
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
  res.setHeader('Vary', 'Accept-Encoding')

  const acceptEncoding = String(req.headers['accept-encoding'] || '')
  if (acceptEncoding.includes('gzip')) {
    const gz = zlib.gzipSync(Buffer.from(jsonStr, 'utf-8'))
    res.setHeader('Content-Encoding', 'gzip')
    res.statusCode = 200
    return res.end(gz)
  }
  res.statusCode = 200
  return res.end(jsonStr)
}

// Custom dev middleware for /api/sync-onedrive (Auto-checks OneDrive metadata on reload & sync)
function oneDriveApiPlugin() {
  return {
    name: 'onedrive-api-dev-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url && req.url.startsWith('/api/sync-onedrive')) {
          try {
            const urlObj = new URL(req.url, 'http://localhost')
            const dbParam = urlObj.searchParams.get('db')
            const isEwsAlps = dbParam === 'ews_alps'
            const isEwsHubungan = dbParam === 'ews' || dbParam === 'harga_arus'
            const isSync = urlObj.searchParams.get('action') === 'sync'

            const key = isEwsAlps ? 'ews_alps' : isEwsHubungan ? 'ews_hubungan' : 'master'
            const targetFilename = isEwsAlps
              ? 'ewsAlpsDatabase.json'
              : isEwsHubungan
              ? 'ewsDatabase.json'
              : 'masterDatabase.json'
            const jsonPath = path.resolve(import.meta.dirname, 'public/data', targetFilename)

            let existingJsonStr = null
            let existingMeta = null
            if (fs.existsSync(jsonPath)) {
              existingJsonStr = fs.readFileSync(jsonPath, 'utf-8')
              try {
                existingMeta = JSON.parse(existingJsonStr)?.meta || null
              } catch {
                existingMeta = null
              }
            }

            // Check live OneDrive via lightweight Badger HTTP protocol (auto-pulls if newer or action=sync)
            try {
              const { downloadOneDriveExcel } = await import('./src/services/oneDriveDownloader.js')
              const shareUrl =
                (isEwsAlps ? process.env.VITE_ONEDRIVE_EWS_URL : isEwsHubungan ? process.env.VITE_ONEDRIVE_HARGA_ARUS_URL : (process.env.ONEDRIVE_EXCEL_URL || process.env.VITE_ONEDRIVE_MASTER_URL)) ||
                DEFAULT_URLS[key]

              const dlResult = await downloadOneDriveExcel(shareUrl, isSync ? null : existingMeta)

              if (dlResult.unchanged && existingJsonStr) {
                return sendDevJson(req, res, existingJsonStr, 'onedrive_verified_up_to_date')
              }

              if (dlResult.buffer) {
                console.log(`[Dev Server] Mengompilasi dataset terbaru dari OneDrive (${key}, ${(dlResult.buffer.length / 1024 / 1024).toFixed(2)} MB)...`)
                let compiled = null
                if (isEwsAlps || isEwsHubungan) {
                  const { parseAlpsEwsWorkbook, parseEwsWorkbook } = await import('./src/services/ewsDataParser.js')
                  const wb = XLSX.read(dlResult.buffer, { type: 'buffer' })
                  compiled = isEwsAlps ? parseAlpsEwsWorkbook(wb) : parseEwsWorkbook(wb)
                } else {
                  const { compileWorkbook, MASTER_REQUIRED_SHEETS } = await import('./src/services/masterCompiler.js')
                  const seed = await import('./src/data/seedData.js')
                  const wb = XLSX.read(dlResult.buffer, { type: 'buffer', sheets: MASTER_REQUIRED_SHEETS })
                  const result = compileWorkbook(wb, {
                    REF_KOMODITAS: seed.REF_KOMODITAS,
                    REF_WILAYAH: seed.REF_WILAYAH,
                    REF_SATUAN: seed.REF_SATUAN,
                    REF_KLASTER_RESPONDEN: seed.REF_KLASTER_RESPONDEN,
                    respondents: [],
                  })
                  compiled = result.dataset
                }

                compiled.meta = {
                  ...(compiled.meta || {}),
                  sourceLastModified: dlResult.meta?.lastModifiedDateTime || new Date().toISOString(),
                  sourceSize: dlResult.meta?.size || dlResult.buffer.length,
                  compiledAt: new Date().toISOString(),
                }

                const freshJsonStr = JSON.stringify(compiled)
                fs.writeFileSync(jsonPath, freshJsonStr, 'utf-8')
                return sendDevJson(req, res, freshJsonStr, 'onedrive_live_compiled')
              }
            } catch (syncErr) {
              console.warn(`[Dev Server] OneDrive live check warning (${key}), serving local JSON:`, syncErr.message)
            }

            if (existingJsonStr) {
              return sendDevJson(req, res, existingJsonStr, 'local_static_fallback')
            }

            res.statusCode = 404
            return res.end(JSON.stringify({ error: `${targetFilename} not found` }))
          } catch (err) {
            res.statusCode = 500
            return res.end(JSON.stringify({ error: err.message }))
          }
        }
        next()
      })
    }
  }
}

// Helper to reliably retrieve Groq API keys from process.env or .env file
function getGroqKeys() {
  const keys = [
    process.env.GROQ_API_KEY,
    process.env.GROQ_API_KEY_SECONDARY,
    process.env.VITE_GROQ_API_KEY,
  ];

  try {
    const envPath = path.resolve(import.meta.dirname, '.env');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      envContent.split('\n').forEach(line => {
        const trimmed = line.trim();
        if (trimmed.startsWith('GROQ_API_KEY=') || trimmed.startsWith('GROQ_API_KEY_SECONDARY=') || trimmed.startsWith('VITE_GROQ_API_KEY=')) {
          const parts = trimmed.split('=');
          parts.shift();
          const val = parts.join('=').trim();
          if (val) keys.push(val);
        }
      });
    }
  } catch {
    // ignore
  }

  return [...new Set(keys.filter(Boolean).map(k => k.trim()))];
}

// Custom dev middleware for /api/ai-advisor
function aiAdvisorPlugin() {
  return {
    name: 'ai-advisor-dev-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url && req.url.startsWith('/api/ai-advisor')) {
          try {
            let body = {};
            if (req.method === 'POST') {
              const buffers = [];
              for await (const chunk of req) {
                buffers.push(chunk);
              }
              const rawBody = Buffer.concat(buffers).toString();
              if (rawBody) body = JSON.parse(rawBody);
            }

            const GROQ_KEYS = getGroqKeys();
            if (GROQ_KEYS.length === 0) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 200;
              return res.end(JSON.stringify({ fallback: true, reason: 'local_smart_synthesis' }));
            }
            const GROQ_MODELS = [
              'llama-3.3-70b-versatile',
              'llama-3.1-8b-instant',
              'mixtral-8x7b-32768'
            ];

            const systemPrompt = `Anda adalah Senior Macroeconomic & Food Supply Policy Advisor di Bank Indonesia Kantor Perwakilan DIY dan Tim Pengendalian Inflasi Daerah (TPID) D.I. Yogyakarta.
Berikan 3 rekomendasi kebijakan taktis dan strategis berbasis data nyata.
OUTPUT WAJIB JSON DENGAN STRUKTUR:
{
  "insights": [
    {
      "id": "insight-1",
      "category": "KESEIMBANGAN PASOKAN & LOGISTIK",
      "status": "Surplus Pasokan / Defisit Kritis / Seimbang",
      "badgeColor": "green / red / amber",
      "content": "Analisis neraca masuk vs keluar dan rekomendasi aksi logistik 2-3 kalimat ringkas.",
      "timestamp": "Groq LPU Synthesis"
    },
    {
      "id": "insight-2",
      "category": "KETERGANTUNGAN EKSTERNAL & KAD",
      "status": "Ketergantungan Kritis / Ketergantungan Sedang / Mandiri Lokal",
      "badgeColor": "green / red / amber",
      "content": "Analisis asal pasokan dan rekomendasi Kerjasama Antar Daerah (KAD) 2-3 kalimat ringkas.",
      "timestamp": "TPID Policy Matrix"
    },
    {
      "id": "insight-3",
      "category": "STABILITAS HARGA & MARJIN TPID",
      "status": "Marjin Sehat / Marjin Tertekan / Waspada Disparitas",
      "badgeColor": "green / red / amber",
      "content": "Analisis transmisi harga jual vs beli, marjin, serta mitigasi inflasi 2-3 kalimat ringkas.",
      "timestamp": "Early Warning System"
    }
  ]
}`;

            const userPrompt = `Data Dashboard Terkini:
- Modul: ${body.tabTitle || 'Ringkasan Utama'}
- Komoditas: ${body.selectedKomoditas || 'Semua'}
- Wilayah: ${body.selectedWilayah || 'Semua Wilayah DIY'}
- Periode: ${body.selectedPeriode || '2026-W38'}
- Volume Masuk: ${body.currentMetrics?.volMasuk || 0} ${body.dominantUnit || 'Ton'}
- Volume Keluar: ${body.currentMetrics?.volKeluar || 0} ${body.dominantUnit || 'Ton'}
- Neraca Bersih: ${body.currentMetrics?.neracaBersih || 0} ${body.dominantUnit || 'Ton'} (${body.currentMetrics?.statusNeraca || 'SEIMBANG'})
- Harga Beli: Rp ${Math.round(body.currentMetrics?.avgHargaBeli || 0).toLocaleString('id-ID')}
- Harga Jual: Rp ${Math.round(body.currentMetrics?.avgHargaJual || 0).toLocaleString('id-ID')}
- Marjin: Rp ${Math.round(body.currentMetrics?.marginRp || 0).toLocaleString('id-ID')} (${(body.currentMetrics?.marginPct || 0).toFixed(1)}%)
- Ketergantungan Luar DIY: ${Math.round(body.pctLuarDiy || 0)}%

Berikan output JSON kebijakan sekarang:`;

            for (const key of GROQ_KEYS) {
              for (const model of GROQ_MODELS) {
                try {
                  const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                      'Authorization': `Bearer ${key}`,
                      'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                      model,
                      messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userPrompt }
                      ],
                      response_format: { type: 'json_object' },
                      temperature: 0.3,
                      max_tokens: 800
                    })
                  });

                  if (groqRes.ok) {
                    const groqJson = await groqRes.json();
                    const contentStr = groqJson.choices?.[0]?.message?.content;
                    if (contentStr) {
                      res.setHeader('Content-Type', 'application/json');
                      res.setHeader('X-AI-Engine', `Groq-${model}`);
                      res.statusCode = 200;
                      return res.end(contentStr);
                    }
                  } else {
                    const errText = await groqRes.text();
                    console.warn(`[Groq Dev Middleware] Key/Model (${model}) error ${groqRes.status}:`, errText);
                  }
                } catch (e) {
                  console.warn(`[Groq Dev Middleware] Fetch error with model ${model}:`, e.message);
                }
              }
            }

            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 200;
            return res.end(JSON.stringify({ fallback: true, reason: 'groq_unavailable' }));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 200;
            return res.end(JSON.stringify({ fallback: true, error: err.message }));
          }
        }
        next();
      });
    }
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    oneDriveApiPlugin(),
    aiAdvisorPlugin(),
  ],
  resolve: {
    alias: {
      stream: path.resolve(import.meta.dirname, 'src/utils/streamShim.js'),
    }
  },
  define: {
    'process.env': {},
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
  }
})
