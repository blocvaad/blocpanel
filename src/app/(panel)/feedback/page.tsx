// משוב על bloc — bloc LAUNCH-2 (שלב 11, החלטה 775): מה שמשתמשים כותבים מההגדרות באפליקציה, בלי שמות; סטטוס והערה לצוות.
import { requirePageSession } from "@/lib/pageAuth";
import FeedbackInbox from "@/components/ui/FeedbackInbox";

export const dynamic = "force-dynamic";

export default async function FeedbackPage() {
  await requirePageSession("feedback.read");
  return <FeedbackInbox />;
}
