// סרט הערב (bloc HOME-12, החלטה 947): הסרט שמוצג כל ערב במסך הבית של bloc, עם הטריילר הרשמי מיוטיוב.
// צפייה — כולם בצוות; שמירה ומחיקה — מנהל ומעלה. הנתונים מ-/api/home-movies (דרך bloc).
import { requirePageSession } from "@/lib/pageAuth";
import HomeMoviesManager from "@/components/homeStudio/HomeMoviesManager";

export const dynamic = "force-dynamic";

export default async function HomeMoviesPage() {
  await requirePageSession("home_studio.read");
  return <HomeMoviesManager />;
}
