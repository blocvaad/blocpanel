import { requirePageSession } from "@/lib/pageAuth";
import PeopleList from "@/components/ui/PeopleList";
export const dynamic = "force-dynamic";

// דיירים וועד (bloc UI-R5c-1): בקשות הצטרפות שממתינות בכל הבניינים, כל הדיירים והוועד, וחשבונות חסומים.
// הרשימה נטענת בדפים מהשרת (/api/people); הפעולות — דרך bloc (/api/members).
// panel 66: הכותרת בסרגל העליון; מה שבמסך — בדופק של הרשימה.
export default async function TenantsPage() {
  await requirePageSession("tenants.read");
  return (
    <div style={{ maxWidth: "900px" }}>
      <PeopleList />
    </div>
  );
}
