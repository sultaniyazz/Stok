import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Yangi parol · DO‘KON B2" },
      { name: "description", content: "Hisobingiz uchun yangi parol o‘rnating." },
      { property: "og:title", content: "Yangi parol · DO‘KON B2" },
      { property: "og:description", content: "Hisobingiz uchun yangi parol o‘rnating." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  // The emailed link opens a short recovery session; without it there is nothing to change.
  useEffect(() => {
    const recovery = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    void supabase.auth.getSession().then(({ data: s }) => {
      if (s.session && recovery) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      password = String(f.get("password") ?? "");
    if (password !== String(f.get("repeat") ?? "")) {
      setError("Parollar bir xil emas");
      return;
    }
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setError(
        "Parol saqlanmadi. Kamida 8 belgili boshqa parol tanlang yoki havolani qayta so‘rang.",
      );
      return;
    }
    void navigate({ to: "/dashboard", replace: true });
  };
  return (
    <div
      className="shop-shell"
      style={{ display: "grid", placeItems: "center", padding: "32px 16px" }}
    >
      <main className="panel" style={{ width: "100%", maxWidth: 440 }}>
        <div className="auth-body">
          <span className="auth-symbol">
            <KeyRound size={28} />
          </span>
          <h1 style={{ fontFamily: "Manrope, sans-serif", fontSize: 22, fontWeight: 750 }}>
            Yangi parol
          </h1>
          {ready ? (
            <form className="email-auth" onSubmit={(e) => void submit(e)}>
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
              <label className="field">
                <span>Parolni takrorlang</span>
                <input
                  name="repeat"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                />
              </label>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <button type="submit" className="btn" disabled={busy}>
                {busy ? "Saqlanmoqda..." : "Parolni saqlash"}
              </button>
            </form>
          ) : (
            <>
              <p>Bu sahifa emailingizga yuborilgan tiklash havolasi orqali ochiladi.</p>
              <Link className="btn" to="/auth">
                Kirish sahifasiga o‘tish
              </Link>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
