import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { pipeline } from "node:stream";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4174);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".ply": "application/octet-stream",
  ".sog": "application/octet-stream",
  ".spz": "application/octet-stream",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".pdf": "application/pdf"
};

const ALIASES = {
  "T5_v1_ultime_pure.ply": "C:\\Users\\alois\\Desktop\\T5_dataset\\outputs\\T5_v1_ultime\\T5_v1_ultime_pure.ply"
};

// Only text formats benefit from Brotli/gzip; binary models (ply/sog/spz/webp/woff2) are already compressed.
const COMPRESS_EXTS = new Set([".html", ".js", ".mjs", ".css", ".json", ".svg"]);
const COMPRESS_CACHE_MAX_BYTES = 10 * 1024 * 1024;
const compressCache = new Map();

function getCompressedBuffer(filePath, stat, encoding) {
  const cacheKey = `${filePath}|${encoding}`;
  const sig = `${stat.size}-${Math.floor(stat.mtimeMs)}`;
  const cached = compressCache.get(cacheKey);
  if (cached && cached.sig === sig) return cached.buf;
  const raw = fs.readFileSync(filePath);
  const buf = encoding === "br"
    ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } })
    : zlib.gzipSync(raw, { level: 6 });
  compressCache.set(cacheKey, { sig, buf });
  return buf;
}

function pickEncoding(ext, acceptEncoding) {
  if (!COMPRESS_EXTS.has(ext) || !acceptEncoding) return null;
  if (/\bbr\b/.test(acceptEncoding)) return "br";
  if (/\bgzip\b/.test(acceptEncoding)) return "gzip";
  return null;
}

function cacheControl(rel, ext) {
  if (rel.startsWith("vendor/")) return "public, max-age=31536000, immutable";
  if (rel.startsWith("lod/") && (ext === ".sog" || ext === ".webp")) return "public, max-age=31536000, immutable";
  if (ext === ".ply" || ext === ".sog" || ext === ".spz" || ext === ".webp") return "public, max-age=3600";
  return "no-cache";
}

function streamFile(filePath, opts, res) {
  const src = fs.createReadStream(filePath, opts);
  pipeline(src, res, (err) => {
    if (err && err.code !== "ERR_STREAM_PREMATURE_CLOSE" && err.code !== "ECONNRESET") {
      if (!res.headersSent) {
        res.writeHead(500);
        res.end("Internal server error");
      } else {
        res.destroy();
      }
    }
  });
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end("Method not allowed");
    return;
  }

  let urlPath;
  try {
    urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  } catch {
    res.writeHead(400); res.end("Bad request"); return;
  }
  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const filePath = ALIASES[rel] || path.resolve(__dirname, rel);

  if (!ALIASES[rel] && !(filePath === __dirname || filePath.startsWith(__dirname + path.sep))) {
    res.writeHead(404); res.end("Not found"); return;
  }
  let stat;
  try {
    stat = fs.statSync(filePath);
    if (!stat.isFile()) throw new Error("not a file");
  } catch {
    res.writeHead(404); res.end("Not found"); return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const cc = cacheControl(rel, ext);

  // Single-range support (206) — enables resume / partial loads.
  let start = 0, end = stat.size - 1, status = 200;
  const range = req.headers.range;
  if (range && range.startsWith("bytes=") && !range.includes(",")) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      if (m[1] === "" && m[2] === "") {
        res.writeHead(416, { "Content-Range": `bytes */${stat.size}` }); res.end(); return;
      }
      if (m[1] === "") { // suffix range: last N bytes
        const len = Math.min(stat.size, Number(m[2]));
        if (len <= 0) {
          res.writeHead(416, { "Content-Range": `bytes */${stat.size}` }); res.end(); return;
        }
        start = stat.size - len; end = stat.size - 1;
      } else {
        start = Number(m[1]); end = m[2] === "" ? stat.size - 1 : Math.min(Number(m[2]), stat.size - 1);
      }
      if (start > end || start >= stat.size) {
        res.writeHead(416, { "Content-Range": `bytes */${stat.size}` }); res.end(); return;
      }
      status = 206;
    }
  }

  const encoding = status === 200 ? pickEncoding(ext, req.headers["accept-encoding"] || "") : null;
  const etag = `"${stat.size}-${Math.floor(stat.mtimeMs)}${encoding ? `-${encoding}` : ""}"`;

  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, {
      "ETag": etag,
      "Cache-Control": cc,
      "Vary": "Accept-Encoding"
    });
    res.end();
    return;
  }

  const headers = {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": cc,
    "Accept-Ranges": "bytes",
    "Access-Control-Allow-Origin": "*",
    "ETag": etag,
    "Vary": "Accept-Encoding"
  };
  if (status === 206) headers["Content-Range"] = `bytes ${start}-${end}/${stat.size}`;

  if (encoding) {
    headers["Content-Encoding"] = encoding;
    if (stat.size <= COMPRESS_CACHE_MAX_BYTES) {
      const compBuf = getCompressedBuffer(filePath, stat, encoding);
      headers["Content-Length"] = compBuf.length;
      res.writeHead(200, headers);
      res.end(req.method === "HEAD" ? undefined : compBuf);
      return;
    }
    res.writeHead(200, headers);
    if (req.method === "HEAD") { res.end(); return; }
    const compressor = encoding === "br"
      ? zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } })
      : zlib.createGzip({ level: 6 });
    pipeline(fs.createReadStream(filePath, { highWaterMark: 1024 * 1024 }), compressor, res, () => {});
    return;
  }

  headers["Content-Length"] = end - start + 1;
  res.writeHead(status, headers);
  if (req.method === "HEAD") { res.end(); return; }
  streamFile(filePath, { start, end, highWaterMark: 1024 * 1024 }, res);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Viewer 3DGS T5 pret sur http://127.0.0.1:${PORT}`);
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === "IPv4" && !net.internal) {
        console.log(`Acces mobile Wi-Fi : http://${net.address}:${PORT}`);
      }
    }
  }
});
