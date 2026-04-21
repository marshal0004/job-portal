import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, params, "GET");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, params, "POST");
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, params, "PUT");
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, params, "PATCH");
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, params, "DELETE");
}

async function proxyRequest(
  request: NextRequest,
  params: Promise<{ path: string[] }>,
  method: string
) {
  const { path } = await params;
  const pathStr = path.join("/");
  const url = `${BACKEND_URL}/api/v1/${pathStr}`;

  // Forward query params
  const searchParams = request.nextUrl.searchParams.toString();
  const fullUrl = searchParams ? `${url}?${searchParams}` : url;

  try {
    const headers: Record<string, string> = {
      "Content-Type": request.headers.get("Content-Type") || "application/json",
    };

    // Forward auth header
    const authHeader = request.headers.get("Authorization");
    if (authHeader) {
      headers["Authorization"] = authHeader;
    }

    // Forward cookies for refresh token
    const cookieHeader = request.headers.get("Cookie");
    if (cookieHeader) {
      headers["Cookie"] = cookieHeader;
    }

    const fetchOptions: RequestInit = {
      method,
      headers,
    };

    // Forward body for non-GET requests
    if (method !== "GET" && method !== "HEAD") {
      const contentType = request.headers.get("Content-Type") || "";
      if (contentType.includes("multipart/form-data")) {
        // Pass form data directly
        fetchOptions.body = await request.arrayBuffer();
      } else {
        fetchOptions.body = await request.text();
      }
    }

    const response = await fetch(fullUrl, fetchOptions);

    // Forward response headers
    const responseHeaders = new Headers();
    response.headers.forEach((value, key) => {
      responseHeaders.set(key, value);
    });

    const body = await response.arrayBuffer();

    return new NextResponse(body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (error: any) {
    console.error("API proxy error:", error);
    return NextResponse.json(
      { detail: "Backend service unavailable. Please start the FastAPI server." },
      { status: 502 }
    );
  }
}
