// /code — panel 67 (bloc UI-R9h): הדף שכפתור "העתקת הקוד" במייל הקוד של הפאנל פותח. ציבורי (ב-middleware, התאמה מדויקת): מי שמחכה
// לקוד עוד לא מחובר. הקוד אחרי ה-# בלבד (לא מגיע לשרת), והדף לא שואל את השרת כלום. לא נסרק במנועי חיפוש.
import type { Metadata } from "next";
import CodeCopy from "@/components/ui/CodeCopy";

export const metadata: Metadata = { title: "העתקת הקוד, blocpanel", robots: { index: false, follow: false } };

export default function CodePage() {
  return <CodeCopy/>;
}
