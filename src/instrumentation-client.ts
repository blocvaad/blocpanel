// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { scrubBreadcrumb, scrubEvent } from "./lib/sentryScrub";

Sentry.init({
  dsn: "https://49ac0f1597a8c7e7085f0ade632d096d@o4511483593555968.ingest.de.sentry.io/4511545541722192",

  // bloc PANEL-OPS-1 (ביקורת הפאנל): בלי מידע אישי. עד עכשיו sendDefaultPii: true (IP, עוגיות, כותרות) וכל הטרנזקציות;
  // עכשיו 20% מהטרנזקציות, בלי PII, וכל אירוע עובר ניקוי (lib/sentryScrub: מייל, טלפון, קישור הזמנה, ?q= של החיפוש).
  // bloc INFRA-1 (panel 70, החלטה 1718): 5%, כמו ב-bloc. ההחלטה של הדפדפן עוברת עם הבקשה לשרת של הפאנל (sentry-trace),
  // והשרת ממשיך אותה: 20% כאן היו 20% מהבקשות שנמדדות גם בשרת. השגיאות נשלחות תמיד.
  tracesSampleRate: 0.05,
  enableLogs: false,
  sendDefaultPii: false,
  beforeSend: scrubEvent,
  beforeSendTransaction: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
