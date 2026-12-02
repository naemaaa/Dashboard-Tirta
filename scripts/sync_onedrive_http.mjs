import fs from 'fs';
import path from 'path';
import { downloadOneDriveExcel } from '../src/services/oneDriveDownloader.js';

const SOURCES = {
  master: {
    filename: 'Master Database.xlsx',
    url: process.env.ONEDRIVE_EXCEL_URL || process.env.VITE_ONEDRIVE_MASTER_URL || 'https://1drv.ms/x/c/91bfd97920eb749f/IQCdNxmxmw1dQJNhiEWiOvOPAUMNVvmVa5NbtHLSnE2LAoA?e=awmD8v',
  },
  alps: {
    filename: 'Dashboard ALPS EWS DIY PIHPS AB29092026.xlsx',
    url: process.env.VITE_ONEDRIVE_EWS_URL || 'https://1drv.ms/x/c/91bfd97920eb749f/IQAMDh9u-137Q7cGzN_Lr-Y6AQXyHpEbl1qAq2ow_4yne_k?e=M3kKsn',
  },
  hubungan: {
    filename: 'Dashboard Hubungan Harga dan Arus Perdagangan.xlsx',
    url: process.env.VITE_ONEDRIVE_HARGA_ARUS_URL || 'https://1drv.ms/x/c/91bfd97920eb749f/IQCyJrPPrgQnSoxn3iqtZcvYAZu6P0BlyGGmzpyx5rjIlu4?e=QRx7I9',
  },
};

async function main() {
  const scratchDir = path.resolve('scratch');
  if (!fs.existsSync(scratchDir)) {
    fs.mkdirSync(scratchDir, { recursive: true });
  }

  const metaFilePath = path.join(scratchDir, 'onedrive_meta.json');
  let metaStore = {};
  if (fs.existsSync(metaFilePath)) {
    try {
      metaStore = JSON.parse(fs.readFileSync(metaFilePath, 'utf-8'));
    } catch {
      metaStore = {};
    }
  }

  const arg = (process.argv[2] || 'all').toLowerCase();
  const keys = arg === 'all' ? ['master', 'alps', 'hubungan'] : [arg].filter(k => SOURCES[k]);

  for (const key of keys) {
    const src = SOURCES[key];
    console.log(`[OneDrive HTTP Sync] Downloading ${key} (${src.filename})...`);
    const { buffer, meta } = await downloadOneDriveExcel(src.url, null);
    const outPath = path.join(scratchDir, src.filename);
    fs.writeFileSync(outPath, buffer);
    metaStore[key] = {
      sourceLastModified: meta.lastModifiedDateTime || new Date().toISOString(),
      sourceSize: meta.size || buffer.length,
      syncedAt: new Date().toISOString(),
    };
    console.log(`[OneDrive HTTP Sync] Saved ${outPath} (${(buffer.length / 1024 / 1024).toFixed(2)} MB, modified: ${meta.lastModifiedDateTime})`);
  }

  fs.writeFileSync(metaFilePath, JSON.stringify(metaStore, null, 2));
}

main().catch(err => {
  console.error('[OneDrive HTTP Sync] Error:', err);
  process.exit(1);
});
