/* Minimal static server with gzip. Usage: node benchmark/server.mjs site 8080 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
export function serve(root, port = 0) {
  const base = path.resolve(root), cache = new Map();
  const server = http.createServer((req, res) => {
    const file = path.join(base, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
    if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
    const stamp = fs.statSync(file).mtimeMs;
    if (cache.get(file)?.stamp !== stamp) cache.set(file, { stamp, body: gzipSync(fs.readFileSync(file)) });
    res.writeHead(200, { "Content-Type": (types[path.extname(file)] ?? "application/octet-stream") + "; charset=utf-8", "Content-Encoding": "gzip", "Cache-Control": "no-store" }).end(cache.get(file).body);
  });
  return new Promise(done => server.listen(port, "127.0.0.1", () => done({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() })));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log("Serving", (await serve(process.argv[2] ?? "site", Number(process.argv[3] ?? 8080))).url);
