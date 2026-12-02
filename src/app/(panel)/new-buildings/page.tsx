// בניינים חדשים — bloc LAUNCH-2 (שלב 11, החלטות 774, 776): אין פיילוט סגור; כל בניין מ-30 הימים האחרונים, ההתקדמות שלו בחודש
// הראשון, הפעילות, המסלול והמשוב, והניסיון שנגמר בקרוב.
import { requirePageSession } from "@/lib/pageAuth";
import NewBuildingsBoard from "@/components/ui/NewBuildingsBoard";
import { can } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function NewBuildingsPage() {
  const session = await requirePageSession("buildings.read");
  return <NewBuildingsBoard canExtend={can(session.role, "trial.extend")} />;
}
