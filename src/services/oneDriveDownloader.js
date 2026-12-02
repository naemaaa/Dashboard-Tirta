// Pure-HTTP Microsoft OneDrive Personal & SharePoint Downloader
// Works in Node.js Serverless (Vercel) & Local Vite Dev Server — No Puppeteer/Chrome Needed

const BADGER_APP_ID = '5cbed6ac-a083-4e14-b191-b4ba07653de2';
const BADGER_ENDPOINT = 'https://api-badgerp.svc.ms/v1.0/token';

let _cachedBadgerToken = null;
let _cachedBadgerExpiry = 0;

/**
 * Encode any OneDrive sharing URL into Microsoft Graph / OneDrive v2.0 share token (u!<base64url>)
 */
export function encodeOneDriveShareToken(shareUrl) {
  const cleanUrl = String(shareUrl || '').trim();
  const b64 = Buffer.from(cleanUrl, 'utf8')
    .toString('base64')
    .replace(/=+$/, '')
    .replace(/\//g, '_')
    .replace(/\+/g, '-');
  return `u!${b64}`;
}

/**
 * Obtain anonymous Badger token for OneDrive Personal (my.microsoftpersonalcontent.com)
 */
async function getBadgerToken() {
  const now = Date.now();
  if (_cachedBadgerToken && now < _cachedBadgerExpiry) {
    return _cachedBadgerToken;
  }

  const res = await fetch(BADGER_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ appId: BADGER_APP_ID }),
  });

  if (!res.ok) {
    throw new Error(`Badger token request failed (${res.status})`);
  }

  const json = await res.json();
  if (!json?.token) {
    throw new Error('Badger token missing in response');
  }

  _cachedBadgerToken = json.token;
  // Cache token for 25 minutes
  _cachedBadgerExpiry = now + 25 * 60 * 1000;
  return _cachedBadgerToken;
}

/**
 * Fetch lightweight file metadata + temporary direct @content.downloadUrl from OneDrive (~200ms)
 */
export async function fetchOneDriveMetadata(shareUrl) {
  if (!shareUrl) throw new Error('OneDrive share URL is empty');

  // OneDrive Personal short link (1drv.ms) or onedrive.live.com
  if (shareUrl.includes('1drv.ms') || shareUrl.includes('onedrive.live.com') || shareUrl.includes('microsoftpersonalcontent.com')) {
    const shareToken = encodeOneDriveShareToken(shareUrl);
    const token = await getBadgerToken();
    const metaUrl = `https://my.microsoftpersonalcontent.com/_api/v2.0/shares/${shareToken}/driveitem`;

    const metaRes = await fetch(metaUrl, {
      headers: {
        Authorization: `Badger ${token}`,
        Prefer: 'autoredeem',
        Accept: 'application/json',
      },
    });

    if (metaRes.ok) {
      const meta = await metaRes.json();
      return {
        name: meta.name || null,
        size: Number(meta.size) || 0,
        lastModifiedDateTime: meta.lastModifiedDateTime || null,
        downloadUrl: meta['@content.downloadUrl'] || null,
      };
    }
  }

  // Fallback for corporate SharePoint / direct download links
  const dlUrl = shareUrl.includes('1drv.ms')
    ? (shareUrl.includes('?') ? `${shareUrl}&download=1` : `${shareUrl}?download=1`)
    : shareUrl;

  return {
    name: null,
    size: 0,
    lastModifiedDateTime: null,
    downloadUrl: dlUrl,
  };
}

/**
 * Download raw .xlsx ArrayBuffer/Buffer from OneDrive and verify ZIP magic bytes (PK\x03\x04)
 */
export async function downloadOneDriveExcel(shareUrl, existingMeta = null) {
  const meta = await fetchOneDriveMetadata(shareUrl);

  // Skip full binary download if file on OneDrive has identical timestamp & size
  if (
    existingMeta &&
    meta.lastModifiedDateTime &&
    existingMeta.sourceLastModified === meta.lastModifiedDateTime &&
    (!meta.size || existingMeta.sourceSize === meta.size)
  ) {
    return { unchanged: true, meta, buffer: null };
  }

  if (!meta.downloadUrl) {
    throw new Error('Could not resolve @content.downloadUrl from OneDrive');
  }

  const response = await fetch(meta.downloadUrl, {
    redirect: 'follow',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/octet-stream, */*',
    },
  });

  if (!response.ok) {
    throw new Error(`OneDrive binary download HTTP ${response.status}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer.slice(0, 4));
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4B && bytes[2] === 0x03 && bytes[3] === 0x04;

  if (!isZip) {
    throw new Error('Downloaded payload from OneDrive is not a valid XLSX/ZIP archive');
  }

  return {
    unchanged: false,
    meta,
    buffer: Buffer.from(arrayBuffer),
  };
}
