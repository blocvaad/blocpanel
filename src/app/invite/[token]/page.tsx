// /invite/<קישור> — קבלת הזמנה לפאנל הצוות (bloc PANEL-OPS-1, החלטה 918). ציבורי (ב-middleware), בלי חשבון.
// הדף רק קורא: הקישור תקין? (פתוחה ולא פגה) — מציג למי ההזמנה ובאיזה תפקיד, וטופס בחירת סיסמה (InviteAcceptForm).
// אחרת — "הקישור כבר לא בתוקף" (אותה תשובה לקישור שלא קיים, שפג, שנוצל או שבוטל). לא נסרק במנועי חיפוש.
import type { Metadata } from "next";
import { adminClient } from "@/lib/supabase";
import { ROLE_LABELS } from "@/lib/permissions";
import { INVITE_TOKEN_RE, inviteHash, inviteState, type InviteRow } from "@/lib/invites";
import InviteAcceptForm from "@/components/ui/InviteAcceptForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "הזמנה לפאנל · blocpanel", robots: { index: false, follow: false } };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div dir="rtl" style={{ minHeight: "100dvh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
      <div style={{ width: "100%", maxWidth: "400px" }}>
        <div style={{ textAlign: "center", marginBottom: "28px" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/panel-logo.svg" alt="" width={40} height={40} style={{ borderRadius: "10px", display: "block" }} />
            <span style={{ fontSize: "20px", fontWeight: 700, color: "var(--text)" }}>blocpanel</span>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let invite: InviteRow | null = null;
  let failed = false;
  if (INVITE_TOKEN_RE.test(token)) {
    const { data, error } = await adminClient.from("panel_admin_invites")
      .select("id, email, full_name, role, expires_at, created_by_email, created_at, accepted_at, revoked_at").eq("token_hash", inviteHash(token)).maybeSingle();
    if (error) failed = true;
    else invite = (data as InviteRow | null) ?? null;
  }

  if (failed) {
    return (
      <Shell>
        <div className="card" role="alert" style={{ padding: "24px", fontSize: "15px", color: "var(--text)", lineHeight: 1.7 }} data-invite="error">
          לא הצלחנו לבדוק את הקישור כרגע. רעננו את הדף בעוד רגע.
        </div>
      </Shell>
    );
  }
  if (!invite || inviteState(invite) !== "open") {
    return (
      <Shell>
        <div className="card" style={{ padding: "24px", fontSize: "15px", color: "var(--text)", lineHeight: 1.7 }} data-invite="gone">
          <p style={{ fontWeight: 700, marginBottom: "6px" }}>הקישור כבר לא בתוקף</p>
          <p style={{ color: "var(--text-2)" }}>הוא פג, כבר נוצל או בוטל. בקשו מסופר-אדמין קישור חדש. אם כבר בחרתם סיסמה, היכנסו כרגיל.</p>
          <a href="/login" style={{ display: "inline-flex", alignItems: "center", minHeight: "44px", color: "var(--blue)", marginTop: "8px" }}>למסך הכניסה</a>
        </div>
      </Shell>
    );
  }
  return (
    <Shell>
      <InviteAcceptForm token={token} name={invite.full_name} email={invite.email} roleLabel={ROLE_LABELS[invite.role]} expiresAt={invite.expires_at} />
    </Shell>
  );
}
