/**
 * 本地预览服务器，只用来查看 dist/ 里的静态文件。
 *
 * 运行：node serve.mjs
 * 然后打开：http://localhost:4173/
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(ROOT, "dist");
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "127.0.0.1";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};

function contentType(filePath) {
  return (
    MIME_TYPES[path.extname(filePath).toLowerCase()] ||
    "application/octet-stream"
  );
}

function sendFile(response, filePath, statusCode = 200) {
  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("404 - File not found");
      return;
    }
    response.writeHead(statusCode, {
      "Content-Type": contentType(filePath),
      "Cache-Control": "no-cache, no-store, must-revalidate"
    });
    response.end(content);
  });
}

if (!fs.existsSync(DIST_DIR)) {
  console.error("还没有构建结果。请先运行：node build.mjs");
  process.exit(1);
}

const server = http.createServer((request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Method Not Allowed");
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(
      new URL(request.url, `http://${HOST}:${PORT}`).pathname
    );
  } catch {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Bad Request");
    return;
  }

  const safeRelative = path
    .normalize(pathname.replace(/\\/g, "/"))
    .replace(/^(\.\.(\/|\\|$))+/, "")
    .replace(/^[/\\]+/, "");

  let target = path.join(DIST_DIR, safeRelative);

  if (!target.startsWith(DIST_DIR)) {
    response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Forbidden");
    return;
  }

  let stat;
  try {
    stat = fs.statSync(target);
  } catch {
    stat = null;
  }

  if (stat && stat.isDirectory()) {
    if (!pathname.endsWith("/")) {
      response.writeHead(301, {
        Location: `${pathname}/${
          new URL(request.url, `http://${HOST}:${PORT}`).search
        }`
      });
      response.end();
      return;
    }
    const indexPath = path.join(target, "index.html");
    if (fs.existsSync(indexPath)) {
      sendFile(response, indexPath);
      return;
    }
  }

  if (stat && stat.isFile()) {
    if (request.method === "HEAD") {
      response.writeHead(200, { "Content-Type": contentType(target) });
      response.end();
      return;
    }
    sendFile(response, target);
    return;
  }

  const notFoundPage = path.join(DIST_DIR, "404.html");
  if (fs.existsSync(notFoundPage)) {
    if (request.method === "HEAD") {
      response.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      response.end();
      return;
    }
    sendFile(response, notFoundPage, 404);
    return;
  }

  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("404 - Not found");
});

server.listen(PORT, HOST, () => {
  console.log(`本地预览已启动：http://localhost:${PORT}/`);
  console.log("按 Ctrl + C 结束。");
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`端口 ${PORT} 已被占用，请换一个：PORT=4174 node serve.mjs`);
  } else {
    console.error(`本地服务器启动失败：${error.message}`);
  }
  process.exitCode = 1;
});
