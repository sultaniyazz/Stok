import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Link,
  useNavigate,
  useSearch,
  useRouter,
  useHydrated,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useShopFn as useServerFn } from "@/lib/shop.api";
import * as Dialog from "@radix-ui/react-dialog";
import * as Menu_ from "@radix-ui/react-dropdown-menu";
import {
  ArrowUpRight,
  ArrowUpDown,
  ArrowRight,
  ArrowDownLeft,
  Package,
  Users,
  CreditCard,
  Wallet,
  Settings,
  LayoutDashboard,
  Plus,
  Search,
  ChevronRight,
  ChevronLeft,
  X,
  Menu,
  Moon,
  Sun,
  ShieldCheck,
  LogOut,
  Check,
  CircleHelp,
  Pencil,
  Trash2,
  CalendarDays,
  Clock3,
  Store,
  CheckCircle2,
  CircleAlert,
  Landmark,
  BarChart3,
  TrendingUp,
  MessageSquare,
  Phone,
  MoreHorizontal,
  ArrowUpRight as OpenArrow,
} from "lucide-react";
import { SaleForm, Receipt } from "./sale-form";
import { ReportsPanel } from "./reports-panel";
import { SettingsWorkspace } from "./settings-panel";
import { dueInfo, paymentMonths, paymentSplit, sortOptions } from "@/lib/sales";
import { PaymentPlan } from "./payment-plan";
import { shopQuery } from "@/lib/shop.queries";
import {
  emptySummary,
  money,
  titles,
  todayISO,
  loanStatus,
  validatePayment,
  sellerName,
  type View,
  type Product,
  type Customer,
  type CustomerSummary,
  type Loan,
  type Summary,
} from "@/lib/shop";
import {
  saveProduct,
  saveCustomer,
  deleteItem,
  receiveStock,
  receivePayment,
  cancelSale,
  forgetShop,
} from "@/lib/shop.api";
import { setTheme, useTheme } from "@/lib/theme";
import { useServerFn as useStartFn } from "@tanstack/react-start";
import { sendSmsReminder } from "@/lib/sms.functions";
import { supabase } from "@/integrations/supabase/client";
// Whether the shop has connected its SMS service, for every SMS button on the page.
const SmsContext = createContext(false);
const paths = {
  dashboard: "/dashboard",
  inventory: "/inventory",
  customers: "/customers",
  loans: "/loans",
  reports: "/reports",
  settings: "/settings",
} as const;
const icons = {
  dashboard: LayoutDashboard,
  inventory: Package,
  customers: Users,
  loans: CreditCard,
  reports: BarChart3,
  settings: Settings,
};
const descriptions: Record<View, string> = {
  dashboard: "Savdo, ombor va to‘lovlar.",
  inventory: "Mahsulotlar va ombor qoldiqlari.",
  customers: "Xaridlar, qarzlar va to‘lov muddatlari.",
  loans: "Naqd va nasiya sotuvni rasmiylashtirish.",
  reports: "Davr bo‘yicha savdo va foyda.",
  settings: "Do‘kon va xodimlar sozlamalari.",
};
type ShopData = Awaited<ReturnType<typeof import("@/lib/shop.api").getShop>>;
type Modal =
  | { kind: "product"; product?: Product }
  | { kind: "customer"; customer?: Customer }
  | { kind: "stock"; product: Product }
  | { kind: "loan" }
  | { kind: "payment"; loan: Loan }
  | { kind: "delete"; id: string; table: "products" | "customers"; name: string }
  | { kind: "receipt"; loan: Loan }
  | { kind: "cancel"; loan: Loan }
  | { kind: "help" };
