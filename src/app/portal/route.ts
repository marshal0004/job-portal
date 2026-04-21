import { readFile } from "fs/promises";
import { join } from "path";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const distDir = join(process.cwd(), "job-portal", "frontend", "dist");
    const indexHtml = await readFile(join(distDir, "index.html"));

    // Rewrite asset paths to use /portal/ prefix
    const html = indexHtml
      .toString()
      .replace(/href="\/assets\//g, 'href="/portal/assets/')
      .replace(/src="\/assets\//g, 'src="/portal/assets/')
      .replace(/href="\/favicon/g, 'href="/portal/favicon');

    return new Response(html, {
      headers: {
        "Content-Type": "text/html",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    return new Response(
      `<html><body style="display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;">
        <div style="text-align:center">
          <h1>Job Portal</h1>
          <p>Loading... Please run <code>npm run build</code> in the frontend directory first.</p>
        </div>
      </body></html>`,
      {
        headers: { "Content-Type": "text/html" },
      }
    );
  }
}
