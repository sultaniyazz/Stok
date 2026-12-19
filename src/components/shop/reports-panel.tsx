import { useState, type ReactNode } from "react";
import { useShopFn as useServerFn } from "@/lib/shop.api";
import { useQuery } from "@tanstack/react-query";
import {
  Ban,
  Banknote,
  Download,
  FileSpreadsheet,
  FileText,
  ReceiptText,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { getReport, getReportRows } from "@/lib/shop.api";
import { money, periodSchema, saleDateTime, sellerName, todayISO } from "@/lib/shop";
import {
  downloadBlob,
  reportName,
  reportPdf,
  reportXlsx,
  type ReportFile,
} from "@/lib/report-export";

const SHOWN = 100,
  PAGE = 500,
  MAX_PAGES = 40;
const monthStart = (day: string) => `${day.slice(0, 8)}01`;
const shiftDay = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export function ReportsPanel({ shop }: { shop: string }) {
  const today = todayISO(),
    [from, setFrom] = useState(monthStart(today)),
    [to, setTo] = useState(today),
    [busy, setBusy] = useState(""),
    [failed, setFailed] = useState("");
  const valid = periodSchema.safeParse({ from, to }).success,
    reportFn = useServerFn(getReport),
    rowsFn = useServerFn(getReportRows);
  const report = useQuery({
    queryKey: ["report", "totals", from, to],
    queryFn: () => reportFn({ data: { from, to } }),
    enabled: valid,
  });
  const rows = useQuery({
    queryKey: ["report", "rows", from, to],
    enabled: valid,
    queryFn: () => rowsFn({ data: { from, to, offset: 0 } }),
  });
  const presets: [string, string, string][] = [
    ["Bugun", today, today],
    ["7 kun", shiftDay(today, -6), today],
    ["Shu oy", monthStart(today), today],
    ["O‘tgan oy", monthStart(shiftDay(monthStart(today), -1)), shiftDay(monthStart(today), -1)],
  ];
  const r = report.data,
    list = rows.data ?? [],
    ready = !!r && !!rows.data;
  const download = async (kind: "xlsx" | "pdf") => {
    if (!r || !rows.data) return;
    setBusy(kind);
    setFailed("");
    try {
      const allRows = [...rows.data];
      for (let page = 1; page < MAX_PAGES && allRows.length === page * PAGE; page++) {
        const part = await rowsFn({ data: { from, to, offset: allRows.length } });
        allRows.push(...part);
        if (part.length < PAGE) break;
      }
      const file: ReportFile = { shop, from, to, report: r, rows: allRows };
      downloadBlob(
        await (kind === "xlsx" ? reportXlsx(file) : reportPdf(file)),
        reportName(file, kind),
      );
    } catch {
      setFailed("Fayl tayyorlanmadi. Qayta urinib ko‘ring.");
    } finally {
      setBusy("");
    }
  };
  const stat = (
    label: string,
    value: string,
    detail: string,
    icon: ReactNode,
    tone = "neutral",
  ) => (
    <article className={`stat-card ${tone}`}>
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
  return (
    <div className="report">
      <section className="panel report-bar">
        <div className="report-period">
          <label className="field">
            <span>Boshlanish</span>
            <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="field">
            <span>Tugash</span>
            <input
              type="date"
              value={to}
              min={from}
              max={today}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <div className="report-presets">
            {presets.map(([label, a, b]) => (
              <button
                key={label}
                type="button"
                className={`filter-chip ${from === a && to === b ? "selected" : ""}`}
                onClick={() => {
                  setFrom(a);
                  setTo(b);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="report-downloads">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!ready || !!busy}
            onClick={() => void download("xlsx")}
          >
            <FileSpreadsheet size={16} />
            {busy === "xlsx" ? "Tayyorlanmoqda..." : "Excel yuklab olish"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!ready || !!busy}
            onClick={() => void download("pdf")}
          >
            <FileText size={16} />
            {busy === "pdf" ? "Tayyorlanmoqda..." : "PDF yuklab olish"}
          </button>
        </div>
      </section>
      {!valid && (
        <p className="form-error" role="alert">
          Davrni tekshiring: tugash sanasi boshlanishdan keyin bo‘lsin, oraliq bir yildan oshmasin.
        </p>
      )}
      {failed && (
        <p className="form-error" role="alert">
          {failed}
        </p>
      )}
      {(report.isError || rows.isError) && (
        <p className="form-error" role="alert">
          {(report.error ?? rows.error)?.message || "Hisobot yuklanmadi. Qayta urinib ko‘ring."}
        </p>
      )}
      {report.isPending && valid && <p className="form-note">Hisobot yuklanmoqda...</p>}
      {r && (
        <>
          <div className="stats-grid">
            {stat(
              "Sof foyda",
              money(r.profit),
              `Savdo ${money(r.sales_total)} − tannarx ${money(r.cost_total)}`,
              <TrendingUp size={19} />,
              "positive",
            )}
            {stat(
              "Savdo summasi",
              money(r.sales_total),
              `${r.sales_count} ta sotuv`,
              <ReceiptText size={19} />,
            )}
            {stat(
              "Tushgan pul",
              money(r.collected),
              `Qolgan qarz: ${money(r.debt)}`,
              <Banknote size={19} />,
            )}
            {stat(
              "Bekor qilingan",
              `${r.cancelled_count} ta`,
              `Qaytarildi: ${money(r.refunded)}`,
              <Ban size={19} />,
              r.cancelled_count ? "warning" : "neutral",
            )}
          </div>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Sotuvchilar bo‘yicha</h2>
                <p>Kim qancha sotgani va qancha foyda keltirgani</p>
              </div>
              <Wallet size={20} />
            </div>
            <div className="table-wrap">
              <table className="report-table card-table table-report-sellers">
                <thead>
                  <tr>
                    <th>Sotuvchi</th>
                    <th>Sotuvlar</th>
                    <th>Savdo summasi</th>
                    <th>Sof foyda</th>
                  </tr>
                </thead>
                <tbody>
                  {r.sellers.map((s) => (
                    <tr key={s.name}>
                      <td>
                        <strong>{sellerName(s.name)}</strong>
                      </td>
                      <td>{s.count} ta</td>
                      <td>{money(s.total)}</td>
                      <td>
                        <strong className="positive-text">{money(s.profit)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!r.sellers.length && <p className="report-empty">Bu davrda sotuv bo‘lmagan.</p>}
          </section>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>
                  Sotuvlar <span className="count">{r.sales_count + r.cancelled_count}</span>
                </h2>
                <p>
                  {list.length > SHOWN
                    ? `Oxirgi ${SHOWN} tasi ko‘rsatilgan — to‘liq ro‘yxat yuklab olinadigan faylda.`
                    : "Har bir sotuvning summasi, tannarxi va foydasi"}
                </p>
              </div>
              <Download size={20} />
            </div>
            <div className="table-wrap">
              <table className="report-table card-table table-report-sales">
                <thead>
                  <tr>
                    <th>Sana</th>
                    <th>Mijoz</th>
                    <th>Mahsulotlar</th>
                    <th>Jami</th>
                    <th>Tannarx</th>
                    <th>Sof foyda</th>
                    <th>Sotuvchi</th>
                    <th>Holati</th>
                  </tr>
                </thead>
                <tbody>
                  {list.slice(0, SHOWN).map((s) => (
                    <tr key={s.id} className={s.cancelled ? "is-cancelled" : ""}>
                      <td>{saleDateTime(s.created_at)}</td>
                      <td>
                        <strong>{s.customer}</strong>
                        <small>{s.phone}</small>
                      </td>
                      <td>{s.items}</td>
                      <td>{money(s.total)}</td>
                      <td>{money(s.cost)}</td>
                      <td>
                        <strong className="positive-text">
                          {money(s.cancelled ? 0 : s.total - s.cost)}
                        </strong>
                      </td>
                      <td>{sellerName(s.seller)}</td>
                      <td>
                        <span
                          className={`status ${s.cancelled ? "status-cancelled" : s.paid >= s.total ? "status-done" : "status-warning"}`}
                        >
                          {s.cancelled
                            ? "Bekor qilingan"
                            : s.paid >= s.total
                              ? "To‘langan"
                              : "Qarzi bor"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.isPending && valid && <p className="report-empty">Sotuvlar yuklanmoqda...</p>}
            {rows.data && !list.length && (
              <p className="report-empty">Bu davrda sotuv bo‘lmagan.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
