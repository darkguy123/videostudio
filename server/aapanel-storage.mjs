import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT || 8787);
const STORAGE_ROOT = path.resolve(process.env.STORAGE_ROOT || './aapanel-storage-data');
const UPLOAD_TOKEN = process.env.AAPANEL_STORAGE_TOKEN || '';
const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';
const ALLOWED_ORIGIN = process.env.CORS_ORIGIN || '*';

const MIME_TYPES = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

fs.mkdirSync(STORAGE_ROOT, { recursive: true });

function safeSegment(val, fallback = 'default') {
  const clean = String(val || fallback).replace(/[^a-zA-Z0-9._-]/g, '_');
  return clean.replace(/^\.+/, '') || fallback;
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Storage-Token, X-User-Id, X-Folder, X-Filename, X-Social-Platform, X-Social-Token, X-Social-Account-Id, X-Social-Title, X-Social-Caption, X-Social-Video-Url',
  );
}

function json(res, status, data) {
  setCors(res);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function checkAuth(req) {
  if (!UPLOAD_TOKEN) return true;
  const header = req.headers['x-storage-token'] || req.headers['authorization']?.replace(/^Bearer\s+/i, '');
  return header === UPLOAD_TOKEN;
}

const server = http.createServer((req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    json(res, 200, { ok: true, service: 'aapanel-storage', storageRoot: STORAGE_ROOT });
    return;
  }

  // POST /api/paystack/verify
  if (req.method === 'POST' && url.pathname === '/api/paystack/verify') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        const reference = String(body.reference || '').trim();
        if (!reference) {
          json(res, 400, { ok: false, error: 'Missing Paystack reference.' });
          return;
        }
        if (!PAYSTACK_SECRET_KEY) {
          json(res, 400, { ok: false, error: 'PAYSTACK_SECRET_KEY is not configured on the server.' });
          return;
        }
        const psRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
          headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}` },
        });
        const psData = await psRes.json();
        if (!psRes.ok || !psData.status || psData.data?.status !== 'success') {
          json(res, 400, { ok: false, error: psData.message || 'Paystack transaction not verified.' });
          return;
        }
        json(res, 200, {
          ok: true,
          reference,
          amountKobo: psData.data.amount,
          currency: psData.data.currency,
          email: psData.data.customer?.email,
        });
      } catch (err) {
        json(res, 500, { ok: false, error: err instanceof Error ? err.message : 'Verification failed' });
      }
    });
    return;
  }

  // POST /api/social/publish
  if (req.method === 'POST' && url.pathname === '/api/social/publish') {
    if (!checkAuth(req)) {
      json(res, 401, { error: 'Unauthorized: invalid storage token' });
      return;
    }
    const platform = String(req.headers['x-social-platform'] || '');
    const socialToken = String(req.headers['x-social-token'] || '');
    const accountId = String(req.headers['x-social-account-id'] || '');
    const title = decodeURIComponent(String(req.headers['x-social-title'] || 'Cartoon Explainer Video'));
    const caption = decodeURIComponent(String(req.headers['x-social-caption'] || ''));
    const publicVideoUrl = String(req.headers['x-social-video-url'] || '');
    const filename = safeSegment(req.headers['x-filename'], 'video.webm');

    if (!platform || !socialToken) {
      json(res, 400, { error: 'Missing X-Social-Platform or X-Social-Token.' });
      return;
    }

    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      try {
        const buffer = Buffer.concat(chunks);
        if (platform === 'facebook') {
          if (!accountId) return json(res, 400, { error: 'Facebook Page ID is required.' });
          const form = new FormData();
          form.append('title', title);
          form.append('description', caption);
          form.append('access_token', socialToken);
          form.append('source', new Blob([buffer], { type: 'video/webm' }), filename);
          const r = await fetch(`https://graph-video.facebook.com/v19.0/${encodeURIComponent(accountId)}/videos`, {
            method: 'POST',
            body: form,
          });
          const data = await r.json();
          if (!r.ok || !data.id) return json(res, r.status || 400, { error: data.error?.message || 'Facebook publish failed' });
          return json(res, 200, { ok: true, postId: data.id, postUrl: `https://www.facebook.com/${data.id}`, message: 'Published to Facebook!' });
        }

        if (platform === 'instagram') {
          if (!accountId || !publicVideoUrl) {
            return json(res, 400, { error: 'Instagram Business User ID and a public video URL are required for Reels API.' });
          }
          const createRes = await fetch(
            `https://graph.facebook.com/v19.0/${encodeURIComponent(accountId)}/media?media_type=REELS&video_url=${encodeURIComponent(publicVideoUrl)}&caption=${encodeURIComponent(caption)}&access_token=${encodeURIComponent(socialToken)}`,
            { method: 'POST' },
          );
          const created = await createRes.json();
          if (!createRes.ok || !created.id) {
            return json(res, createRes.status || 400, { error: created.error?.message || 'Instagram container creation failed' });
          }
          const pubRes = await fetch(
            `https://graph.facebook.com/v19.0/${encodeURIComponent(accountId)}/media_publish?creation_id=${encodeURIComponent(created.id)}&access_token=${encodeURIComponent(socialToken)}`,
            { method: 'POST' },
          );
          const published = await pubRes.json();
          if (!pubRes.ok || !published.id) {
            return json(res, pubRes.status || 400, { error: published.error?.message || 'Instagram publish failed' });
          }
          return json(res, 200, { ok: true, postId: published.id, message: 'Published to Instagram Reels!' });
        }

        if (platform === 'tiktok') {
          const initRes = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${socialToken}`,
              'Content-Type': 'application/json; charset=UTF-8',
            },
            body: JSON.stringify({
              post_info: { title: `${title} ${caption}`.slice(0, 150), privacy_level: 'PUBLIC_TO_EVERYONE' },
              source_info: { source: 'FILE_UPLOAD', video_size: buffer.length, chunk_size: buffer.length, total_chunk_count: 1 },
            }),
          });
          const initData = await initRes.json();
          const uploadUrl = initData?.data?.upload_url;
          if (!initRes.ok || !uploadUrl) {
            return json(res, initRes.status || 400, { error: initData?.error?.message || 'TikTok upload init failed' });
          }
          const putRes = await fetch(uploadUrl, {
            method: 'PUT',
            headers: {
              'Content-Type': 'video/mp4',
              'Content-Range': `bytes 0-${buffer.length - 1}/${buffer.length}`,
            },
            body: buffer,
          });
          if (!putRes.ok) return json(res, putRes.status, { error: 'TikTok video chunk upload failed' });
          return json(res, 200, { ok: true, postId: initData?.data?.publish_id, message: 'Published to TikTok!' });
        }

        if (platform === 'youtube_shorts') {
          const boundary = `aap_${Date.now()}`;
          const metadata = {
            snippet: { title: title.includes('#Shorts') ? title : `${title} #Shorts`.slice(0, 100), description: `${caption}\n\n#Shorts`, categoryId: '22' },
            status: { privacyStatus: 'public', selfDeclaredMadeForKids: false },
          };
          const head = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: video/webm\r\n\r\n`;
          const tail = `\r\n--${boundary}--`;
          const body = Buffer.concat([Buffer.from(head), buffer, Buffer.from(tail)]);
          const ytRes = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status', {
            method: 'POST',
            headers: { Authorization: `Bearer ${socialToken}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
            body,
          });
          const ytData = await ytRes.json();
          if (!ytRes.ok || !ytData.id) {
            return json(res, ytRes.status || 400, { error: ytData.error?.message || 'YouTube Shorts upload failed' });
          }
          return json(res, 200, { ok: true, postId: ytData.id, postUrl: `https://youtube.com/shorts/${ytData.id}`, message: 'Published to YouTube Shorts!' });
        }

        json(res, 400, { error: `Unsupported platform: ${platform}` });
      } catch (err) {
        json(res, 500, { error: err instanceof Error ? err.message : 'Social publish failed' });
      }
    });
    return;
  }

  // POST /api/upload (raw binary body with X-User-Id, X-Folder, X-Filename headers)
  if (req.method === 'POST' && url.pathname === '/api/upload') {
    if (!checkAuth(req)) {
      json(res, 401, { error: 'Unauthorized: invalid storage token' });
      return;
    }
    const userId = safeSegment(req.headers['x-user-id'], 'anonymous');
    const folder = safeSegment(req.headers['x-folder'], 'misc');
    const rawName = String(req.headers['x-filename'] || `file-${Date.now()}.bin`);
    const ext = path.extname(rawName).toLowerCase();
    const base = safeSegment(path.basename(rawName, ext), 'asset').slice(0, 60);
    const filename = `${base}-${crypto.randomBytes(4).toString('hex')}${ext}`;

    const isExported = folder === 'exported';
    const isLibrary = folder === 'library';
    const dir = isExported
      ? path.join(STORAGE_ROOT, 'exported', userId)
      : isLibrary
        ? path.join(STORAGE_ROOT, 'library')
        : path.join(STORAGE_ROOT, userId, folder);
    fs.mkdirSync(dir, { recursive: true });
    const dest = path.join(dir, filename);

    const chunks = [];
    let total = 0;
    const MAX_BYTES = 250 * 1024 * 1024; // 250 MB cap

    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BYTES) {
        req.destroy(new Error('File exceeds 250 MB limit'));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const buffer = Buffer.concat(chunks);
        fs.writeFileSync(dest, buffer);
        const relPath = isExported
          ? `exported/${userId}/${filename}`
          : isLibrary
            ? `library/${filename}`
            : `${userId}/${folder}/${filename}`;
        const proto = req.headers['x-forwarded-proto'] || 'http';
        const host = req.headers.host || `localhost:${PORT}`;
        json(res, 201, {
          ok: true,
          path: relPath,
          size: buffer.length,
          url: isExported || isLibrary ? `${proto}://${host}/${relPath}` : `${proto}://${host}/files/${relPath}`,
        });
      } catch (err) {
        json(res, 500, { error: err instanceof Error ? err.message : 'Write failed' });
      }
    });

    req.on('error', (err) => {
      json(res, 400, { error: err.message });
    });
    return;
  }

  // GET /api/files?userId=...
  if (req.method === 'GET' && url.pathname === '/api/files') {
    if (!checkAuth(req)) {
      json(res, 401, { error: 'Unauthorized' });
      return;
    }
    const userId = safeSegment(url.searchParams.get('userId'), 'anonymous');
    const proto = req.headers['x-forwarded-proto'] || 'http';
    const host = req.headers.host || `localhost:${PORT}`;
    const files = [];

    const userDir = path.join(STORAGE_ROOT, userId);
    if (fs.existsSync(userDir)) {
      for (const folder of fs.readdirSync(userDir)) {
        const fDir = path.join(userDir, folder);
        if (!fs.statSync(fDir).isDirectory()) continue;
        for (const name of fs.readdirSync(fDir)) {
          const full = path.join(fDir, name);
          const stat = fs.statSync(full);
          if (stat.isFile()) {
            files.push({
              path: `${userId}/${folder}/${name}`,
              folder,
              name,
              size: stat.size,
              updatedAt: stat.mtime.toISOString(),
              url: `${proto}://${host}/files/${userId}/${folder}/${name}`,
            });
          }
        }
      }
    }

    const exportedDir = path.join(STORAGE_ROOT, 'exported', userId);
    if (fs.existsSync(exportedDir)) {
      for (const name of fs.readdirSync(exportedDir)) {
        const full = path.join(exportedDir, name);
        const stat = fs.statSync(full);
        if (stat.isFile()) {
          files.push({
            path: `exported/${userId}/${name}`,
            folder: 'exported',
            name,
            size: stat.size,
            updatedAt: stat.mtime.toISOString(),
            url: `${proto}://${host}/exported/${userId}/${name}`,
          });
        }
      }
    }

    json(res, 200, { files });
    return;
  }

  // GET /api/library
  if (req.method === 'GET' && url.pathname === '/api/library') {
    if (!checkAuth(req)) {
      json(res, 401, { error: 'Unauthorized' });
      return;
    }
    const proto = req.headers['x-forwarded-proto'] || 'http';
    const host = req.headers.host || `localhost:${PORT}`;
    const libDir = path.join(STORAGE_ROOT, 'library');
    const files = [];
    if (fs.existsSync(libDir)) {
      for (const name of fs.readdirSync(libDir)) {
        const full = path.join(libDir, name);
        const stat = fs.statSync(full);
        if (stat.isFile()) {
          files.push({
            path: `library/${name}`,
            folder: 'library',
            name,
            size: stat.size,
            updatedAt: stat.mtime.toISOString(),
            url: `${proto}://${host}/library/${name}`,
          });
        }
      }
    }
    json(res, 200, { files });
    return;
  }

  // GET /files/<userId>/<folder>/<filename> or GET /exported/<userId>/<filename> or GET /library/<filename>
  if (
    req.method === 'GET' &&
    (url.pathname.startsWith('/files/') || url.pathname.startsWith('/exported/') || url.pathname.startsWith('/library/'))
  ) {
    const isExported = url.pathname.startsWith('/exported/');
    const isLibrary = url.pathname.startsWith('/library/');
    const parts = url.pathname.replace(/^\/(files|exported|library)\//, '').split('/').filter(Boolean);
    if ((isLibrary && parts.length !== 1) || (isExported && parts.length !== 2) || (!isExported && !isLibrary && parts.length !== 3)) {
      json(res, 404, { error: 'Not found' });
      return;
    }
    const safeParts = parts.map((p) => safeSegment(p));
    const filePath = isLibrary
      ? path.join(STORAGE_ROOT, 'library', safeParts[0])
      : isExported
        ? path.join(STORAGE_ROOT, 'exported', safeParts[0], safeParts[1])
        : path.join(STORAGE_ROOT, safeParts[0], safeParts[1], safeParts[2]);
    if (!fs.existsSync(filePath)) {
      json(res, 404, { error: 'File not found' });
      return;
    }
    const stat = fs.statSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const range = req.headers.range;
    const forceDownload = url.searchParams.get('download') === '1';
    const dispHeader = forceDownload ? { 'Content-Disposition': `attachment; filename="${path.basename(filePath)}"` } : {};

    if (range) {
      const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
      const start = parseInt(startStr, 10) || 0;
      const end = endStr ? Math.min(stat.size - 1, parseInt(endStr, 10)) : stat.size - 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': mime,
        ...dispHeader,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': mime,
        'Accept-Ranges': 'bytes',
        ...dispHeader,
      });
      fs.createReadStream(filePath).pipe(res);
    }
    return;
  }

  // DELETE /api/files/<userId>/<folder>/<filename>
  if (req.method === 'DELETE' && url.pathname.startsWith('/api/files/')) {
    if (!checkAuth(req)) {
      json(res, 401, { error: 'Unauthorized' });
      return;
    }
    const parts = url.pathname.replace(/^\/api\/files\//, '').split('/').filter(Boolean);
    if (parts.length !== 3) {
      json(res, 400, { error: 'Invalid path' });
      return;
    }
    const [u, f, n] = parts.map((p) => safeSegment(p));
    const filePath = path.join(STORAGE_ROOT, u, f, n);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    json(res, 200, { ok: true });
    return;
  }

  json(res, 404, { error: 'Route not found' });
});

server.listen(PORT, () => {
  console.log(`aaPanel Storage Server listening on port ${PORT}, root=${STORAGE_ROOT}`);
});
