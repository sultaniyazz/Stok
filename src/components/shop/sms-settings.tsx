import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BellRing, CalendarClock, Check, MessageSquareText, Send, Wallet } from "lucide-react";
import { smsPhone } from "@/lib/sms";
import {
  connectSms,
  disconnectSms,
  getSmsState,
  saveSmsAutomation,
  sendTestSms,
} from "@/lib/sms.functions";
import {
  automationSchema,
  defaultAutomation,
  renderReminder,
  tashkentClock,
  type Automation,
} from "@/lib/sms-automation";

type Action = { kind: "connect" | "save" | "test" | "disconnect"; data: Record<string, unknown> };
const dayChoices = [7, 5, 3, 2, 1, 0];
const overdueChoices = [0, 1, 2, 3, 7];
const variables = ["mijoz", "mahsulot", "summa", "sana", "dokon"] as const;
const dayLabel = (n: number) => (n === 0 ? "To‘lov kuni" : `${n} kun oldin`);
const overdueLabel = (n: number) =>
  n === 0 ? "Yuborilmasin" : n === 1 ? "Har kuni" : `Har ${n} kunda`;
const lastSent = (at: string) => {
  const c = tashkentClock(new Date(at)),
    [, m, d] = c.day.split("-");
  return `${d}.${m}, ${c.time}`;
};
const money = (n: number) =>
  `${new Intl.NumberFormat("en-US").format(Math.trunc(n)).replace(/,/g, " ")} so‘m`;

