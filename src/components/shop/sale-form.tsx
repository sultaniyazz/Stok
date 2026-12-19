import { useState, useRef } from "react";
import { useShopFn as useServerFn } from "@/lib/shop.api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Gift, Printer, ReceiptText, ShoppingBag, ShoppingCart, Trash2 } from "lucide-react";
import { createSale, findOptions } from "@/lib/shop.api";
import {
  money,
  saleDateTime,
  todayISO,
  validateLoan,
  type Loan,
  type Product,
  type ShopSettings,
} from "@/lib/shop";
import {
  cartName,
  cartTotal,
  installmentPlan,
  isBonus,
  priceChange,
  saleSchema,
} from "@/lib/sales";

export function Receipt({ sale, settings }: { sale: Loan; settings: ShopSettings | null }) {
  const ref = useRef<HTMLDivElement>(null),
    change = priceChange(sale.list_price, sale.unit_price, sale.quantity),
    items = sale.sale_items ?? [],
    when = saleDateTime(sale.created_at),
    onlyBonus =
      items.length === 1
        ? isBonus(items[0]?.unit_price)
        : items.length === 0 && isBonus(sale.unit_price) && !!sale.product_name;
  const print = () => {
    const popup = window.open("", "_blank", "width=520,height=750");
    if (!popup) return;
    popup.document.title = "Sotuv cheki";
    const style = popup.document.createElement("style");
    style.textContent =
      "body{font:14px Arial;color:#172e28;padding:24px}h2{font-size:22px}small{display:block;margin:8px 0}dl>div{display:flex;justify-content:space-between;gap:24px;padding:10px 0;border-bottom:1px dashed #ccc}dt,dd{margin:0}table{width:100%;font-size:12px;text-align:left}td,th{padding:8px 0}.receipt-cancelled{font-weight:700;border:1px solid #999;padding:8px;margin:8px 0}.receipt-bonus-tag{display:inline-block;margin-left:6px;padding:1px 6px;border:1px solid #172e28;border-radius:9px;font-size:11px;font-weight:700}.receipt-item span{display:block;font-size:11px}";
    popup.document.head.append(style);
    const clone = ref.current?.cloneNode(true);
    if (clone) popup.document.body.append(clone);
    popup.focus();
    popup.print();
  };
  return (
    <aside className="receipt-card">
      <div className="receipt-top">
        <ReceiptText size={19} />
        <span>SOTUV CHEKI</span>
      </div>
      <div ref={ref}>
        <h2>{settings?.name ?? "DO‘KON B2"}</h2>
        {settings?.phone && <small>{settings.phone}</small>}
        {settings?.address && <small>{settings.address}</small>}
        <small>
          {sale.id
            ? `№ ${sale.id.slice(0, 8).toUpperCase()}`
            : "Oldindan ko‘rish · hali saqlanmagan"}
        </small>
        {sale.cancelled_at && (
          <p className="receipt-cancelled">
            Sotuv bekor qilingan · mijozga qaytarildi: {money(sale.refunded)}
          </p>
        )}
        <dl>
          <div>
            <dt>Mijoz</dt>
            <dd>{sale.customers?.name || "—"}</dd>
          </div>
          <div>
            <dt>Telefon</dt>
            <dd>{sale.customers?.phone || "—"}</dd>
          </div>
          <div>
            <dt>Manzil</dt>
            <dd>{sale.customers?.address || "—"}</dd>
          </div>
          {items.length > 1 ? (
            items.map((i) => {
              const c = priceChange(i.list_price, i.unit_price, i.quantity);
              const gift = isBonus(i.unit_price);
              return (
                <div key={i.product_id} className="receipt-item">
                  <dt>
                    {i.product_name}
                    {gift && <b className="receipt-bonus-tag">Bonus</b>}
                    <span>
                      {gift
                        ? `${i.quantity} dona · bepul`
                        : `${i.quantity} dona × ${money(i.unit_price)}`}
                      {c && ` · ${c.label.toLowerCase()} ${money(c.diff)}`}
                    </span>
                  </dt>
                  <dd>{gift ? "Bonus" : money(i.unit_price * i.quantity)}</dd>
                </div>
              );
            })
          ) : (
            <div>
              <dt>Mahsulot</dt>
              <dd>
                {sale.product_name || "—"} · {sale.quantity} dona
                {onlyBonus && <b className="receipt-bonus-tag">Bonus</b>}
              </dd>
            </div>
          )}
          {when && (
            <div>
              <dt>Sotilgan vaqti</dt>
              <dd>{when}</dd>
            </div>
          )}
          <div>
            <dt>To‘lov turi</dt>
            <dd>
              {sale.sale_type === "cash" ? "Naqd · to‘liq" : "Nasiya · " + sale.months + " oy"}
            </dd>
          </div>
          {sale.sold_by_name && (
            <div>
              <dt>Sotuvchi</dt>
              <dd>{sale.sold_by_name}</dd>
            </div>
          )}
          {change && (
            <>
              <div>
                <dt>Belgilangan narx</dt>
                <dd>{money(change.list)}</dd>
              </div>
              <div className="receipt-changed">
                <dt>Kelishilgan narx</dt>
                <dd>{money(change.unit)}</dd>
              </div>
              <div className="receipt-changed">
                <dt>{change.label}</dt>
                <dd>
                  {change.label === "Chegirma" ? "−" : "+"}
                  {money(change.diff)}
                </dd>
              </div>
            </>
          )}
          <div>
            <dt>Jami</dt>
            <dd>{money(sale.total)}</dd>
          </div>
          <div>
            <dt>To‘langan</dt>
            <dd>{money(sale.paid)}</dd>
          </div>
          <div className="receipt-total">
            <dt>Qolgan qarz</dt>
            <dd>{money(sale.cancelled_at ? 0 : sale.total - sale.paid)}</dd>
          </div>
        </dl>
        {!!sale.sale_installments?.length && !sale.cancelled_at && (
          <>
            <h3>To‘lov jadvali</h3>
            <table>
              <thead>
                <tr>
                  <th>Oy</th>
                  <th>Muddat</th>
                  <th>Summa</th>
                </tr>
              </thead>
              <tbody>
                {[...sale.sale_installments]
                  .sort((a, b) => a.sequence - b.sequence)
                  .map((p) => (
                    <tr key={p.sequence}>
                      <td>{p.sequence}</td>
                      <td>{p.due_date}</td>
                      <td>{money(p.amount - p.paid)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </>
        )}
        <p className="form-note">Bu sotuv qaydi, fiskal chek emas.</p>
      </div>
      <button className="btn btn-secondary" disabled={!sale.id} onClick={print}>
        <Printer size={16} />
        Chekni chop etish
      </button>
    </aside>
  );
}

type CartLine = { product: Product; quantity: string; price: string; bonus: boolean };

export function SaleForm({
  settings,
  smsConnected,
  onDone,
}: {
  settings: ShopSettings | null;
  smsConnected: boolean;
  onDone: (text: string) => void;
}) {
  const [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [address, setAddress] = useState(""),
    [q, setQ] = useState(""),
    [cart, setCart] = useState<CartLine[]>([]),
    [type, setType] = useState<"cash" | "installment">("cash"),
    [down, setDown] = useState("0"),
    [months, setMonths] = useState("3"),
    [due, setDue] = useState(""),
    [saved, setSaved] = useState<Loan | null>(null);
  const id = useRef(""),
    qc = useQueryClient(),
    options = useServerFn(findOptions),
    save = useServerFn(createSale);
  const products = useQuery({
    queryKey: ["shop-options", "products", q],
    queryFn: () => options({ data: { kind: "products", q } }),
  });
  const lines = cart.map((l) => ({
    ...l,
    unit: l.bonus ? 0 : l.price === "" ? l.product.price : Number(l.price),
    count: Number(l.quantity) || 0,
  }));
  const total = cartTotal(lines.map((l) => ({ price: l.unit, quantity: l.count }))),
    paid = type === "cash" ? total : Number(down),
    single = lines.length === 1 ? lines[0] : undefined;
  const plan = type === "installment" ? installmentPlan(total, paid, Number(months), due) : [];
  const add = (productId: string) => {
    const product = products.data?.products.find((p) => p.id === productId);
    if (product && !cart.some((l) => l.product.id === productId))
      setCart([...cart, { product, quantity: "1", price: "", bonus: false }]);
  };
  const change = (productId: string, patch: Partial<CartLine>) =>
    setCart(cart.map((l) => (l.product.id === productId ? { ...l, ...patch } : l)));
  const mutation = useMutation({
    mutationFn: async () => {
      if (!id.current) id.current = crypto.randomUUID();
      if (!lines.length) throw new Error("Savatga kamida bitta mahsulot qo‘shing");
      for (const l of lines) {
        if (!l.bonus && (!Number.isInteger(l.unit) || l.unit <= 0))
          throw new Error(`Sotish narxini tekshiring: ${l.product.name}`);
        try {
          validateLoan(l.product.stock, l.unit, l.count, 0);
        } catch {
          throw new Error(`Omborda yetarli mahsulot yo‘q: ${l.product.name}`);
        }
      }
      if (!Number.isInteger(paid) || paid < 0 || paid > total)
        throw new Error("Boshlang‘ich to‘lov jami summadan oshmasligi kerak");
      if (type === "installment" && paid >= total)
        throw new Error("To‘liq to‘lov uchun naqd turini tanlang");
      const data = saleSchema.parse({
        id: id.current,
        name,
        phone,
        address,
        items: lines.map((l) => ({ productId: l.product.id, quantity: l.count, price: l.unit })),
        type,
        down: paid,
        months: type === "cash" ? 1 : Number(months),
        due,
        plan: "monthly",
      });
      return save({ data });
    },
    onSuccess: (sale) => {
      setSaved(sale);
      void qc.invalidateQueries({ queryKey: ["shop"] });
      void qc.invalidateQueries({ queryKey: ["shop-options"] });
      void qc.invalidateQueries({ queryKey: ["report"] });
      onDone("Sotuv saqlandi. Mijoz avtomatik qo‘shildi.");
    },
  });
  const preview: Loan = {
    id: "",
    customer_id: "",
    product_id: single?.product.id ?? "",
    product_name: cartName(lines.map((l) => l.product.name)),
    quantity: lines.reduce((n, l) => n + l.count, 0),
    total: Number.isFinite(total) ? total : 0,
    paid: Number.isFinite(paid) ? paid : 0,
    remaining: Math.max(0, total - paid),
    created_at: "",
    due_date: due,
    sale_type: type,
    months: Number(months),
    initial_paid: paid,
    payment_plan: "monthly",
    list_price: single?.product.price ?? null,
    unit_price: single?.unit ?? null,
    cancelled_at: null,
    refunded: 0,
    sold_by_name: "",
    customers: { name, phone, address },
    sale_items: lines.map((l) => ({
      product_id: l.product.id,
      product_name: l.product.name,
      quantity: l.count,
      list_price: l.product.price,
      unit_price: l.unit,
    })),
    sale_installments: plan.map((p) => ({
      ...p,
      id: "",
      loan_id: "",
      paid: 0,
      sms_status: "not_configured",
      sms_sent_at: null,
    })),
  };
  const newSale = () => {
    setSaved(null);
    id.current = "";
    setName("");
    setPhone("");
    setAddress("");
    setCart([]);
    setQ("");
    setDown("0");
    mutation.reset();
  };
  const free =
    products.data?.products.filter((p) => !cart.some((l) => l.product.id === p.id)) ?? [];
  return (
    <div className="sale-layout">
      <section className="panel sale-panel">
        <div className="panel-heading">
          <div>
            <h2>
              <ShoppingBag size={18} />
              Sotuvni rasmiylashtirish
            </h2>
            <p>Naqd yoki nasiya — mijoz shu yerda avtomatik saqlanadi.</p>
          </div>
        </div>
        {saved ? (
          <div className="sale-success">
            <Check size={30} />
            <h3>Sotuv muvaffaqiyatli saqlandi</h3>
            <p>
              {saved.customers?.name} · {saved.product_name}
            </p>
            <button className="btn" onClick={newSale}>
              Keyingi sotuv
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
          >
            <div className="dialog-body">
              <div className="sale-choice">
                <button
                  type="button"
                  aria-pressed={type === "cash"}
                  className={type === "cash" ? "selected" : ""}
                  onClick={() => setType("cash")}
                >
                  Naqd · to‘liq to‘lov
                </button>
                <button
                  type="button"
                  aria-pressed={type === "installment"}
                  className={type === "installment" ? "selected" : ""}
                  onClick={() => setType("installment")}
                >
                  Nasiya · bo‘lib to‘lash
                </button>
              </div>
              <h3>Mijoz ma’lumotlari</h3>
              <label className="field">
                <span>Ism va familiya</span>
                <input
                  required
                  maxLength={160}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <div className="form-grid">
                <label className="field">
                  <span>Telefon raqami</span>
                  <input
                    required
                    type="tel"
                    placeholder="+998 90 123 45 67"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Manzil</span>
                  <input
                    required
                    maxLength={240}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </label>
              </div>
              <h3>
                <ShoppingCart size={14} /> Savat{" "}
                {lines.length > 0 && <span className="count">{lines.length}</span>}
              </h3>
              <div className="cart-add">
                <label className="field">
                  <span>Mahsulotni qidirish</span>
                  <input value={q} onChange={(e) => setQ(e.target.value)} />
                </label>
                <label className="field">
                  <span>Savatga qo‘shish</span>
                  <select
                    aria-label="Savatga mahsulot qo‘shish"
                    value=""
                    onChange={(e) => add(e.target.value)}
                  >
                    <option value="">
                      {free.length ? "Mahsulotni tanlang" : "Mos mahsulot yo‘q"}
                    </option>
                    {free.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.stock} dona · {money(p.price)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {products.isError && (
                <p role="alert" className="form-error">
                  Mahsulotlar yuklanmadi. Qayta oching.
                </p>
              )}
              {lines.length === 0 ? (
                <p className="cart-empty">
                  Savat bo‘sh. Mijoz olayotgan har bir mahsulotni shu yerga qo‘shing — hammasi bitta
                  sotuv bo‘ladi.
                </p>
              ) : (
                <ul className="cart-list">
                  {lines.map((l) => {
                    const c = priceChange(l.product.price, l.unit, l.count);
                    return (
                      <li key={l.product.id} className="cart-line">
                        <div className="cart-name">
                          <strong>{l.product.name}</strong>
                          <small>
                            Omborda {l.product.stock} dona · belgilangan narx{" "}
                            {money(l.product.price)}
                          </small>
                          {c && (
                            <small className="price-tag">
                              {c.label}: {c.label === "Chegirma" ? "−" : "+"}
                              {money(c.diff)}
                            </small>
                          )}
                          {l.bonus && (
                            <small className="price-tag bonus-tag">Bonus · bepul beriladi</small>
                          )}
                        </div>
                        <label className="field">
                          <span>Soni</span>
                          <input
                            aria-label={`${l.product.name}: soni`}
                            required
                            type="number"
                            min={1}
                            max={l.product.stock}
                            value={l.quantity}
                            onChange={(e) => change(l.product.id, { quantity: e.target.value })}
                          />
                        </label>
                        <label className="field">
                          <span>Narxi (1 dona)</span>
                          <input
                            aria-label={`${l.product.name}: narxi`}
                            required
                            type="number"
                            inputMode="numeric"
                            min={l.bonus ? 0 : 1}
                            step={1}
                            disabled={l.bonus}
                            value={
                              l.bonus ? "0" : l.price === "" ? String(l.product.price) : l.price
                            }
                            onChange={(e) => change(l.product.id, { price: e.target.value })}
                          />
                        </label>
                        <button
                          type="button"
                          className={`bonus-btn ${l.bonus ? "selected" : ""}`}
                          aria-pressed={l.bonus}
                          aria-label={`${l.product.name}: bonus`}
                          onClick={() => change(l.product.id, { bonus: !l.bonus })}
                        >
                          <Gift size={14} />
                          Bonus
                        </button>
                        <strong className="cart-sum">
                          {l.bonus ? "Bonus · 0 so‘m" : money(l.unit * l.count)}
                        </strong>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`${l.product.name}: savatdan olib tashlash`}
                          onClick={() => setCart(cart.filter((x) => x.product.id !== l.product.id))}
                        >
                          <Trash2 size={15} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {lines.length > 0 && (
                <p className="form-note">
                  Savdolashilgan bo‘lsa, narxni shu yerda o‘zgartiring — ombordagi narx o‘zgarmaydi.
                  Sovg‘a qilinayotgan mahsulotda «Bonus» tugmasini bosing: narxi 0 bo‘ladi va chekda
                  bonus deb yoziladi.
                </p>
              )}
              {type === "installment" && (
                <>
                  <div className="form-grid">
                    <label className="field">
                      <span>Boshlang‘ich to‘lov (so‘m)</span>
                      <input
                        required
                        type="number"
                        min={0}
                        max={Math.max(0, total - 1)}
                        value={down}
                        onChange={(e) => setDown(e.target.value)}
                      />
                    </label>
                    <label className="field">
                      <span>Necha oyga</span>
                      <input
                        required
                        type="number"
                        min={1}
                        max={60}
                        value={months}
                        onChange={(e) => setMonths(e.target.value)}
                      />
                    </label>
                  </div>
                  <label className="field">
                    <span>Birinchi to‘lov sanasi</span>
                    <input
                      required
                      type="date"
                      min={todayISO()}
                      value={due}
                      onChange={(e) => setDue(e.target.value)}
                    />
                  </label>
                  <p className="form-note">
                    Qolgan qarz har oy teng bo‘linadi. Keyingi sanalar avtomatik hisoblanadi.
                  </p>
                  <p className="sms-notice">
                    SMS xizmati ulanmagan. Avtomatik eslatmalar hozir yuborilmaydi.
                  </p>
                </>
              )}
              <div className="form-summary">
                <span>Jami: {money(total)}</span>
                <strong>
                  {type === "cash" ? "To‘liq to‘lanadi" : "Qolgan qarz"}:{" "}
                  {money(type === "cash" ? total : Math.max(0, total - paid))}
                </strong>
              </div>
              {mutation.isError && (
                <p role="alert" className="form-error">
                  {mutation.error.message.startsWith("[")
                    ? "Mijoz, telefon va muddatni tekshiring."
                    : mutation.error.message}
                </p>
              )}
            </div>
            <div className="dialog-footer">
              <button type="submit" className="btn" disabled={mutation.isPending || !lines.length}>
                {mutation.isPending ? "Saqlanmoqda..." : "Sotuvni saqlash"}
                <Check size={16} />
              </button>
            </div>
          </form>
        )}
      </section>
      <Receipt sale={saved ?? preview} settings={settings} />
    </div>
  );
}
