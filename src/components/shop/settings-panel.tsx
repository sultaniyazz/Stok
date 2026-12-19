import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearch } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { Bell, Check, CreditCard, MessageSquareText, ShieldCheck } from "lucide-react";
import { MembersPanel } from "./members-panel";
import { saveSettings, useShopFn as useServerFn } from "@/lib/shop.api";
import type { ShopSettings } from "@/lib/shop";
import { supabase } from "@/integrations/supabase/client";
import { SmsSettings } from "./sms-settings";

const sections = [
  { id: "profile", label: "Do‘kon profili" },
  { id: "staff", label: "Xodimlar va rollar" },
  { id: "sms", label: "SMS xabarnoma" },
  { id: "notifications", label: "Bildirishnomalar" },
  { id: "plans", label: "To‘lov rejalari" },
  { id: "security", label: "Xavfsizlik" },
] as const;
type Section = (typeof sections)[number]["id"];

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="settings-section">
      <header className="settings-section-head">
        <h2>{title}</h2>
        <p>{description}</p>
      </header>
      {children}
    </section>
  );
}

function SettingSwitch({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="settings-row settings-toggle-row">
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        className={`switch ${checked ? "on" : ""}`}
        onClick={onChange}
      >
        <i />
      </button>
    </div>
  );
}

function ProfileSettings({
  settings: s,
  dark,
  onDone,
}: {
  settings: ShopSettings | null;
  dark: boolean;
  onDone: (text: string) => void;
}) {
  const save = useServerFn(saveSettings);
  const [autoDark, setAutoDark] = useState(s?.autoDark ?? false);
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: () => onDone("Sozlamalar saqlandi"),
  });
  const reset = (form: HTMLFormElement | null) => {
    form?.reset();
    setAutoDark(s?.autoDark ?? false);
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    mutation.mutate({
      data: {
        name: String(f.get("name") ?? ""),
        phone: String(f.get("phone") ?? ""),
        address: String(f.get("address") ?? ""),
        currency: "UZS",
        dark,
        autoDark,
      },
    });
  };
  return (
    <SettingsSection
      title="Do‘kon profili"
      description="Do‘kon ma’lumotlari va asosiy sozlamalarni boshqarish"
    >
      <form className="settings-profile-form" onSubmit={submit}>
        <div className="settings-form-rows">
          <label className="settings-row">
            <span>Do‘kon nomi</span>
            <input name="name" required maxLength={100} defaultValue={s?.name ?? "DO‘KON B2"} />
          </label>
          <label className="settings-row">
            <span>Telefon raqami</span>
            <input name="phone" type="tel" maxLength={30} defaultValue={s?.phone ?? ""} />
          </label>
          <label className="settings-row">
            <span>Manzil</span>
            <input name="address" maxLength={240} defaultValue={s?.address ?? ""} />
          </label>
          <label className="settings-row">
            <span>Asosiy valyuta</span>
            <select name="currency" defaultValue="UZS">
              <option value="UZS">UZS (O‘zbek so‘mi)</option>
            </select>
          </label>
          <div className="settings-row">
            <span>Avtomatik SMS eslatma</span>
            <Link to="/settings" search={{ section: "sms" }}>
              SMS sozlamalarini ochish
            </Link>
          </div>
          <SettingSwitch
            label="Tungi rejimni avtomatik yoqish"
            description="Kechki payt interfeysni qorong‘u mavzuga o‘tkazish"
            checked={autoDark}
            onChange={() => setAutoDark((value) => !value)}
          />
        </div>
        <p className="settings-inline-note">
          Eskiz hisobi va avtomatik eslatmalar “SMS xabarnoma” bo‘limida boshqariladi.
        </p>
        {mutation.isError && (
          <p role="alert" className="form-error">
            Sozlamalar saqlanmadi. Ma’lumotlarni tekshirib, qayta urinib ko‘ring.
          </p>
        )}
        <div className="settings-actions">
          <button type="submit" className="btn" disabled={mutation.isPending}>
            <Check size={16} />
            {mutation.isPending ? "Saqlanmoqda..." : "O‘zgarishlarni saqlash"}
          </button>
          <button
            type="button"
            className="settings-cancel"
            onClick={(e) => reset(e.currentTarget.form)}
          >
            Bekor qilish
          </button>
        </div>
      </form>
    </SettingsSection>
  );
}

function NotificationSettings({ settings: s }: { settings: ShopSettings | null }) {
  return (
    <SettingsSection
      title="Bildirishnomalar"
      description="Do‘kondagi muhim hodisalar va eslatmalar holati"
    >
      <div className="settings-detail-list">
        <div>
          <span>
            <strong>Nasiya muddati eslatmasi</strong>
            <small>Kunlar, vaqt va holat SMS xabarnoma bo‘limida boshqariladi</small>
          </span>
          <Link to="/settings" search={{ section: "sms" }}>
            SMS sozlamalari
          </Link>
        </div>
        <div>
          <span>
            <strong>Kam qolgan mahsulotlar</strong>
            <small>Ombordagi qoldiq 3 dona yoki undan kam bo‘lganda</small>
          </span>
          <span className="status status-done">Do‘kon ichida</span>
        </div>
        <div>
          <span>
            <strong>Kechikkan to‘lovlar</strong>
            <small>Bosh sahifa va mijozlar ro‘yxatidagi ogohlantirishlar</small>
          </span>
          <span className="status status-done">Do‘kon ichida</span>
        </div>
      </div>
      <div className="settings-info">
        <Bell size={19} />
        <p>
          Mijozlarga eslatmalar SMS orqali yuboriladi. Qolgan ogohlantirishlar ilova ichida
          ko‘rsatiladi.
        </p>
      </div>
    </SettingsSection>
  );
}