function Brand() {
  return (
    <span className="brand">
      <img className="brand-symbol" src="/favicon.svg" alt="" />
      <span>
        Stok
        <small>OMBOR VA SOTUV</small>
      </span>
    </span>
  );
}
function Button({
  children,
  onClick,
  secondary = false,
  disabled = false,
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  secondary?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  return (
    <button
      type={type}
      className={`btn ${secondary ? "btn-secondary" : ""} ${className}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
function DateLabel() {
  const hydrated = useHydrated();
  return (
    <span className="date-label">
      <CalendarDays size={15} />
      {hydrated
        ? `${Number(todayISO().slice(8))} ${["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"][Number(todayISO().slice(5, 7)) - 1]} ${todayISO().slice(0, 4)}`
        : "Bugun"}
    </span>
  );
}

export function PrivateShop({ view }: { view: View }) {
  const search = useSearch({ strict: false });
  const q = search.q ?? "",
    filter = search.filter ?? "all",
    page = Math.max(1, Math.floor(search.page ?? 1)),
    sort = view === "customers" || view === "loans" ? (search.sort ?? "due") : "due";
  const { data } = useSuspenseQuery(shopQuery(view, q, filter, page, sort));
  return <ShopApp view={view} data={data} q={q} filter={filter} page={page} sort={sort} />;
}
export function ShopError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="route-error">
      <CircleAlert />
      <h2>Ma’lumotlar yuklanmadi</h2>
      <p>Internet aloqasini tekshirib, qayta urinib ko‘ring.</p>
      <Button
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Qayta urinish
      </Button>
      <Link to="/auth">Hisobga kirish</Link>
    </div>
  );
}
function ShopApp({
  view,
  data,
  q = "",
  filter = "all",
  page = 1,
  sort = "due",
}: {
  view: View;
  data: ShopData | null;
  q?: string;
  filter?: string;
  page?: number;
  sort?: string;
}) {
  const [mobile, setMobile] = useState(false),
    [modal, setModal] = useState<Modal | null>(null),
    [notice, setNotice] = useState("");
  const dark = useTheme(data?.settings?.dark),
    setDark = setTheme;
  const navigate = useNavigate(),
    qc = useQueryClient();
  const summary = data?.summary ?? emptySummary;
  // The top bar stays in place; once the page moves it turns compact and glassy. Two thresholds keep it from flickering.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    const update = () => setScrolled((was) => (was ? window.scrollY > 4 : window.scrollY > 24));
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  useEffect(() => {
    if (!data?.settings.autoDark) return;
    const update = () => {
      const hour = Number(
        new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Tashkent",
          hour: "2-digit",
          hourCycle: "h23",
        }).format(new Date()),
      );
      setDark(hour >= 18 || hour < 6);
    };
    update();
    const id = window.setInterval(update, 60000);
    return () => window.clearInterval(id);
  }, [data?.settings.autoDark, setDark]);
  // Fetch the other sections' code shortly after the first screen, so opening one never waits on the network.

  // A seller sells and takes payments; stock, prices, reports and cancelling stay with the owner. The database enforces the same split.
  const owner = (data?.role ?? "owner") === "owner";
  const act = (m: Modal) =>
    !data
      ? void navigate({ to: "/auth" })
      : m.kind === "loan"
        ? void navigate({ to: "/loans" })
        : !owner &&
            (m.kind === "product" ||
              m.kind === "stock" ||
              m.kind === "delete" ||
              m.kind === "cancel")
          ? setNotice("Bu amalni faqat do‘kon egasi bajara oladi")
          : setModal(m);
  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    forgetShop();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };
  const keep = view === "customers" && sort !== "due" ? { sort } : {};
  const changeSearch = (value: string) =>
    void navigate({
      to: paths[view],
      search: { q: value, filter, page: 1, ...keep },
      replace: true,
    });
  const changeSort = (value: string) =>
    void navigate({
      to: paths[view],
      search: { q, filter, page: 1, ...(value === "due" ? {} : { sort: value }) },
      replace: true,
    });
  const primary =
    view === "inventory" ? () => act({ kind: "product" }) : () => act({ kind: "loan" });
  const tools = (
    <div className="toolbar-tools">
      {view === "customers" && (
        <label className="sort-field">
          <ArrowUpDown size={15} />
          <select
            aria-label="Saralash"
            value={sortOptions.some(([id]) => id === sort) ? sort : "due"}
            onChange={(e) => changeSort(e.target.value)}
          >
            {sortOptions.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="search-field">
        <Search size={17} />
        <input
          aria-label="Qidirish"
          placeholder="Nom bo‘yicha qidirish..."
          value={q}
          onChange={(e) => changeSearch(e.target.value)}
        />
        {q && (
          <button aria-label="Qidiruvni tozalash" onClick={() => changeSearch("")}>
            <X size={15} />
          </button>
        )}
      </label>
    </div>
  );
  return (
    <SmsContext.Provider value={!!data?.smsConnected}>
      <div className={`shop-shell ${dark ? "dark" : ""}`}>
        <aside className={`sidebar ${mobile ? "is-open" : ""}`}>
          <Link className="brand-link" to={data ? "/dashboard" : "/"}>
            <Brand />
          </Link>
          <button
            className="mobile-close icon-btn"
            onClick={() => setMobile(false)}
            aria-label="Menyuni yopish"
          >
            <X size={20} />
          </button>
          <p className="nav-caption">BOSHQARUV</p>
          <nav aria-label="Asosiy menyu">
            {(
              [
                "dashboard",
                "inventory",
                "customers",
                "loans",
                ...(owner && data ? ["reports"] : []),
              ] as View[]
            ).map((v) => {
              const Icon = icons[v];
              return (
                <Link
                  key={v}
                  to={paths[v]}
                  onClick={() => setMobile(false)}
                  className={`nav-link ${view === v ? "active" : ""}`}
                >
                  <Icon size={19} />
                  <span>{titles[v]}</span>
                  {v === "loans" && summary.active > 0 && (
                    <span className="nav-badge">{summary.active}</span>
                  )}
                </Link>
              );
            })}
          </nav>
        </aside>
        {mobile && (
          <button
            className="mobile-scrim"
            aria-label="Menyuni yopish"
            onClick={() => setMobile(false)}
          />
        )}
        <div className="main-area">
          <header className={`topbar ${scrolled ? "is-scrolled" : ""}`}>
            <div className="topbar-left">
              <button
                className="menu-btn icon-btn"
                aria-label="Menyuni ochish"
                onClick={() => setMobile(true)}
              >
                <Menu size={22} />
              </button>
            </div>
            <div className="topbar-right">
              {data && (
                <span className="demo-account">
                  <ShieldCheck size={14} /> {data.seller} <b>{owner ? "Do‘kon egasi" : "Admin"}</b>
                </span>
              )}
              <DateLabel />
              <span className="top-divider" />
              <button
                className="icon-btn"
                aria-label={dark ? "Yorug‘ rejim" : "Tungi rejim"}
                onClick={() => setDark(!dark)}
              >
                {dark ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              {data ? (
                <>
                  <Menu_.Root>
                    <Menu_.Trigger
                      className="top-avatar account-trigger"
                      aria-label="Hisob menyusi"
                    >
                      {data.seller.slice(0, 1).toUpperCase()}
                    </Menu_.Trigger>
                    <Menu_.Portal>
                      <Menu_.Content className="account-menu" align="end" sideOffset={8}>
                        <div className="account-menu-head">
                          <strong>
                            {data.seller} · {owner ? "Do‘kon egasi" : "Admin"}
                          </strong>
                          <small>{data.email}</small>
                        </div>
                        {owner && (
                          <Menu_.Item asChild>
                            <Link to="/settings" className="account-menu-item">
                              <Settings size={16} />
                              Sozlamalar
                            </Link>
                          </Menu_.Item>
                        )}
                        <Menu_.Item className="account-menu-item" onSelect={() => void signOut()}>
                          <LogOut size={16} />
                          Chiqish
                        </Menu_.Item>
                      </Menu_.Content>
                    </Menu_.Portal>
                  </Menu_.Root>
                </>
              ) : (
                <Link to="/auth" className="sign-in">
                  Kirish <ArrowUpRight size={14} />
                </Link>
              )}
            </div>
          </header>
          <main
            className={`content ${view === "dashboard" ? "dashboard-content" : view === "customers" ? "customers-content" : ""}`}
          >
            <div className={`page-heading ${view === "settings" ? "settings-page-heading" : ""}`}>
              <div>
                <h1>{titles[view]}</h1>
                {view !== "settings" && <p>{descriptions[view]}</p>}
              </div>
              {view !== "settings" &&
                view !== "customers" &&
                view !== "loans" &&
                view !== "reports" &&
                (view !== "inventory" || owner) && (
                  <Button onClick={primary}>
                    <Plus size={17} />
                    {view === "inventory" ? "Mahsulot qo‘shish" : "Yangi sotuv"}
                  </Button>
                )}
            </div>
            {view === "dashboard" ? (
              <Dashboard
                summary={summary}
                loans={data?.loans ?? []}
                onAct={act}
                signedIn={!!data}
                owner={owner}
              />
            ) : view === "loans" ? (
              <SaleForm
                settings={data?.settings ?? null}
                smsConnected={!!data?.smsConnected}
                onDone={setNotice}
              />
            ) : view === "reports" ? (
              owner ? (
                <ReportsPanel shop={data?.settings?.name ?? "Stok"} />
              ) : (
                <OwnerOnly />
              )
            ) : view === "settings" ? (
              owner ? (
                <SettingsWorkspace
                  settings={data?.settings ?? null}
                  account={{ name: data?.seller ?? "", email: data?.email ?? "" }}
                  dark={dark}
                  onDone={(text) => {
                    void qc.invalidateQueries({ queryKey: ["shop"] });
                    setNotice(text);
                  }}
                />
              ) : (
                <OwnerOnly />
              )
            ) : (
              <>
                <Stats summary={summary} view={view} owner={owner} />
                <section className="panel list-panel">
                  {view === "customers" ? (
                    <div className="x-tabs">
                      <nav aria-label="Mijozlar filtri">
                        {(
                          [
                            ["all", "Barchasi"],
                            ["overdue", "Kechikkan"],
                          ] as const
                        ).map(([id, label]) => (
                          <Link
                            key={id}
                            to={paths[view]}
                            search={{ q, filter: id, page: 1, ...keep }}
                            className={`x-tab ${filter === id ? "selected" : ""}`}
                          >
                            {label}
                            {id === "overdue"
                              ? ` (${data?.overdueCustomers ?? 0})`
                              : filter === "all" && !q
                                ? ` (${data?.count ?? 0})`
                                : ""}
                          </Link>
                        ))}
                      </nav>
                      {tools}
                    </div>
                  ) : (
                    <>
                      <div className="list-toolbar">
                        <div>
                          <h2>
                            {view === "inventory" ? "Barcha mahsulotlar" : "Mijozlar va xaridlar"}{" "}
                            <span className="count">{data?.count ?? 0}</span>
                          </h2>
                        </div>
                        {tools}
                      </div>
                      {view === "inventory" && (
                        <div className="filter-row">
                          {(view === "inventory"
                            ? [
                                ["all", "Barchasi"],
                                ["low", "Kam qolgan"],
                                ["empty", "Tugagan"],
                              ]
                            : [
                                ["all", "Barchasi"],
                                ["overdue", "Kechikkan"],
                              ]
                          ).map(([id, label]) => (
                            <Link
                              key={id}
                              to={paths[view]}
                              search={{ q, filter: id ?? "all", page: 1 }}
                              className={`filter-tab ${filter === id ? "selected" : ""}`}
                            >
                              {label}
                            </Link>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                  <DataTable view={view} data={data} act={act} owner={owner} />
                  {(data?.count ?? 0) === 0 && (
                    <Empty
                      icon={view === "inventory" ? <Package /> : <Users />}
                      title={
                        q || filter !== "all"
                          ? "Hech narsa topilmadi"
                          : view === "inventory"
                            ? "Omboringiz hali bo‘sh"
                            : "Hozircha mijozlar yo‘q"
                      }
                      description={
                        q || filter !== "all"
                          ? "Qidiruv yoki filtrni o‘zgartirib ko‘ring."
                          : view === "customers"
                            ? "Sotuv vaqtida mijoz va xaridi avtomatik shu yerga qo‘shiladi."
                            : "Birinchi yozuvni qo‘shib, ishni boshlang."
                      }
                    >
                      {view !== "customers" && !q && filter === "all" && owner && (
                        <Button secondary onClick={primary}>
                          <Plus size={16} />{" "}
                          {view === "inventory" ? "Mahsulot qo‘shish" : "Yangi sotuv"}
                        </Button>
                      )}
                    </Empty>
                  )}
                  <div className="table-footer">
                    <span>
                      {data?.count ?? 0} ta yozuv
                      {(data?.count ?? 0) > 0 &&
                        ` · ${Math.min((page - 1) * 12 + 1, data?.count ?? 0)}–${Math.min(page * 12, data?.count ?? 0)}`}
                    </span>
                    <div>
                      <Link
                        className={`pagination-btn ${page === 1 ? "disabled" : ""}`}
                        disabled={page === 1}
                        to={paths[view]}
                        search={{ q, filter, page: page - 1, ...keep }}
                        aria-label="Oldingi sahifa"
                      >
                        <ChevronLeft size={16} />
                      </Link>
                      <span>{page}</span>
                      <Link
                        className={`pagination-btn ${page * 12 >= (data?.count ?? 0) ? "disabled" : ""}`}
                        disabled={page * 12 >= (data?.count ?? 0)}
                        to={paths[view]}
                        search={{ q, filter, page: page + 1, ...keep }}
                        aria-label="Keyingi sahifa"
                      >
                        <ChevronRight size={16} />
                      </Link>
                    </div>
                  </div>
                </section>
              </>
            )}
          </main>
        </div>
        {modal?.kind === "receipt" ? (
          <ModalFrame
            title="Sotuv cheki"
            description="Saqlangan sotuv ma’lumotlari"
            onClose={() => setModal(null)}
          >
            <Receipt sale={modal.loan} settings={data?.settings ?? null} />
          </ModalFrame>
        ) : (
          modal && (
            <ShopModal
              modal={modal}
              onClose={() => setModal(null)}
              onDone={(text) => {
                setModal(null);
                setNotice(text);
                void qc.invalidateQueries({ queryKey: ["shop"] });
                void qc.invalidateQueries({ queryKey: ["shop-options"] });
                void qc.invalidateQueries({ queryKey: ["report"] });
              }}
            />
          )
        )}
        {notice && (
          <div className="toast" role="status" key={notice}>
            <CheckCircle2 size={18} />
            {notice}
          </div>
        )}
      </div>
    </SmsContext.Provider>
  );
}
function OwnerOnly() {
  return (
    <section className="panel owner-only">
      <ShieldCheck size={26} />
      <h2>Bu bo‘lim faqat do‘kon egasi uchun</h2>
      <p>Siz sotuvchi sifatida kirgansiz: sotuv qilishingiz va to‘lov qabul qilishingiz mumkin.</p>
      <Link className="btn" to="/loans">
        Sotuvga o‘tish
      </Link>
    </section>
  );
}
function Stats({
  summary: s,
  view = "dashboard",
  owner = true,
}: {
  summary: Summary;
  view?: View;
  owner?: boolean;
}) {
  const stock = {
    label: "Ombordagi tovarlar",
    value: `${s.units} dona`,
    detail: `${s.products} turdagi mahsulot`,
    tone: "",
  };
  const cells =
    view === "inventory"
      ? [
          ...(owner
            ? [
                {
                  label: "Ombor qiymati",
                  value: money(s.inventory_value),
                  detail: "Kelgan narxi bo‘yicha",
                  tone: "",
                },
              ]
            : []),
          stock,
          {
            label: "Kam qolgan",
            value: `${s.low_stock} ta`,
            detail: s.low_stock > 0 ? "To‘ldirish kerak" : "Kam qolgani yo‘q",
            tone: s.low_stock > 0 ? "warn" : "",
          },
        ]
      : [
          {
            label: "Bugungi tushum",
            value: money(s.today_total),
            detail: `${s.today_count} ta to‘lov qabul qilindi`,
            tone: "",
          },
          {
            label: "Faol nasiyalar",
            value: `${s.active} ta faol`,
            detail: `${money(s.debt)} jami`,
            tone: "",
          },
          {
            label: "Muddati o‘tgan",
            value: money(s.overdue_amount),
            detail: `${s.overdue} ta to‘lov kutilmoqda`,
            tone: s.overdue > 0 ? "warn" : "",
          },
          ...(view !== "customers" ? [stock] : []),
        ];
  return (
    <div className={`stat-strip cols-${cells.length}`}>
      {cells.map((c) => (
        <article className="stat-cell" key={c.label}>
          <span>{c.label}</span>
          <strong>{c.value}</strong>
          <small className={c.tone}>{c.detail}</small>
        </article>
      ))}
    </div>
  );
}
function Dashboard({
  summary: s,
  loans,
  onAct,
  signedIn,
  owner,
}: {
  summary: Summary;
  loans: Loan[];
  onAct: (m: Modal) => void;
  signedIn: boolean;
  owner: boolean;
}) {
  const total = s.daily.reduce((n, d) => n + d.amount, 0);
  return (
    <>
      <Stats summary={s} />
      {owner && signedIn && s.profit_today != null && s.profit_month != null && (
        <section className="profit-inline" aria-label="Sof foyda">
          <div>
            <span>Bugungi sof foyda</span>
            <strong>{money(s.profit_today)}</strong>
          </div>
          <div>
            <span>Shu oydagi sof foyda</span>
            <strong>{money(s.profit_month)}</strong>
          </div>
          <Link className="text-link" to="/reports">
            Batafsil hisobot <ArrowRight size={15} />
          </Link>
        </section>
      )}
      {s.products === 0 && s.customers === 0 && (
        <section className="start-card">
          <div className="start-intro">
            <span className="start-icon">
              <Store size={22} />
            </span>
            <div>
              <h2>Yangi boshlanish. Tartibli boshqaruv.</h2>
              <p>Do‘koningizni ikki oddiy qadamda ishga tayyorlang.</p>
            </div>
            <span className="setup-badge">Boshlash</span>
          </div>
          <div className="steps">
            {[
              {
                n: "01",
                title: "Mahsulot qo‘shing",
                desc: "Omboringizni shakllantiring",
                kind: "product",
              },
              { n: "02", title: "Sotuv yarating", desc: "Mijoz avtomatik saqlanadi", kind: "loan" },
            ].map((step) => (
              <button
                key={step.n}
                onClick={() => onAct({ kind: step.kind as "product" | "customer" | "loan" })}
              >
                <span className="step-number">{step.n}</span>
                <span>
                  <strong>{step.title}</strong>
                  <small>{step.desc}</small>
                </span>
                <ArrowUpRight size={17} />
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="panel revenue-panel" aria-label="Tushumlar dinamikasi">
        <div className="revenue-heading">
          <div>
            <span className="section-kicker">
              <TrendingUp size={15} /> SAVDO KO‘RSATKICHLARI
            </span>
            <h2>Tushumlar dinamikasi</h2>
            <p>Oxirgi 7 kundagi qabul qilingan to‘lovlar</p>
          </div>
          <span className="period">
            <CalendarDays size={14} /> Oxirgi 7 kun
          </span>
        </div>
        <div className="revenue-total">
          <strong>{money(total)}</strong>
          <span>
            <i /> Jami tushum · UZS
          </span>
        </div>
        <div className="revenue-chart" aria-label="Tushumlar grafigi">
          {s.daily.length === 0 ? (
            <Empty
              icon={<Landmark />}
              title="Birinchi tushumingizni kutmoqdamiz"
              description="To‘lovlar qabul qilingach, grafik shu yerda paydo bo‘ladi."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={s.daily} margin={{ top: 20, right: 16, bottom: 8, left: 0 }}>
                <defs>
                  <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 6" />
                <XAxis
                  dataKey="payment_day"
                  tickFormatter={(v) => String(v).slice(5).split("-").reverse().join(".")}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                  tickMargin={14}
                />
                <YAxis
                  tickFormatter={(v) => `${Number(v) / 1000000} mln`}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                  width={55}
                />
                <Tooltip
                  formatter={(v) => [money(Number(v)), "Tushum"]}
                  labelFormatter={(v) => String(v).split("-").reverse().join(".")}
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    color: "var(--foreground)",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke="var(--primary)"
                  strokeWidth={3}
                  fill="url(#revenue-fill)"
                  dot={{ r: 4, fill: "var(--card)", strokeWidth: 2 }}
                  activeDot={{ r: 6 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>
      <section className="panel due-panel">
        <div className="panel-heading">
          <div>
            <h2>
              Kechikkan to‘lovlar <span className="count">{s.overdue}</span>
            </h2>
            <p>Muddati o‘tgan nasiyalar</p>
          </div>
          <Link className="text-link" to="/loans">
            Barchasini ko‘rish <ArrowRight size={15} />
          </Link>
        </div>
        <div className="table-wrap">
          <table className="card-table table-loans">
            <thead>
              <tr>
                <th>Mijoz</th>
                <th>Mahsulot</th>
                <th>Qolgan qarz</th>
                <th>To‘lov sanasi</th>
                <th>SMS holati</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loans.map((l) => (
                <LoanRow
                  key={l.id}
                  loan={l}
                  sms
                  onPay={() => onAct({ kind: "payment", loan: l })}
                />
              ))}
            </tbody>
          </table>
        </div>
        {!loans.length && (
          <Empty
            icon={<CheckCircle2 />}
            title={s.active ? "Kechikkan to‘lovlar yo‘q" : "Hozircha to‘lovlar kutilmayapti"}
            description={
              s.active
                ? "Barcha nasiya to‘lovlari reja bo‘yicha."
                : "Birinchi nasiya yaratilgach, to‘lovlar shu yerda ko‘rinadi."
            }
          />
        )}
      </section>
    </>
  );
}
function Empty({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}
function LoanRow({
  loan: l,
  onPay,
  sms = false,
}: {
  loan: Loan;
  onPay: () => void;
  sms?: boolean;
}) {
  const hydrated = useHydrated(),
    status = loanStatus(l, hydrated ? todayISO() : "");
  return (
    <tr>
      <td>
        <strong>{l.customers?.name ?? "Mijoz"}</strong>
        <small>{l.customers?.phone}</small>
      </td>
      <td>
        {l.product_name}
        <small>{l.quantity} dona</small>
      </td>
      <td>
        <strong>{money(l.total - l.paid)}</strong>
      </td>
      <td>{l.due_date}</td>
      <td>
        {sms ? (
          <SmsStatus loan={l} />
        ) : (
          <span
            className={`status ${status === "Kechikkan" ? "status-warning" : status === "Yopilgan" ? "status-done" : ""}`}
          >
            {status}
          </span>
        )}
      </td>
      <td>
        <Button secondary disabled={l.paid === l.total} onClick={onPay}>
          To‘lov
        </Button>
      </td>
    </tr>
  );
}
function DataTable({
  view,
  data,
  act,
  owner,
}: {
  view: View;
  data: ShopData | null;
  act: (m: Modal) => void;
  owner: boolean;
}) {
  if (view === "customers")
    return <CustomerTable customers={data?.customers ?? []} act={act} owner={owner} />;
  if (view === "inventory")
    return <InventoryTable products={data?.products ?? []} act={act} owner={owner} />;
  return (
    <div className="table-wrap">
      <table className={`card-table table-${view}`}>
        <thead>
          <tr>
            {(view === "loans"
              ? ["Mijoz", "Mahsulot", "Qolgan qarz", "To‘lov sanasi", "Holati", "Amal"]
              : []
            ).map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {view === "loans" &&
            data?.loans.map((l) => (
              <LoanRow key={l.id} loan={l} onPay={() => act({ kind: "payment", loan: l })} />
            ))}
        </tbody>
      </table>
    </div>
  );
}
function SmsStatus({ loan: l }: { loan: Loan }) {
  const connected = useContext(SmsContext),
    qc = useQueryClient(),
    send = useStartFn(sendSmsReminder);
  const m = useMutation({
    mutationFn: async () => {
      const r = await send({ data: { loanId: l.id } });
      if (!r.ok) throw new Error(r.error);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["shop"] }),
  });
  // Only three states are shown: Yuborildi, Yuborilmadi, Kutilmoqda. Same width for all, so the row never shifts.
  if (l.cancelled_at || l.paid >= l.total)
    return (
      <span className="sms-pill sms-none" aria-label="SMS kerak emas">
        —
      </span>
    );
  const last = l.sms_log,
    sent = !m.isError && last?.status === "accepted",
    failed = m.isError || last?.status === "failed";
  const label = sent ? "Yuborildi" : failed ? "Yuborilmadi" : "Kutilmoqda",
    tone = sent ? "sms-sent" : failed ? "sms-failed" : "sms-wait";
  if (connected && !sent)
    return (
      <button
        type="button"
        className={`sms-pill sms-send ${tone}`}
        disabled={m.isPending}
        title={m.isError ? m.error.message : (last?.error ?? "Hozir yuborish")}
        onClick={() => m.mutate()}
      >
        <MessageSquare size={13} />
        {label}
      </button>
    );
  return (
    <span
      className={`sms-pill ${tone}`}
      title={last?.error ?? (connected ? "" : "SMS xizmati ulanmagan")}
    >
      <MessageSquare size={13} />
      {label}
    </span>
  );
}
function RowMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Menu_.Root>
      <Menu_.Trigger className="x-more" aria-label={label}>
        <MoreHorizontal size={17} />
      </Menu_.Trigger>
      <Menu_.Portal>
        <Menu_.Content className="account-menu row-menu" align="end" sideOffset={6}>
          {children}
        </Menu_.Content>
      </Menu_.Portal>
    </Menu_.Root>
  );
}
const shortDate = (iso: string) => iso.slice(0, 10).split("-").reverse().join(".");
function InventoryTable({
  products,
  act,
  owner,
}: {
  products: Product[];
  act: (m: Modal) => void;
  owner: boolean;
}) {
  return (
    <div className="x-wrap">
      <table className="x-table x-inventory">
        <thead>
          <tr>
            {[
              "Nomi",
              "SKU",
              "Kategoriya",
              "Kirim narxi",
              "Sotish narxi",
              "Qoldiq",
              "Qo‘shilgan",
            ].map((h) => (
              <th key={h}>{h}</th>
            ))}
            {owner && <th className="x-right">Amallar</th>}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => {
            return (
              <tr key={p.id}>
                <td>
                  <strong>{p.name}</strong>
                </td>
                <td>{p.sku}</td>
                <td>{p.category || "—"}</td>
                <td>{owner ? money(p.cost) : "—"}</td>
                <td>{money(p.price)}</td>
                <td>{p.stock} dona</td>
                <td>{shortDate(p.created_at)}</td>
                {owner && (
                  <td>
                    <div className="x-actions">
                      <button
                        className="x-btn"
                        aria-label={`${p.name}: kirim`}
                        onClick={() => act({ kind: "stock", product: p })}
                      >
                        To‘ldirish
                      </button>
                      <RowMenu label={`${p.name}: boshqa amallar`}>
                        <Menu_.Item
                          className="account-menu-item"
                          onSelect={() => act({ kind: "product", product: p })}
                        >
                          <Pencil size={15} />
                          Tahrirlash
                        </Menu_.Item>
                        <Menu_.Item
                          className="account-menu-item row-menu-danger"
                          onSelect={() =>
                            act({ kind: "delete", id: p.id, table: "products", name: p.name })
                          }
                        >
                          <Trash2 size={15} />
                          O‘chirish
                        </Menu_.Item>
                      </RowMenu>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
function CustomerTable({
  customers,
  act,
  owner,
}: {
  customers: CustomerSummary[];
  act: (m: Modal) => void;
  owner: boolean;
}) {
  const today = todayISO(),
    [open, setOpen] = useState<string | null>(null),
    toggle = (id: string) => setOpen((o) => (o === id ? null : id));
  return (
    <div className="x-wrap">
      <table className="x-table x-customers">
        <thead>
          <tr>
            {["Mijoz", "Telefon", "Jami xarid", "Qoldiq qarz", "Status"].map((h) => (
              <th key={h}>{h}</th>
            ))}
            <th className="x-right">Amallar</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((c) => {
            const next = c.sales
                .filter((l) => !l.cancelled_at && l.paid < l.total)
                .sort((a, b) => a.due_date.localeCompare(b.due_date))[0],
              info = c.debt > 0 && c.next_due ? dueInfo(c.debt, 0, c.next_due, today) : null,
              tone =
                c.sales_count === 0
                  ? "off"
                  : c.debt <= 0
                    ? "ok"
                    : c.overdue_amount > 0
                      ? "late"
                      : "debt",
              expanded = open === c.id;
            return (
              <Fragment key={c.id}>
                <tr>
                  <td>
                    <div className="x-person">
                      <span className="x-avatar">
                        {c.name
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")}
                      </span>
                      <div>
                        <strong>{c.name}</strong>
                        {c.address && <small>{c.address}</small>}
                      </div>
                    </div>
                  </td>
                  <td>
                    <a href={`tel:${c.phone}`}>{c.phone}</a>
                  </td>
                  <td>
                    {money(c.total)} <span className="x-muted">({c.sales_count} ta xarid)</span>
                  </td>
                  <td>{money(c.debt)}</td>
                  <td>
                    <span className={`pill pill-${tone}`}>
                      {tone === "off"
                        ? "Xarid yo‘q"
                        : tone === "ok"
                          ? "To‘langan"
                          : tone === "late"
                            ? "Kechikkan"
                            : "Faol qarz"}
                    </span>
                    {info && c.next_due && (
                      <small>
                        {info.label} · {shortDate(c.next_due)}
                      </small>
                    )}
                  </td>
                  <td>
                    <div className="x-actions">
                      {next && (
                        <button
                          className="x-btn x-btn-pay"
                          onClick={() => act({ kind: "payment", loan: next })}
                        >
                          To‘lash
                        </button>
                      )}
                      {next && <SmsStatus loan={next} />}
                      <RowMenu label={`${c.name}: boshqa amallar`}>
                        <Menu_.Item className="account-menu-item" onSelect={() => toggle(c.id)}>
                          <OpenArrow size={15} />
                          {expanded ? "Xaridlarni yopish" : "Xaridlarni ko‘rish"}
                        </Menu_.Item>
                      </RowMenu>
                    </div>
                  </td>
                </tr>
                {expanded && (
                  <tr className="x-sales-row">
                    <td colSpan={6}>
                      {c.sales.length === 0 ? (
                        <p className="x-muted">Bu mijozda hali xarid yo‘q.</p>
                      ) : (
                        <table className="x-table x-sales">
                          <thead>
                            <tr>
                              {["Xarid", "Sana", "Jami", "To‘langan", "Holati"].map((h) => (
                                <th key={h}>{h}</th>
                              ))}
                              <th className="x-right">Amallar</th>
                            </tr>
                          </thead>
                          <tbody>
                            {c.sales.map((l) => {
                              const gone = !!l.cancelled_at,
                                sale = dueInfo(l.total, l.paid, l.due_date, today),
                                st = gone
                                  ? "off"
                                  : sale.level === "done"
                                    ? "ok"
                                    : sale.level === "late"
                                      ? "late"
                                      : "debt";
                              return (
                                <tr key={l.id} className={gone ? "x-dim" : ""}>
                                  <td>
                                    <strong>{l.product_name}</strong>
                                    <small>{l.quantity} dona</small>
                                  </td>
                                  <td>{shortDate(l.created_at)}</td>
                                  <td>{money(l.total)}</td>
                                  <td>{money(l.paid)}</td>
                                  <td>
                                    <span className={`pill pill-${st}`}>
                                      {st === "off"
                                        ? "Bekor qilingan"
                                        : st === "ok"
                                          ? "To‘langan"
                                          : st === "late"
                                            ? "Kechikkan"
                                            : "Faol qarz"}
                                    </span>
                                    {(st === "late" || st === "debt") && (
                                      <small>
                                        {sale.label} · {shortDate(l.due_date)}
                                      </small>
                                    )}
                                  </td>
                                  <td>
                                    <div className="x-actions">
                                      {!gone && l.paid < l.total && (
                                        <button
                                          className="x-btn x-btn-pay"
                                          onClick={() => act({ kind: "payment", loan: l })}
                                        >
                                          To‘lash
                                        </button>
                                      )}
                                      <RowMenu label={`${l.product_name}: boshqa amallar`}>
                                        <Menu_.Item
                                          className="account-menu-item"
                                          onSelect={() => act({ kind: "receipt", loan: l })}
                                        >
                                          <OpenArrow size={15} />
                                          Chek
                                        </Menu_.Item>
                                        {owner && !gone && (
                                          <Menu_.Item
                                            className="account-menu-item row-menu-danger"
                                            onSelect={() => act({ kind: "cancel", loan: l })}
                                          >
                                            <X size={15} />
                                            Bekor qilish
                                          </Menu_.Item>
                                        )}
                                      </RowMenu>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
function ModalFrame({
  title,
  description,
  children,
  onClose,
  wide,
}: {
  title: string;
  description: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className={`dialog-content ${wide ? "dialog-wide" : ""}`}>
          <div className="dialog-head">
            <div>
              <Dialog.Title>{title}</Dialog.Title>
              <Dialog.Description>{description}</Dialog.Description>
            </div>
            <Dialog.Close className="icon-btn" aria-label="Oynani yopish">
              <X size={20} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function Field({
  label,
  name,
  type = "text",
  value,
  defaultValue,
  min,
  max,
  required = true,
  onChange,
}: {
  label: string;
  name?: string;
  type?: string;
  value?: string | number;
  defaultValue?: string | number;
  min?: number;
  max?: number;
  required?: boolean;
  onChange?: (value: string) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        name={name}
        type={type}
        {...(value !== undefined ? { value } : {})}
        {...(defaultValue !== undefined ? { defaultValue } : {})}
        min={min}
        max={max}
        required={required}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      />
    </label>
  );
}
function ShopModal({
  modal: m,
  onClose,
  onDone,
}: {
  modal: Modal;
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const productFn = useServerFn(saveProduct),
    customerFn = useServerFn(saveCustomer),
    stockFn = useServerFn(receiveStock),
    payFn = useServerFn(receivePayment),
    deleteFn = useServerFn(deleteItem),
    cancelFn = useServerFn(cancelSale);
  const [amount, setAmount] = useState(() => {
    if (m.kind !== "payment") return "";
    const next = paymentSplit(m.loan.sale_installments ?? [], 0).find((i) => i.paid < i.amount);
    return String(next ? next.amount - next.paid : m.loan.total - m.loan.paid);
  });
  const mutation = useMutation({
    mutationFn: async (form: FormData) => {
      const text = (key: string) => String(form.get(key) ?? "").trim(),
        num = (key: string) => Number(form.get(key));
      if (m.kind === "product")
        return productFn({
          data: {
            ...(m.product ? { id: m.product.id } : {}),
            name: text("name"),
            sku: text("sku"),
            category: text("category"),
            cost: num("cost"),
            price: num("price"),
            stock: m.product?.stock ?? num("stock"),
          },
        });
      if (m.kind === "customer")
        return customerFn({
          data: {
            ...(m.customer ? { id: m.customer.id } : {}),
            name: text("name"),
            phone: text("phone"),
            address: text("address"),
          },
        });
      if (m.kind === "stock")
        return stockFn({ data: { id: m.product.id, quantity: num("quantity") } });
      if (m.kind === "payment") {
        validatePayment(m.loan.total, m.loan.paid, Number(amount));
        return payFn({
          data: {
            loanId: m.loan.id,
            amount: Number(amount),
            method: text("method") as "Naqd" | "Karta" | "Bank o‘tkazmasi",
            note: text("note") || paymentMonths(m.loan.sale_installments ?? [], Number(amount)),
          },
        });
      }
      if (m.kind === "delete") return deleteFn({ data: { kind: m.table, id: m.id } });
      if (m.kind === "cancel") return cancelFn({ data: { id: m.loan.id } });
      return null;
    },
    onSuccess: () =>
      onDone(
        m.kind === "cancel"
          ? "Sotuv bekor qilindi. Tovar omborga qaytdi."
          : m.kind === "delete"
            ? "Yozuv o‘chirildi"
            : m.kind === "payment"
              ? "To‘lov qabul qilindi"
              : "Ma’lumotlar saqlandi",
      ),
  });
  const title =
    m.kind === "product"
      ? m.product
        ? "Mahsulotni tahrirlash"
        : "Mahsulot qo‘shish"
      : m.kind === "customer"
        ? m.customer
          ? "Mijozni tahrirlash"
          : "Mijoz qo‘shish"
        : m.kind === "stock"
          ? "Tovar kirimi"
          : m.kind === "payment"
            ? "To‘lov qabul qilish"
            : m.kind === "help"
              ? "Qisqa qo‘llanma"
              : m.kind === "cancel"
                ? "Sotuvni bekor qilish"
                : "Yozuvni o‘chirish";
  return (
    <ModalFrame
      title={title}
      description={
        m.kind === "delete" || m.kind === "cancel"
          ? "Bu amalni ortga qaytarib bo‘lmaydi."
          : "Ma’lumotlarni diqqat bilan kiriting."
      }
      onClose={onClose}
      wide={m.kind === "payment"}
    >
      {m.kind === "help" ? (
        <div className="guide">
          <p>
            <b>1. Ombor.</b> Mahsulot nomi, artikul, narx va qoldiqni kiriting. Tovar kelganda «+»
            orqali kirim qiling.
          </p>
          <p>
            <b>2. Sotuv.</b> Mijoz ismi, telefoni va manzilini kiriting. Naqd yoki nasiya turini
            tanlang; mijoz avtomatik saqlanadi.
          </p>
          <p>
            <b>3. Mijozlar.</b> Xaridlar, oylik muddatlar, qarz va chek shu yerda ko‘rinadi.
          </p>
          <p>
            <b>4. To‘lovlar.</b> Nasiya yonidagi «To‘lov» tugmasidan foydalaning. Qarzdorlik
            avtomatik kamayadi.
          </p>
          <p className="form-note">
            <ShieldCheck size={16} />
            Ma’lumotlar hisobingizga bog‘lanadi. SMS eslatmalar Sozlamalar → SMS xabarnoma bo‘limida
            yoqiladi.
          </p>
          <Button onClick={onClose}>
            Tushunarli <Check size={16} />
          </Button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate(new FormData(e.currentTarget));
          }}
        >
          <div className="dialog-body">
            {m.kind === "product" && (
              <>
                <Field label="Mahsulot nomi" name="name" defaultValue={m.product?.name ?? ""} />
                <div className="form-grid">
                  <Field label="Artikul" name="sku" defaultValue={m.product?.sku ?? ""} />
                  <Field
                    label="Kategoriya"
                    name="category"
                    required={false}
                    defaultValue={m.product?.category ?? ""}
                  />
                  <Field
                    label="Kelgan narxi (so‘m)"
                    name="cost"
                    type="number"
                    min={0}
                    defaultValue={m.product?.cost ?? ""}
                  />
                  <Field
                    label="Sotish narxi (so‘m)"
                    name="price"
                    type="number"
                    min={1}
                    defaultValue={m.product?.price ?? ""}
                  />
                  {!m.product && (
                    <Field
                      label="Boshlang‘ich qoldiq (dona)"
                      name="stock"
                      type="number"
                      min={0}
                      defaultValue={0}
                    />
                  )}
                </div>
                {m.product && (
                  <p className="form-note">
                    Qoldiqni o‘zgartirish uchun tovar kirimidan foydalaning.
                  </p>
                )}
              </>
            )}
            {m.kind === "customer" && (
              <>
                <Field label="Ism va familiya" name="name" defaultValue={m.customer?.name ?? ""} />
                <Field
                  label="Telefon raqami"
                  name="phone"
                  type="tel"
                  defaultValue={m.customer?.phone ?? ""}
                />
                <Field
                  label="Manzil"
                  name="address"
                  required={false}
                  defaultValue={m.customer?.address ?? ""}
                />
              </>
            )}
            {m.kind === "stock" && (
              <>
                <div className="form-summary">
                  <strong>{m.product.name}</strong>
                  <span>Joriy qoldiq: {m.product.stock} dona</span>
                </div>
                <Field
                  label="Kelgan mahsulot soni"
                  name="quantity"
                  type="number"
                  min={1}
                  defaultValue={1}
                />
              </>
            )}
            {m.kind === "payment" && (
              <>
                <div className="form-summary pay-summary">
                  <strong>{m.loan.customers?.name}</strong>
                  <span>{m.loan.product_name}</span>
                  <b>Jami qolgan qarz: {money(m.loan.total - m.loan.paid)}</b>
                </div>
                <PaymentPlan loan={m.loan} amount={amount} onAmount={setAmount}>
                  <Field
                    label="To‘lov summasi (so‘m)"
                    name="amount"
                    type="number"
                    value={amount}
                    onChange={setAmount}
                    min={1}
                    max={m.loan.total - m.loan.paid}
                  />
                  <label className="field">
                    <span>To‘lov turi</span>
                    <select name="method">
                      <option>Naqd</option>
                      <option>Karta</option>
                      <option>Bank o‘tkazmasi</option>
                    </select>
                  </label>
                  <Field label="Izoh" name="note" required={false} />
                </PaymentPlan>
              </>
            )}
            {m.kind === "cancel" && (
              <>
                <div className="form-summary">
                  <strong>{m.loan.customers?.name}</strong>
                  <span>
                    {m.loan.product_name} · {m.loan.quantity} dona
                  </span>
                  <b>Jami: {money(m.loan.total)}</b>
                </div>
                <p className="delete-copy">
                  Sotuv bekor qilinadi: <b>{m.loan.quantity} dona tovar omborga qaytadi</b>, qolgan
                  qarz o‘chadi va bu sotuv foyda hisobidan chiqadi.
                </p>
                <p className="delete-copy">
                  {m.loan.paid > 0 ? (
                    <>
                      Mijozga <b>{money(m.loan.paid)}</b> qaytarishingiz kerak — bu summa
                      qaytarilgan deb yoziladi.
                    </>
                  ) : (
                    "Mijoz hali pul to‘lamagan, qaytariladigan summa yo‘q."
                  )}
                </p>
              </>
            )}
            {m.kind === "delete" && (
              <p className="delete-copy">
                <b>{m.name}</b> yozuvi o‘chirilsinmi? Nasiyaga bog‘langan yozuvlar o‘chirilmaydi.
              </p>
            )}
            {mutation.isError && (
              <p className="form-error" role="alert">
                {mutation.error.message.startsWith("[")
                  ? "Kiritilgan ma’lumotlarni tekshiring."
                  : mutation.error.message}
              </p>
            )}
          </div>
          <div className="dialog-footer">
            <Button secondary onClick={onClose}>
              {m.kind === "cancel" ? "Yopish" : "Bekor qilish"}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending
                ? "Saqlanmoqda..."
                : m.kind === "cancel"
                  ? "Sotuvni bekor qilish"
                  : m.kind === "delete"
                    ? "O‘chirish"
                    : m.kind === "payment"
                      ? "To‘lovni tasdiqlash"
                      : "Saqlash"}
              <Check size={16} />
            </Button>
          </div>
        </form>
      )}
    </ModalFrame>
  );
}
