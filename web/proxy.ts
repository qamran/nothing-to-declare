import { NextResponse, type NextRequest } from "next/server";
import { policy } from "./lib/policy";

/**
 * The page that handles a visitor's key gets the strictest security policy: only scripts
 * with this request's random number may run. That number needs a fresh page each time, so
 * the other pages, which are ready-made and handle no input, have a simpler policy.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    // On Vercel, vercel.json sends these addresses to the engine. Elsewhere, API_URL does.
    const api = process.env.API_URL;
    return api ? NextResponse.rewrite(new URL(pathname + search, api)) : NextResponse.next();
  }
  const nonce = crypto.randomUUID().replaceAll("-", "");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy(nonce));
  const answer = NextResponse.next({ request: { headers } });
  answer.headers.set("Content-Security-Policy", policy(nonce));
  return answer;
}

export const config = { matcher: ["/api/:path*", "/smuggle"] };
