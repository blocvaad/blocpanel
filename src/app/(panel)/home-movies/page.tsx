// סרט הערב (bloc HOME-12, החלטה 947): הסרט שמוצג כל ערב במסך הבית של bloc, עם הטריילר הרשמי מיוטיוב.
// צפייה — כולם בצוות; שמירה ומחיקה — מנהל ומעלה. הנתונים מ-/api/home-movies (דרך bloc).
// bloc HOME-14 (החלטה 980): מתחת — הטריילרים של המדף "סרטים מומלצים" (/api/home-trailers, דרך bloc).
import { requirePageSession } from "@/lib/pageAuth";
import HomeMoviesManager from "@/components/homeStudio/HomeMoviesManager";
import HomeTrailersManager from "@/components/homeStudio/HomeTrailersManager";
import { Pulse } from "@/components/ui/kit";

export const dynamic = "force-dynamic";

export default async function HomeMoviesPage() {
  await requirePageSession("home_studio.read");
  // panel 66: הראש של המסך — דופק; מתחת, הסרט של הערב והמדף של הטריילרים
  return (
    <div className="stack">
      <Pulse kicker="סרט הערב" title="הסרט שבמסך הבית של bloc, כל ערב" sub="עם הטריילר הרשמי מיוטיוב. מתחת, הטריילרים של המדף סרטים מומלצים." data={{ "data-movies-pulse": "" }} />
      <HomeMoviesManager />
      <HomeTrailersManager />
    </div>
  );
}
