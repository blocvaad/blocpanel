import type { Metadata } from "next";
import "./globals.css";
import RegisterSW from "@/components/layout/RegisterSW";

export const metadata: Metadata = {
  title: "blocpanel",
  description: "Super Admin Dashboard",
  robots: "noindex, nofollow",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "blocpanel",
  },
  // panel 65 (הבעלים 11/12): הלוגו של הפאנל הוא ה-P הסגול, בלשונית (הקבצים הקטנים שהבעלים שלח), באפליקציה המותקנת ובתוך הפאנל.
  // במפורש כאן (MOD-1): קובץ icon בתיקיית app לא היה נכנס כש-icons מוגדר. ה-favicon וה-icon- עוברים את המידלוור (קבצים סטטיים).
  icons: {
    icon: [
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-panel-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/icon-panel-180.png", sizes: "180x180", type: "image/png" },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <meta name="theme-color" content="#FFFFFF" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body>
        <RegisterSW />
        {children}
      </body>
    </html>
  );
}
