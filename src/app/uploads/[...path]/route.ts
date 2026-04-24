import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const pathStr = path.join("/");
  const url = `${BACKEND_URL}/uploads/${pathStr}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      return NextResponse.json(
        { detail: "File not found" },
        { status: response.status }
      );
    }

    const body = await response.arrayBuffer();
    const headers = new Headers();
    const contentType = response.headers.get("Content-Type");
    if (contentType) headers.set("Content-Type", contentType);
    const cacheControl = response.headers.get("Cache-Control");
    if (cacheControl) headers.set("Cache-Control", cacheControl);

    return new NextResponse(body, {
      status: 200,
      headers,
    });
  } catch {
    return NextResponse.json(
      { detail: "File not found" },
      { status: 404 }
    );
  }
}
