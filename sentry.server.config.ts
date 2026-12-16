import * as Sentry from "@sentry/nextjs";
import { scrubBreadcrumb, scrubEvent } from "./src/lib/sentryScrub";

// bloc PANEL-OPS-1: בלי sendDefaultPii (IP, עוגיות, כותרות), וכל אירוע עובר ניקוי (lib/sentryScrub).
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  // bloc INFRA-1 (panel 70, החלטה 1718): מדידת ביצועים ל-5% מהבקשות; כל בקשה שנמדדת בונה ושולחת מעטפה מהפונקציה. השגיאות תמיד.
  tracesSampleRate: 0.05,
  sendDefaultPii: false,
  beforeSend: scrubEvent,
  beforeSendTransaction: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
});
