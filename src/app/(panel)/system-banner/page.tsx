// באנר מערכת (bloc PANEL-OPS-1, החלטה 924): תקלה, תחזוקה או הודעה לכל המשתמשים של bloc או לקהל אחד, בראש המסך.
// צפייה — כולם; פרסום וסיום — מנהל ומעלה. הנתונים מ-/api/system-banner (דרך bloc).
import { requirePageSession } from "@/lib/pageAuth";
import SystemBannerManager from "@/components/ui/SystemBannerManager";

export const dynamic = "force-dynamic";

export default async function SystemBannerPage() {
  await requirePageSession("banner.read");
  return <SystemBannerManager />;
}
