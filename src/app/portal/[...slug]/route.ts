import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { join } from "path";

const DIST_DIR = join(process.cwd(), "job-portal", "frontend", "dist");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".mjs": "application/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

async function serveStaticFile(filePath: string) {
  try {
    const data = await readFile(filePath);
    const ext = filePath.substring(filePath.lastIndexOf("."));
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    return new NextResponse(data, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return null;
  }
}

/**
 * Rewrite asset paths in index.html to use the /portal/ prefix.
 * The Vite build outputs paths like /assets/xxx.js but they need
 * to be /portal/assets/xxx.js when served through Next.js.
 */
function rewriteIndexHtml(html: string): string {
  return html
    .replace(/href="\/assets\//g, 'href="/portal/assets/')
    .replace(/src="\/assets\//g, 'src="/portal/assets/')
    .replace(/href="\/favicon/g, 'href="/portal/favicon')
    .replace(/src="\/favicon/g, 'src="/portal/favicon');
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await params;
  const path = slug.join("/");

  // Try to serve the exact static file first
  const exactPath = join(DIST_DIR, path);
  const exactFile = await serveStaticFile(exactPath);
  if (exactFile) return exactFile;

  // Try with assets prefix (in case the path is just the filename without /assets/)
  const assetsPath = join(DIST_DIR, "assets", path);
  const assetsFile = await serveStaticFile(assetsPath);
  if (assetsFile) return assetsFile;

  // For SPA client-side routing: serve index.html for all non-file routes
  // with rewritten asset paths
  try {
    const indexHtml = await readFile(join(DIST_DIR, "index.html"));
    const rewritten = rewriteIndexHtml(indexHtml.toString());
    return new NextResponse(rewritten, {
      headers: {
        "Content-Type": "text/html",
        "Cache-Control": "no-cache",
      },
    });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