export function SmsSettings({ onDone }: { onDone: (text: string) => void }) {
  const qc = useQueryClient();
  const state = useServerFn(getSmsState),
    connect = useServerFn(connectSms),
    disconnect = useServerFn(disconnectSms),
    save = useServerFn(saveSmsAutomation),
    test = useServerFn(sendTestSms);
  const [draft, setDraft] = useState<Automation>(defaultAutomation);
  const template = useRef<HTMLTextAreaElement>(null);
  const query = useQuery({ queryKey: ["sms-state"], queryFn: () => state() });
  const saved = query.data?.automation;
  useEffect(() => {
    if (saved) setDraft(saved);
  }, [
    saved?.enabled,
    saved?.sendTime,
    saved?.daysBefore.join(","),
    saved?.overdueEvery,
    saved?.minBalance,
    saved?.template,
  ]);

  const action = useMutation({
    mutationFn: async (v: Action): Promise<string> => {
      const done = (r: { ok: true } | { ok: false; error: string }, text: string) => {
        if (!r.ok) throw new Error(r.error);
        return text;
      };
      if (v.kind === "connect")
        return done(
          await connect({
            data: {
              email: String(v.data["email"] ?? ""),
              password: String(v.data["password"] ?? ""),
              from: String(v.data["from"] ?? ""),
            },
          }),
          "Eskiz hisobi ulandi",
        );
      if (v.kind === "save") {
        if (!draft.daysBefore.length) throw new Error("Kamida bitta eslatma kunini tanlang");
        const automation = automationSchema.parse(draft);
        return done(
          await save({ data: { automation } }),
          automation.enabled
            ? "Saqlandi. Avtomatik SMS yoqilgan."
            : "Saqlandi. Avtomatik SMS o‘chirilgan.",
        );
      }
      if (v.kind === "test") {
        const phone = smsPhone(String(v.data["phone"]));
        if (!phone) throw new Error("Telefon raqamini tekshiring");
        return done(
          await test({ data: { phone, message: String(v.data["message"]) } }),
          "Sinov SMS yuborildi",
        );
      }
      return done(await disconnect(), "Eskiz hisobi uzildi");
    },
    onSuccess: (text) => {
      void qc.invalidateQueries({ queryKey: ["sms-state"] });
      void qc.invalidateQueries({ queryKey: ["shop"] });
      onDone(text);
    },
  });
  const submit = (kind: Action["kind"]) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    action.mutate({ kind, data: Object.fromEntries(new FormData(e.currentTarget)) });
  };
  const toggleDay = (n: number) =>
    setDraft((d) => ({
      ...d,
      daysBefore: d.daysBefore.includes(n)
        ? d.daysBefore.filter((v) => v !== n)
        : [...d.daysBefore, n].sort((a, b) => b - a),
    }));
  const insert = (key: string) => {
    const el = template.current,
      token = `{${key}}`;
    const at = el ? el.selectionStart : draft.template.length,
      end = el ? el.selectionEnd : at;
    setDraft((d) => ({
      ...d,
      template: (d.template.slice(0, at) + token + d.template.slice(end)).slice(0, 600),
    }));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + token.length, at + token.length);
    });
  };

  const d = query.data;
  const dirty =
    !!saved &&
    JSON.stringify(automationSchema.safeParse(draft).data ?? draft) !== JSON.stringify(saved);
  const days = [...new Set([...dayChoices, ...draft.daysBefore])].sort((a, b) => b - a);
  const overdue = [...new Set([...overdueChoices, draft.overdueEvery])].sort((a, b) => a - b);
  const preview = renderReminder(
    {
      id: "namuna",
      loanId: "00000000-0000-4000-8000-000000000000",
      customer: "Ali Valiyev",
      phone: "998901234567",
      product: "Samsung A55",
      shop: "DO‘KON B2",
      amount: 1250000,
      due: tashkentClock(new Date(Date.now() + 86400000)).day,
      cancelled: false,
    },
    draft,
  );

  return (
    <section className="settings-section sms-set">
      <header className="settings-section-head sms-set-head">
        <div>
          <h2>SMS xabarnoma</h2>
          <p>Nasiya to‘lovlari haqida mijozlarga Eskiz orqali eslatma · Toshkent vaqti</p>
        </div>
        {d?.connected && (
          <span className={`sms-set-badge ${d.automation.enabled ? "on" : ""}`}>
            <i />
            {d.automation.enabled ? "Avtomatik yoqilgan" : "Avtomatik o‘chirilgan"}
          </span>
        )}
      </header>
      {action.isError && (
        <p role="alert" className="form-error">
          {action.error.message.startsWith("[")
            ? "Kiritilgan ma’lumotlarni tekshiring."
            : action.error.message}
        </p>
      )}
      {query.isError && (
        <div role="alert" className="form-error sms-set-error">
          <span>SMS holati olinmadi.</span>
          <button type="button" onClick={() => void query.refetch()}>
            Qayta tekshirish
          </button>
        </div>
      )}
      {query.isLoading && <p className="settings-inline-note">SMS holati olinmoqda...</p>}
      {d && !d.connected && (
        <form className="sms-set-card" onSubmit={submit("connect")}>
          <div className="sms-set-card-head">
            <MessageSquareText size={18} />
            <span>
              <strong>Eskiz hisobini ulash</strong>
              <small>
                my.eskiz.uz kabinetingizdagi email va parol. Parol shifrlangan holda saqlanadi.
              </small>
            </span>
          </div>
          <div className="sms-set-pair">
            <label className="sms-set-group">
              <span className="sms-set-label">Eskiz email</span>
              <input name="email" type="email" required maxLength={254} autoComplete="off" />
            </label>
            <label className="sms-set-group">
              <span className="sms-set-label">Eskiz parol</span>
              <input name="password" type="password" required maxLength={200} autoComplete="off" />
            </label>
          </div>
          <label className="sms-set-group">
            <span className="sms-set-label">Yuboruvchi nomi (nik)</span>
            <input name="from" required maxLength={20} defaultValue="4546" />
          </label>
          <div className="sms-set-actions">
            <button className="btn" disabled={action.isPending}>
              <Check size={16} />
              {action.isPending ? "Tekshirilmoqda..." : "Ulash"}
            </button>
          </div>
        </form>
      )}
      {d?.connected && (
        <>
          <div className="sms-set-stats">
            <div>
              <Wallet size={18} />
              <span>
                <small>Eskiz balansi</small>
                <strong>{d.balance === null ? "—" : money(d.balance)}</strong>
              </span>
            </div>
            <div>
              <CalendarClock size={18} />
              <span>
                <small>Ochiq to‘lovlar</small>
                <strong>{d.count} ta</strong>
              </span>
            </div>
            <div>
              <BellRing size={18} />
              <span>
                <small>Oxirgi yuborilgan</small>
                <strong>{d.last ? lastSent(d.last) : "Hali yo‘q"}</strong>
              </span>
            </div>
          </div>
          <form className="sms-set-card" onSubmit={submit("save")}>
            <div className="sms-set-toggle">
              <span>
                <strong>Avtomatik eslatma yuborish</strong>
                <small>Yoqilganda tanlangan kun va soatda mijozlarga SMS o‘zi ketadi</small>
              </span>
              <button
                type="button"
                role="switch"
                aria-label="Avtomatik eslatma yuborish"
                aria-checked={draft.enabled}
                className={`switch ${draft.enabled ? "on" : ""}`}
                onClick={() => setDraft({ ...draft, enabled: !draft.enabled })}
              >
                <i />
              </button>
            </div>
            <fieldset className="sms-set-field" disabled={!draft.enabled}>
              <div className="sms-set-group">
                <span className="sms-set-label">Qachon eslatilsin</span>
                <div className="sms-set-chips" role="group" aria-label="Qachon eslatilsin">
                  {days.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={draft.daysBefore.includes(n)}
                      className={draft.daysBefore.includes(n) ? "on" : ""}
                      onClick={() => toggleDay(n)}
                    >
                      {draft.daysBefore.includes(n) && <Check size={13} />}
                      {dayLabel(n)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sms-set-group">
                <span className="sms-set-label">To‘lov kechiksa takroriy eslatma</span>
                <div
                  className="sms-set-chips"
                  role="group"
                  aria-label="To‘lov kechiksa takroriy eslatma"
                >
                  {overdue.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={draft.overdueEvery === n}
                      className={draft.overdueEvery === n ? "on" : ""}
                      onClick={() => setDraft({ ...draft, overdueEvery: n })}
                    >
                      {overdueLabel(n)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sms-set-pair">
                <label className="sms-set-group">
                  <span className="sms-set-label">Yuborish soati</span>
                  <input
                    type="time"
                    required
                    value={draft.sendTime}
                    onChange={(e) => setDraft({ ...draft, sendTime: e.target.value })}
                  />
                </label>
                <label className="sms-set-group">
                  <span className="sms-set-label">Balans shundan kam bo‘lsa to‘xtasin (so‘m)</span>
                  <input
                    type="number"
                    min={0}
                    max={1e12}
                    value={draft.minBalance}
                    onChange={(e) => setDraft({ ...draft, minBalance: Number(e.target.value) })}
                  />
                </label>
              </div>
              <div className="sms-set-group">
                <label className="sms-set-label" htmlFor="sms-template">
                  SMS matni <small>{draft.template.length}/600</small>
                </label>
                <textarea
                  id="sms-template"
                  ref={template}
                  required
                  maxLength={600}
                  rows={3}
                  value={draft.template}
                  onChange={(e) => setDraft({ ...draft, template: e.target.value })}
                />
                <div className="sms-set-vars">
                  <span>Qo‘shish:</span>
                  {variables.map((v) => (
                    <button key={v} type="button" onClick={() => insert(v)}>{`{${v}}`}</button>
                  ))}
                </div>
              </div>
              <div className="sms-set-preview">
                <MessageSquareText size={17} />
                <span>
                  <small>Mijoz shunday ko‘radi</small>
                  <p>{preview}</p>
                </span>
              </div>
            </fieldset>
            <div className="sms-set-actions">
              <button className="btn" disabled={action.isPending || !dirty}>
                <Check size={16} />
                {action.isPending && action.variables?.kind === "save"
                  ? "Saqlanmoqda..."
                  : "Saqlash"}
              </button>
              {dirty ? (
                <button
                  type="button"
                  className="settings-cancel"
                  onClick={() => saved && setDraft(saved)}
                >
                  Bekor qilish
                </button>
              ) : (
                <small>Barcha o‘zgarishlar saqlangan</small>
              )}
            </div>
          </form>
          <div className="sms-set-card">
            <div className="sms-set-card-head">
              <Send size={18} />
              <span>
                <strong>Sinov SMS</strong>
                <small>Haqiqiy SMS ketadi va Eskiz balansidan yechiladi</small>
              </span>
            </div>
            <form className="sms-set-test" onSubmit={submit("test")}>
              <label className="sms-set-group">
                <span className="sms-set-label">Sinov raqami</span>
                <input name="phone" type="tel" required placeholder="+998 90 123 45 67" />
              </label>
              <label className="sms-set-group">
                <span className="sms-set-label">Sinov matni</span>
                <input name="message" required maxLength={600} defaultValue="Bu Eskiz dan test" />
              </label>
              <button className="btn" disabled={action.isPending}>
                <Send size={15} />
                Yuborish
              </button>
            </form>
          </div>
          <div className="sms-set-card">
            <div className="sms-set-run">
              <span>
                <strong>Ulangan hisob: {d.email}</strong>
                <small>Yuboruvchi: {d.from}</small>
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={action.isPending}
                onClick={() => action.mutate({ kind: "disconnect", data: {} })}
              >
                Uzish
              </button>
            </div>
          </div>
          <p className="settings-inline-note">
            Jadval har soatda tekshiriladi: eslatma tanlangan soatdan keyingi bir soat ichida
            ketadi. Bir to‘lov uchun kuniga bitta eslatma yuboriladi.
          </p>
        </>
      )}
    </section>
  );
}