function PaymentPlanSettings() {
  return (
    <SettingsSection
      title="To‘lov rejalari"
      description="Nasiya sotuvlarda qo‘llanadigan to‘lov qoidalari"
    >
      <div className="settings-detail-list">
        <div>
          <span>
            <strong>Oylik bo‘lib to‘lash</strong>
            <small>1 oydan 60 oygacha muddat tanlanadi</small>
          </span>
          <CreditCard size={20} />
        </div>
        <div>
          <span>
            <strong>Teng bo‘lingan summalar</strong>
            <small>Boshlang‘ich to‘lovdan keyingi qarz oylarga taqsimlanadi</small>
          </span>
          <span className="status status-done">Avtomatik</span>
        </div>
        <div>
          <span>
            <strong>To‘lovlarni taqsimlash</strong>
            <small>Qabul qilingan pul avval eng eski ochiq oyga yoziladi</small>
          </span>
          <span className="status status-done">Avtomatik</span>
        </div>
      </div>
      <p className="settings-inline-note">
        Muddat va birinchi to‘lov sanasi har bir nasiya sotuvda alohida tanlanadi.
      </p>
    </SettingsSection>
  );
}

function SecuritySettings({ account }: { account: Account }) {
  const [error, setError] = useState(""),
    [done, setDone] = useState(false);
  const change = useMutation({
    mutationFn: async (f: FormData) => {
      const { error } = await supabase.auth.updateUser({
        password: String(f.get("password") ?? ""),
        current_password: String(f.get("current") ?? ""),
      });
      if (error)
        throw new Error(
          "Parol o‘zgarmadi. Joriy parolni tekshiring va kamida 8 belgili yangi parol tanlang.",
        );
    },
    onMutate: () => {
      setError("");
      setDone(false);
    },
    onSuccess: () => setDone(true),
    onError: (e: Error) => setError(e.message),
  });
  return (
    <SettingsSection title="Xavfsizlik" description="Hisobingiz, parol va rollarning huquqlari">
      <div className="security-account">
        <span className="member-avatar">{account.name.slice(0, 1).toUpperCase()}</span>
        <span>
          <strong>{account.name}</strong>
          <small>{account.email}</small>
        </span>
        <span className="status status-done">Do‘kon egasi</span>
      </div>
      <div className="settings-detail-list">
        <div>
          <span>
            <strong>Do‘kon egasi (superadmin)</strong>
            <small>Barcha sozlamalar, ombor, hisobotlar, xodimlar va rollarni boshqarish</small>
          </span>
          <ShieldCheck size={20} />
        </div>
        <div>
          <span>
            <strong>Admin</strong>
            <small>Sotuv qilish va to‘lov qabul qilish</small>
          </span>
          <span className="status">Cheklangan</span>
        </div>
      </div>
      <form
        className="member-form"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          change.mutate(new FormData(form), { onSuccess: () => form.reset() });
        }}
      >
        <h3>Parolni o‘zgartirish</h3>
        <label className="field">
          <span>Joriy parol</span>
          <input name="current" type="password" required autoComplete="current-password" />
        </label>
        <label className="field">
          <span>Yangi parol</span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
          />
        </label>
        <button type="submit" className="btn" disabled={change.isPending}>
          <Check size={16} />
          {change.isPending ? "Saqlanmoqda..." : "Parolni saqlash"}
        </button>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {done && (
        <p className="settings-inline-note" role="status">
          Parol o‘zgartirildi.
        </p>
      )}
    </SettingsSection>
  );
}

type Account = { name: string; email: string };
export function SettingsWorkspace({
  settings,
  account,
  dark,
  onDone,
}: {
  settings: ShopSettings | null;
  account: Account;
  dark: boolean;
  onDone: (text: string) => void;
}) {
  const search = useSearch({ strict: false });
  const active: Section = sections.find((item) => item.id === search.section)?.id ?? "profile";
  return (
    <div className="settings-workspace">
      <nav className="settings-nav" aria-label="Sozlamalar bo‘limlari">
        {sections.map((item) => (
          <Link
            key={item.id}
            to="/settings"
            search={{ section: item.id }}
            className={`settings-nav-link ${active === item.id ? "active" : ""}`}
            {...(active === item.id ? { "aria-current": "page" as const } : {})}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="settings-main">
        {active === "profile" && (
          <ProfileSettings settings={settings} dark={dark} onDone={onDone} />
        )}
        {active === "staff" && <MembersPanel onDone={onDone} />}
        {active === "sms" && <SmsSettings onDone={onDone} />}
        {active === "notifications" && <NotificationSettings settings={settings} />}
        {active === "plans" && <PaymentPlanSettings />}
        {active === "security" && <SecuritySettings account={account} />}
      </div>
    </div>
  );
}
