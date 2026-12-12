// panel 66: הפעילות האחרונה בסקירה: שורה לכל פעולה (מה נעשה, מי, ומתי), על קווים דקים. בלי רכיב לקוח.
import { AUDIT_LABELS as AL } from "@/lib/auditLabels";
import { History } from "@/components/icons";
import { Quiet, Row, Rows, ago } from "./kit";

/** הגוון של הפעולה (מהיומן) כנקודה: אישור ירוק, מחיקה / חסימה אדום, השעיה צהוב, השאר סגול. */
export function toneOf(color: string | undefined): "ok" | "danger" | "wait" | "info" {
  if (!color) return "info";
  if (color.includes("green")) return "ok";
  if (color.includes("red")) return "danger";
  if (color.includes("orange") || color.includes("yellow")) return "wait";
  return "info";
}

interface Log { id:string; action:string; admin_email:string|null; entity_type:string|null; created_at:string; }

export default function RecentActivity({ logs, now }: { logs: Log[]; now?: number }) {
  if (logs.length === 0) return <Rows><Quiet icon={<History size={20} />}>אין פעילות עדיין</Quiet></Rows>;
  return (
    <Rows data={{ "data-recent-activity": logs.length }}>
      {logs.map(log => (
        <Row key={log.id} lead={<span className={`dot ${toneOf(AL[log.action]?.color)}`} />} title={AL[log.action]?.label ?? log.action} meta={log.admin_email ?? "המערכת"}
          time={ago(log.created_at, now)} data={{ "data-activity": log.action }} />
      ))}
    </Rows>
  );
}
