import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

// bloc PANEL-OPS-1 (החלטה 925; ביקורת הפאנל, "לבדוק בפרודקשן"): כותרות אבטחה לכל תשובה של הפאנל. בלי CSP מלא (סגנונות inline בכל המסכים) —
// רק מה שלא שובר: אין הטמעה במסגרת של אתר אחר, אין ניחוש סוג קובץ, בלי Referer החוצה, HSTS, ובלי סריקה של מנועי חיפוש (גם public/robots.txt).
// כאן ולא בקובץ נפרד: Next 16 מקמפל את הקובץ הזה וטוען אותו כ-ESM של Node, ו-import מקומי ("./src/...") לא נמצא — ה-build בטלפון נעצר על זה.
const SECURITY_HEADERS: Array<{ key: string; value: string }> = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["bcryptjs"],
  images: { remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }] },
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: true,
  widenClientFileUpload: true,
  disableLogger: true,
  telemetry: false,
});
