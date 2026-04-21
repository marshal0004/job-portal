import { NextRequest, NextResponse } from "next/server";
import { spawn, ChildProcess } from "child_process";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000";
let backendProcess: ChildProcess | null = null;
let backendStarting = false;
let backendReady = false;
let lastCheck = 0;
const CHECK_INTERVAL = 5000; // Check every 5 seconds

async function ensureBackendRunning(): Promise<boolean> {
  const now = Date.now();

  // If we checked recently and it was ready, just return
  if (backendReady && now - lastCheck < CHECK_INTERVAL) {
    return true;
  }

  // Try to connect to the backend
  try {
    const response = await fetch(`${BACKEND_URL}/docs`, {
      method: "HEAD",
      signal: AbortSignal.timeout(2000),
    });
    if (response.ok) {
      backendReady = true;
      lastCheck = now;
      return true;
    }
  } catch {
    // Backend not reachable
  }

  backendReady = false;

  // Start the backend if not already starting
  if (!backendStarting && !backendProcess) {
    backendStarting = true;
    console.log("[API Proxy] Starting FastAPI backend...");

    const env = {
      ...process.env,
      PYTHONPATH: "/home/z/my-project/job-portal/backend",
      // Override DATABASE_URL to use the backend's local SQLite DB
      DATABASE_URL: "sqlite+aiosqlite:///./dev.db",
    };

    backendProcess = spawn(
      "/home/z/my-project/job-portal/backend/.venv/bin/python",
      ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
      {
        cwd: "/home/z/my-project/job-portal/backend",
        env,
        detached: true,
        stdio: ["ignore", "pipe", "pipe"],
      }
    );

    backendProcess.unref();

    // Log backend stdout/stderr for debugging
    if (backendProcess.stdout) {
      backendProcess.stdout.on("data", (data: Buffer) => {
        console.log("[Backend]", data.toString().trim());
      });
    }
    if (backendProcess.stderr) {
      backendProcess.stderr.on("data", (data: Buffer) => {
        console.error("[Backend]", data.toString().trim());
      });
    }

    backendProcess.on("error", (err) => {
      console.error("[API Proxy] Failed to start backend:", err);
      backendProcess = null;
      backendStarting = false;
    });
    backendProcess.on("exit", () => {
      console.log("[API Proxy] Backend process exited");
      backendProcess = null;
      backendStarting = false;
      backendReady = false;
    });

    // Wait for backend to be ready (up to 15 seconds)
    for (let i = 0; i < 30; i++) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      try {
        const response = await fetch(`${BACKEND_URL}/docs`, {
          method: "HEAD",
          signal: AbortSignal.timeout(1000),
        });
        if (response.ok) {
          console.log("[API Proxy] Backend is ready!");
          backendReady = true;
          backendStarting = false;
          lastCheck = now;
          return true;
        }
      } catch {
        // Not ready yet
      }
    }

    console.error("[API Proxy] Backend failed to start within 15 seconds");
    backendStarting = false;
    return false;
  }

  // If backend is starting, wait a bit
  if (backendStarting) {
    for (let i = 0; i < 10; i++) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      try {
        const response = await fetch(`${BACKEND_URL}/docs`, {
          method: "HEAD",
          signal: AbortSignal.timeout(1000),
        });
        if (response.ok) {
          backendReady = true;
          backendStarting = false;
          lastCheck = Date.now();
          return true;
        }
      } catch {
        // Not ready yet
      }
    }
  }

  return false;
}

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
  // Ensure backend is running
  const isRunning = await ensureBackendRunning();
  if (!isRunning) {
    return NextResponse.json(
      { detail: "Backend service is starting up. Please try again in a moment." },
      { status: 503 }
    );
  }

  const { path } = await params;
  const pathStr = path.join("/");
  const url = `${BACKEND_URL}/api/v1/${pathStr}`;

  // Forward query params
  const searchParams = request.nextUrl.searchParams.toString();
  const fullUrl = searchParams ? `${url}?${searchParams}` : url;

  try {
    const headers: Record<string, string> = {
      "Content-Type":
        request.headers.get("Content-Type") || "application/json",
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
  } catch (error: unknown) {
    console.error("API proxy error:", error);
    // Mark backend as not ready so we'll check again next time
    backendReady = false;
    return NextResponse.json(
      { detail: "Backend service unavailable." },
      { status: 502 }
    );
  }
}
