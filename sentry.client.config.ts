import * as Sentry from "@sentry/nextjs";
import { scrubBreadcrumb, scrubEvent } from "./src/lib/sentryScrub";

// bloc PANEL-OPS-1: בלי מידע אישי — בלי הקלטת מסך (replay: מסכים עם טלפונים ומיילים של דיירים), בלי sendDefaultPii,
// וכל אירוע עובר ניקוי (lib/sentryScrub).
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  // bloc INFRA-1 (panel 70, החלטה 1718): 5%, כמו ב-instrumentation-client ובשרת
  tracesSampleRate: 0.05,
  sendDefaultPii: false,
  beforeSend: scrubEvent,
  beforeSendTransaction: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
});
