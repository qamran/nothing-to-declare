/** What a page may load and run. Nothing comes from other sites. */
export function policy(nonce?: string): string {
  const scripts = ["'self'", nonce ? `'nonce-${nonce}'` : "'unsafe-inline'"];
  if (process.env.NODE_ENV === "development") scripts.push("'unsafe-eval'");
  return [
    "default-src 'self'",
    `script-src ${scripts.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
