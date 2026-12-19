// Talks to Eskiz.uz and keeps its password and token unreadable at rest.
const BASE = "https://notify.eskiz.uz/api";
const DOWN = "SMS xizmatiga ulanib bo‘lmadi. Keyinroq urinib ko‘ring.";

async function key() {
  const secret = process.env["SMS_ENCRYPTION_KEY"];
  if (!secret) throw new Error("SMS sozlamalari tayyor emas");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function seal(text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(),
    new TextEncoder().encode(text),
  );
  return `${Buffer.from(iv).toString("base64")}.${Buffer.from(data).toString("base64")}`;
}
export async function unseal(sealed: string) {
  const [iv, data] = sealed.split(".");
  if (!iv || !data) throw new Error("SMS sozlamalari buzilgan");
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: Buffer.from(iv, "base64") },
    await key(),
    Buffer.from(data, "base64"),
  );
  return new TextDecoder().decode(plain);
}

type Body = {
  text: string;
  json: { message?: unknown; data?: { token?: unknown; balance?: unknown } } | null;
};
async function body(r: Response): Promise<Body> {
  const text = await r.text();
  try {
    return { text, json: JSON.parse(text) as Body["json"] };
  } catch {
    return { text, json: null };
  }
}
const reason = (status: number, b: Body) =>
  typeof b.json?.message === "string" ? b.json.message : `xato ${status}`;

export async function eskizLogin(
  email: string,
  password: string,
): Promise<{ token: string } | { error: string }> {
  const f = new FormData();
  f.set("email", email);
  f.set("password", password);
  let r: Response;
  try {
    r = await fetch(`${BASE}/auth/login`, { method: "POST", body: f });
  } catch (e) {
    console.error("Eskiz login unreachable", e);
    return { error: DOWN };
  }
  const b = await body(r),
    token = b.json?.data?.token;
  if (!r.ok || typeof token !== "string") {
    console.error(`Eskiz login failed [${r.status}]: ${b.text.slice(0, 500)}`);
    return {
      error: [400, 401, 422].includes(r.status)
        ? "Eskiz email yoki paroli noto‘g‘ri"
        : `SMS xizmati rad etdi: ${reason(r.status, b)}`,
    };
  }
  return { token };
}
export async function eskizSend(
  token: string,
  phone: string,
  message: string,
  from: string,
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const f = new FormData();
  f.set("mobile_phone", phone);
  f.set("message", message);
  f.set("from", from);
  let r: Response;
  try {
    r = await fetch(`${BASE}/message/sms/send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: f,
    });
  } catch (e) {
    console.error("Eskiz send unreachable", e);
    return { ok: false, error: DOWN, status: 0 };
  }
  const b = await body(r);
  if (!r.ok) {
    console.error(`Eskiz send failed [${r.status}]: ${b.text.slice(0, 500)}`);
    return { ok: false, error: `SMS yuborilmadi: ${reason(r.status, b)}`, status: r.status };
  }
  return { ok: true };
}
export async function eskizBalance(token: string): Promise<number | null> {
  try {
    const r = await fetch(`${BASE}/user/get-limit`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const b = await body(r),
      balance = Number(b.json?.data?.balance);
    if (!r.ok || !Number.isFinite(balance)) {
      console.error(`Eskiz balance failed [${r.status}]: ${b.text.slice(0, 300)}`);
      return null;
    }
    return balance;
  } catch (e) {
    console.error("Eskiz balance unreachable", e);
    return null;
  }
}
