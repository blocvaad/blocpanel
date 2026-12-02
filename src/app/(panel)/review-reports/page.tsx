import { requirePageSession } from "@/lib/pageAuth";
import { can } from "@/lib/permissions";
import { rrFilterOf } from "@/lib/reviewReports";
import ReviewReportsClient from "@/components/reviewReports/ReviewReportsClient";
export const dynamic = "force-dynamic";

// בקשות של ספקים לבדוק ביקורת (bloc SUPPLIER-3, החלטות 903–904): הסיבה, העותק מרגע הבקשה, הביקורת עכשיו ומי כתב (בשם הבניין /
// החברה), ושתי החלטות: להסתיר (לא מוצגת, לא נספרת) או להשאיר. מנהל וסופר-אדמין בלבד (content_reports.read; נבדק גם ב-bloc). הסינון
// בכתובת. הדף הוא מעטפת בלבד — הנתונים מ-/api/review-reports, כדי שלא יישמרו בעותק של הדף שה-service worker של הפאנל שומר.
export default async function ReviewReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requirePageSession("content_reports.read");
  const filter = rrFilterOf((await searchParams) ?? {});
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "1000px" }}>
      <ReviewReportsClient filter={filter} canManage={can(session.role, "content_reports.manage")} />
    </div>
  );
}
