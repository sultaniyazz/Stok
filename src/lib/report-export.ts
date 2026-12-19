// Builds the downloadable report files in the browser from data the owner has already loaded.
import fontAsset from "@/assets/DejaVuSans.ttf.asset.json";
import { money, sellerName, type Report, type ReportRow } from "./shop";

export type ReportFile = {
  shop: string;
  from: string;
  to: string;
  report: Report;
  rows: ReportRow[];
};
type Cell = string | number;

const dmy = (day: string) => day.split("-").reverse().join(".");
const stamp = (iso: string) =>
  new Date(iso).toLocaleString("uz-UZ", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
export const reportName = (f: Pick<ReportFile, "from" | "to">, ext: string) =>
  `hisobot_${f.from}_${f.to}.${ext}`;

// The same three tables feed both files, so Excel and PDF never disagree.
export function reportTables(f: ReportFile) {
  const r = f.report;
  return {
    title: `${f.shop} · hisobot`,
    period: `${dmy(f.from)} — ${dmy(f.to)}`,
    summary: [
      ["Sotuvlar soni", r.sales_count, false],
      ["Savdo summasi", r.sales_total, true],
      ["Tannarx (kelgan narx)", r.cost_total, true],
      ["Sof foyda", r.profit, true],
      ["Tushgan pul", r.collected, true],
      ["Qolgan qarz", r.debt, true],
      ["Bekor qilingan sotuvlar", r.cancelled_count, false],
      ["Mijozlarga qaytarilgan", r.refunded, true],
    ] as [label: string, value: number, isMoney: boolean][],
    sellersHead: ["Sotuvchi", "Sotuvlar soni", "Savdo summasi", "Sof foyda"],
    sellers: r.sellers.map((s): Cell[] => [sellerName(s.name), s.count, s.total, s.profit]),
    salesHead: [
      "Sana",
      "Mijoz",
      "Telefon",
      "Mahsulotlar",
      "To‘lov turi",
      "Jami",
      "To‘langan",
      "Tannarx",
      "Sof foyda",
      "Sotuvchi",
      "Holati",
    ],
    sales: f.rows.map((s): Cell[] => [
      stamp(s.created_at),
      s.customer,
      s.phone,
      s.items,
      s.sale_type === "cash" ? "Naqd" : "Nasiya",
      s.total,
      s.paid,
      s.cost,
      s.cancelled ? 0 : s.total - s.cost,
      sellerName(s.seller),
      s.cancelled
        ? `Bekor qilingan · qaytarildi ${money(s.refunded)}`
        : s.paid >= s.total
          ? "To‘langan"
          : "Qarzi bor",
    ]),
  };
}

export async function reportXlsx(f: ReportFile): Promise<Blob> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser"),
    t = reportTables(f);
  const bold = (row: Cell[]) => row.map((value) => ({ value, fontWeight: "bold" as const }));
  return writeXlsxFile([
    {
      sheet: "Xulosa",
      data: [
        bold([t.title]),
        ["Davr", t.period],
        [],
        ...t.summary.map(([label, value]): Cell[] => [label, value]),
      ],
      columns: [{ width: 30 }, { width: 22 }],
    },
    {
      sheet: "Sotuvchilar",
      data: [bold(t.sellersHead), ...t.sellers],
      columns: [{ width: 26 }, { width: 14 }, { width: 18 }, { width: 18 }],
    },
    {
      sheet: "Sotuvlar",
      data: [bold(t.salesHead), ...t.sales],
      columns: [18, 26, 16, 44, 12, 14, 14, 14, 14, 20, 34].map((width) => ({ width })),
    },
  ]).toBlob();
}

let fontData: Promise<string> | undefined;
// The standard PDF fonts cannot draw Uzbek apostrophes or Cyrillic names, so the file embeds its own.
export function loadReportFont() {
  fontData ??= fetch(fontAsset.url)
    .then(async (res) => {
      if (!res.ok) throw new Error("Shrift yuklanmadi");
      const bytes = new Uint8Array(await res.arrayBuffer());
      let text = "";
      for (let i = 0; i < bytes.length; i += 0x8000)
        text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(text);
    })
    .catch((error) => {
      fontData = undefined;
      throw error;
    });
  return fontData;
}

export async function reportPdf(f: ReportFile): Promise<Blob> {
  const [{ jsPDF }, { default: autoTable }, font] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
      loadReportFont(),
    ]),
    t = reportTables(f);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.addFileToVFS("DejaVuSans.ttf", font);
  doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
  doc.setFont("DejaVu");
  doc.setFontSize(15);
  doc.text(t.title, 40, 44);
  doc.setFontSize(10);
  doc.text(`Davr: ${t.period}`, 40, 62);
  const text = (v: Cell) => (typeof v === "number" ? money(v) : v),
    base = { font: "DejaVu", fontStyle: "normal" as const, fontSize: 8, cellPadding: 4 };
  const look = {
    styles: base,
    headStyles: { ...base, fillColor: [30, 77, 62] as [number, number, number] },
    margin: { left: 40, right: 40 },
  };
  autoTable(doc, {
    ...look,
    startY: 78,
    head: [["Ko‘rsatkich", "Qiymat"]],
    body: t.summary.map(([label, value, isMoney]) => [
      label,
      isMoney ? money(value) : String(value),
    ]),
    tableWidth: 330,
  });
  const after = () =>
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 78) + 22;
  if (t.sellers.length)
    autoTable(doc, {
      ...look,
      startY: after(),
      head: [t.sellersHead],
      body: t.sellers.map((row) => row.map((v, i) => (i === 1 ? String(v) : text(v)))),
      tableWidth: 460,
    });
  autoTable(doc, {
    ...look,
    startY: after(),
    head: [t.salesHead],
    body: t.sales.map((row) => row.map(text)),
    styles: { ...base, fontSize: 7, overflow: "linebreak" },
  });
  return doc.output("blob");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
