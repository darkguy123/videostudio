import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT || 8787);
const STORAGE_ROOT = path.resolve(process.env.STORAGE_ROOT || './aapanel-storage-data');
const UPLOAD_TOKEN = process.env.AAPANEL_STORAGE_TOKEN || '';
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
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Storage-Token, X-User-Id, X-Folder, X-Filename');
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
    const dir = isExported
      ? path.join(STORAGE_ROOT, 'exported', userId)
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
        const relPath = isExported ? `exported/${userId}/${filename}` : `${userId}/${folder}/${filename}`;
        const proto = req.headers['x-forwarded-proto'] || 'http';
        const host = req.headers.host || `localhost:${PORT}`;
        json(res, 201, {
          ok: true,
          path: relPath,
          size: buffer.length,
          url: isExported ? `${proto}://${host}/${relPath}` : `${proto}://${host}/files/${relPath}`,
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

  // GET /files/<userId>/<folder>/<filename> or GET /exported/<userId>/<filename>
  if (req.method === 'GET' && (url.pathname.startsWith('/files/') || url.pathname.startsWith('/exported/'))) {
    const isExported = url.pathname.startsWith('/exported/');
    const parts = url.pathname.replace(/^\/(files|exported)\//, '').split('/').filter(Boolean);
    if ((isExported && parts.length !== 2) || (!isExported && parts.length !== 3)) {
      json(res, 404, { error: 'Not found' });
      return;
    }
    const safeParts = parts.map((p) => safeSegment(p));
    const filePath = isExported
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
