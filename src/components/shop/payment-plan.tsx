import type { ReactNode } from "react";
import { AlertTriangle, CalendarCheck } from "lucide-react";
import { money, todayISO, type Loan } from "@/lib/shop";
import { dueInfo, lateMonths, paymentSplit } from "@/lib/sales";

const day = (iso: string) => iso.split("-").reverse().join(".");

// Shows the current month and schedule without a payment-allocation notice.
export function PaymentPlan({
  loan,
  amount,
  onAmount,
  children,
}: {
  loan: Loan;
  amount: string;
  onAmount: (value: string) => void;
  children?: ReactNode;
}) {
  const debt = loan.total - loan.paid,
    typed = Number(amount);
  const rows = paymentSplit(loan.sale_installments ?? [], 0),
    current = rows.find((r) => r.paid < r.amount);
  if (!current) return <>{children}</>;
  const owed = current.amount - current.paid;
  const today = todayISO(),
    late = lateMonths(loan.sale_installments ?? [], today),
    currentLate = late.months.includes(current.sequence);
  return (
    <div className="pay-plan">
      <div className="pay-main">
        {late.months.length > 0 && (
          <p className="pay-late" role="status">
            <AlertTriangle size={15} />
            <span>
              <b>
                {late.months.length} ta oy kechikkan: {late.months.map((m) => `${m}-oy`).join(", ")}
              </b>
              <small>Kechikkan oylar uchun jami qarz: {money(late.amount)}</small>
            </span>
          </p>
        )}
        <div className={`pay-month ${currentLate ? "is-late" : ""}`}>
          <div className="pay-month-top">
            <span>
              <CalendarCheck size={15} />
              {current.sequence}-oy to‘lovi
            </span>
            <small>
              Muddati: {day(current.due_date)}
              {currentLate
                ? ` · ${dueInfo(current.amount, current.paid, current.due_date, today).label}`
                : ""}
            </small>
          </div>
          <dl>
            <div>
              <dt>Oylik to‘lov</dt>
              <dd>{money(current.amount)}</dd>
            </div>
            <div>
              <dt>Shu oy uchun to‘langan</dt>
              <dd>{money(current.paid)}</dd>
            </div>
            <div className="pay-month-left">
              <dt>Shu oy uchun qolgan</dt>
              <dd>{money(owed)}</dd>
            </div>
          </dl>
        </div>
        <div className="pay-quick">
          <button
            type="button"
            className={`filter-chip ${typed === owed ? "selected" : ""}`}
            onClick={() => onAmount(String(owed))}
          >
            Shu oyni to‘lash · {money(owed)}
          </button>
          {debt !== owed && (
            <button
              type="button"
              className={`filter-chip ${typed === debt ? "selected" : ""}`}
              onClick={() => onAmount(String(debt))}
            >
              Qarzni to‘liq yopish · {money(debt)}
            </button>
          )}
        </div>
        {children}
      </div>
      <details className="pay-schedule" open={late.months.length > 0}>
        <summary>
          To‘lov jadvali · {rows.length} oy
          {late.months.length > 0 && (
            <span className="due due-late">
              <i />
              {late.months.length} ta kechikkan
            </span>
          )}
        </summary>
        <ul>
          {rows.map((r) => {
            const rest = r.amount - r.paid,
              info = dueInfo(r.amount, r.paid, r.due_date, today);
            return (
              <li
                key={r.sequence}
                className={`is-${info.level} ${r.sequence === current.sequence ? "is-current" : ""}`}
              >
                <span>
                  {r.sequence}-oy · {day(r.due_date)}
                  <small>{money(r.amount)}</small>
                </span>
                <b>
                  {rest === 0 ? "Yopilgan" : r.paid > 0 ? `Qoldi: ${money(rest)}` : "To‘lanmagan"}
                  {rest > 0 && <small>{info.label}</small>}
                </b>
              </li>
            );
          })}
        </ul>
        <p className="pay-legend">
          <span className="is-late">
            <i />
            Kechikkan
          </span>
          <span className="is-soon">
            <i />
            Muddati yaqin
          </span>
          <span className="is-ok">
            <i />
            Rejada
          </span>
          <span className="is-done">
            <i />
            Yopilgan
          </span>
        </p>
      </details>
    </div>
  );
}
