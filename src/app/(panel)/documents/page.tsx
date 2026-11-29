import { requirePageSession } from "@/lib/pageAuth";
import { can } from "@/lib/permissions";
import { docFilterOf } from "@/lib/documents";
import DocumentsClient from "@/components/documents/DocumentsClient";
export const dynamic = "force-dynamic";

// מסמכים (bloc LAUNCH-3a, שלב 11, החלטות 778–786): הקבלות שהוועדים הנפיקו, והחשבוניות שעסקים נתנו — לבירור תלונה. הרשימה לכל מי
// שרואה מסמכים (documents.read), בלי שמות; פתיחה — מנהל וסופר-אדמין (documents.open), נרשמת. הסינון בכתובת. הדף הוא מעטפת בלבד —
// הנתונים מ-/api/documents, כדי שלא יישמרו בעותק של הדף שה-service worker של הפאנל שומר.
export default async function DocumentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requirePageSession("documents.read");
  const filter = docFilterOf((await searchParams) ?? {});
  return <DocumentsClient filter={filter} canOpen={can(session.role, "documents.open")} />;
}
