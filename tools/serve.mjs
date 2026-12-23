// Minimal static server for local use: node tools/serve.mjs [port]
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
export function serve(port = 0) {
  const server = http.createServer(async (req, res) => {
    try {
      const file = path.join(root, path.normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/\/$/, "/index.html"));
      if (!file.startsWith(root + path.sep)) throw Error("outside");
      const body = await fs.readFile(file);
      res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "x-content-type-options": "nosniff", "cache-control": "no-cache" }).end(body);
    } catch { res.writeHead(404, { "content-type": "text/plain" }).end("Not found"); }
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok(server)));
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) serve(Number(process.argv[2]) || 8080).then((s) => console.log("VeriStamp AI: http://localhost:" + s.address().port));
