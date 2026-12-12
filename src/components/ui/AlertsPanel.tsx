// panel 66: "מה מחכה לטיפול" בסקירה: שורה לכל תור שיש בו משהו (המספר באדום, חץ לטיפול); כולם אפס — שורה שקטה אחת.
// א3-1: מונה שלא נטען — לא 0, ואז גם לא "הכל תקין"; מה שלא נטען נאמר בשמו.
import { Users, CreditCard, Wrench, BadgeCheck, Receipt, Briefcase, Building2 } from "@/components/icons";
import { Quiet, Row, Rows, Sec } from "./kit";

interface Props {
  /** null — המונים לא נטענו (שני הסוגים שלהם לא ידועים). */
  stats: { pending_approvals?:number; open_tickets?:number } | null;
  /** null בשדה — המונה לא נטען (לא 0). */
  extra?: {
    pendingReports?: number | null; supplierQueue?: number | null; declined30?: number | null
    /** bloc COMPANY-1 (החלטה 654): חברות ניהול שממתינות לאישור, ובקשות לנהל בניין בלי ועד. */
    companiesPending?: number | null; linkRequests?: number | null
  };
}

export const ALERTS_FAILED_TEXT = "ההתראות לא נטענו מ-bloc";
export const ALERTS_MISSING_PREFIX = "לא נטען כרגע:";

// failed_payments מ-panel_stats_view תמיד 0 — אין סטטוס 'failed' ב-payments.
export default function AlertsPanel({ stats, extra }: Props) {
  const known = (v: number | null | undefined) => (v === null ? null : v ?? 0);
  const rows = [
    { value: stats ? stats.pending_approvals ?? 0 : null, icon:Users,         label:"דיירים ממתינים לאישור",      href:"/tenants" },
    { value: known(extra?.pendingReports),               icon:Receipt,       label:"דיווחי תשלום ממתינים לוועד", href:"/debt" },
    { value: known(extra?.supplierQueue),                icon:BadgeCheck,    label:"ספקים ממתינים לאימות",       href:"/suppliers" },
    // bloc COMPANY-1: שורות רק כשהקורא מעביר אותן (undefined — לא חלק מהלוח שלו; null — לא נטען).
    ...(extra?.companiesPending !== undefined ? [{ value: known(extra.companiesPending), icon:Briefcase, label:"חברות ניהול ממתינות לאישור", href:"/management-companies" }] : []),
    ...(extra?.linkRequests !== undefined ? [{ value: known(extra.linkRequests), icon:Building2, label:"בקשות לנהל בניין בלי ועד", href:"/management-companies#links" }] : []),
    { value: known(extra?.declined30),                   icon:CreditCard,    label:"סליקות שנדחו (30 יום)",      href:"/money" },
    { value: stats ? stats.open_tickets ?? 0 : null,     icon:Wrench,        label:"תקלות פתוחות",               href:"/tickets" },
  ];
  const alerts = rows.filter(a => (a.value ?? 0) > 0);
  const missing = rows.filter(a => a.value === null).map(a => a.label);
  const nothing = missing.length === rows.length;

  return (
    <Sec title="מה מחכה לטיפול" count={alerts.length || null} data={{ "data-alerts": alerts.length }}>
      {nothing ? (
        <Quiet bad data={{ "data-alerts-failed": "" }}>{ALERTS_FAILED_TEXT}</Quiet>
      ) : (
        <Rows>
          {alerts.map(a => (
            <Row key={a.label} href={a.href} lead={<a.icon size={26} />} title={a.label} value={a.value ?? 0} valueTone="red"
              data={{ "data-alert-count": String(a.value ?? 0) }} />
          ))}
          {alerts.length === 0 && missing.length === 0 && <Quiet>הכל תקין: שום דבר לא מחכה לטיפול.</Quiet>}
          {missing.length > 0 && (
            <Quiet bad data={{ "data-alerts-missing": "" }}>{ALERTS_MISSING_PREFIX} {missing.join(" · ")}</Quiet>
          )}
        </Rows>
      )}
    </Sec>
  );
}
