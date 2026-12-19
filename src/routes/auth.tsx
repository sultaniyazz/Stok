import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Kirish · DO‘KON B2" },
      { name: "description", content: "Do‘koningizga kiring yoki yangi hisob oching." },
      { property: "og:title", content: "Kirish · DO‘KON B2" },
      { property: "og:description", content: "Do‘koningizga kiring yoki yangi hisob oching." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "in" | "up" | "forgot";
const authError = (message: string) =>
  /invalid login credentials/i.test(message)
    ? "Email yoki parol noto‘g‘ri"
    : /email not confirmed/i.test(message)
      ? "Email hali tasdiqlanmagan. Pochtangizdagi havolani bosing."
      : /already registered/i.test(message)
        ? "Bu email bilan hisob allaqachon bor. Kirish bo‘limidan foydalaning."
        : /password/i.test(message)
          ? "Parol juda oddiy yoki qisqa. Kamida 8 belgili boshqa parol tanlang."
          : "Bajarilmadi. Ma’lumotlarni tekshirib, qayta urinib ko‘ring.";

function GoogleLogo() {
  return (
    <svg
      aria-hidden="true"
      width={18}
      height={18}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("in");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [info, setInfo] = useState("");
  // Someone already signed in has nothing to do here.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);
  const change = (next: Mode) => {
    setMode(next);
    setError("");
    setInfo("");
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      text = (key: string) => String(f.get(key) ?? "").trim();
    setBusy(true);
    setError("");
    setInfo("");
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(text("email"), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setInfo("Parolni tiklash havolasi emailingizga yuborildi.");
      } else if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({
          email: text("email"),
          password: String(f.get("password") ?? ""),
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: text("name"), shop_name: text("shop") },
          },
        });
        if (error) throw error;
        if (data.session) void navigate({ to: "/dashboard", replace: true });
        else
          setInfo(
            "Hisob yaratildi. Emailingizga tasdiqlash havolasi yuborildi — uni bosgach, shu yerdan kiring.",
          );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: text("email"),
          password: String(f.get("password") ?? ""),
        });
        if (error) throw error;
        void navigate({ to: "/dashboard", replace: true });
      }
    } catch (err) {
      setError(authError(err instanceof Error ? err.message : ""));
    } finally {
      setBusy(false);
    }
  };
  // Google sign-in goes straight through Supabase: the browser leaves for Google and comes back to the site root,
  // where the session is picked up from the address and the home page forwards to the dashboard.
  const google = async () => {
    setError("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) setError("Kirish bajarilmadi. Qayta urinib ko‘ring.");
  };

  return (
    <div
      className="shop-shell"
      style={{ display: "grid", placeItems: "center", padding: "32px 16px" }}
    >
      <main className="panel" style={{ width: "100%", maxWidth: 440 }}>
        <div className="auth-body">
          <span className="auth-symbol">
            <img src="/favicon.svg" alt="" />
          </span>
          <h1 style={{ fontFamily: "Manrope, sans-serif", fontSize: 22, fontWeight: 750 }}>
            {mode === "up"
              ? "Ro‘yxatdan o‘tish"
              : mode === "forgot"
                ? "Parolni tiklash"
                : "Do‘konga kirish"}
          </h1>
          <p>
            {mode === "up"
              ? "Hisob oching — do‘koningiz darhol tayyor bo‘ladi."
              : mode === "forgot"
                ? "Emailingizni kiriting, tiklash havolasini yuboramiz."
                : "Ombor, sotuv va nasiya to‘lovlarini boshqaring."}
          </p>
          <form className="email-auth" onSubmit={(e) => void submit(e)}>
            {mode === "up" && (
              <>
                <label className="field">
                  <span>Ismingiz</span>
                  <input name="name" required maxLength={100} autoComplete="name" />
                </label>
                <label className="field">
                  <span>Do‘kon nomi</span>
                  <input name="shop" required maxLength={100} />
                </label>
              </>
            )}
            <label className="field">
              <span>Email</span>
              <input name="email" type="email" required maxLength={254} autoComplete="email" />
            </label>
            {mode !== "forgot" && (
              <label className="field">
                <span>Parol</span>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete={mode === "up" ? "new-password" : "current-password"}
                />
              </label>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {info && (
              <p className="form-note" role="status">
                {info}
              </p>
            )}
            <button type="submit" className="btn" disabled={busy}>
              {busy
                ? "Kutilmoqda..."
                : mode === "up"
                  ? "Ro‘yxatdan o‘tish"
                  : mode === "forgot"
                    ? "Havola yuborish"
                    : "Kirish"}
            </button>
            {mode === "in" && (
              <button type="button" className="email-auth-switch" onClick={() => change("forgot")}>
                Parolni unutdingizmi?
              </button>
            )}
            <button
              type="button"
              className="email-auth-switch"
              onClick={() => change(mode === "in" ? "up" : "in")}
            >
              {mode === "in" ? "Hisobingiz yo‘qmi? Ro‘yxatdan o‘ting" : "Hisobingiz bormi? Kirish"}
            </button>
          </form>
          {mode !== "forgot" && (
            <>
              <div className="email-auth-divider" style={{ width: "100%" }}>
                yoki
              </div>
              <button
                type="button"
                className="btn provider-btn"
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #747775",
                  color: "#1F1F1F",
                  fontWeight: 500,
                  gap: 10,
                }}
                onClick={() => void google()}
              >
                <GoogleLogo />
                Google orqali davom etish
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
