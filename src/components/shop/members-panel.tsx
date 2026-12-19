import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ShieldCheck, Trash2 } from "lucide-react";
import {
  addMember,
  getMembers,
  promoteMember,
  removeMember,
  useShopFn as useServerFn,
} from "@/lib/shop.api";

export function MembersPanel({ onDone }: { onDone: (text: string) => void }) {
  const qc = useQueryClient();
  const listFn = useServerFn(getMembers),
    addFn = useServerFn(addMember),
    removeFn = useServerFn(removeMember),
    promoteFn = useServerFn(promoteMember);
  const members = useQuery({ queryKey: ["shop-members"], queryFn: () => listFn() });
  const refresh = () => qc.invalidateQueries({ queryKey: ["shop-members"] });
  const add = useMutation({
    mutationFn: (data: { name: string; email: string }) => addFn({ data }),
    onSuccess: () => {
      void refresh();
      onDone("Admin qo‘shildi");
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => removeFn({ data: { id } }),
    onSuccess: () => {
      void refresh();
      onDone("Xodim olib tashlandi");
    },
  });
  const promote = useMutation({
    mutationFn: (id: string) => promoteFn({ data: { id } }),
    onSuccess: () => {
      void refresh();
      onDone("Admin superadminga ko‘tarildi");
    },
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    add.mutate(
      { name: String(f.get("name") ?? ""), email: String(f.get("email") ?? "") },
      { onSuccess: () => form.reset() },
    );
  };
  const error = add.error ?? remove.error ?? promote.error;
  return (
    <section className="settings-section">
      <header className="settings-section-head">
        <h2>Xodimlar va rollar</h2>
        <p>Adminlarni boshqarish va superadmin huquqini berish</p>
      </header>
      <div className="settings-info">
        <ShieldCheck size={19} />
        <p>
          Faqat superadmin oddiy adminlarni superadminga ko‘tara oladi. Admin sotuv qiladi va to‘lov
          qabul qiladi.
        </p>
      </div>
      {members.isError && (
        <p className="form-error" role="alert">
          Xodimlar yuklanmadi. Sahifani qayta oching.
        </p>
      )}
      {!!members.data?.length && (
        <ul className="member-list">
          {members.data.map((m) => {
            const current = m.you === true;
            return (
              <li key={m.id}>
                <div className="member-main">
                  <span className="member-avatar">{m.name.slice(0, 1).toUpperCase()}</span>
                  <span>
                    <strong>
                      {m.name}
                      {current && <small className="member-you">Siz</small>}
                    </strong>
                    <small>{m.email}</small>
                  </span>
                </div>
                <div className="member-meta">
                  <span className={`status ${m.role === "superadmin" ? "status-done" : ""}`}>
                    {m.role === "superadmin" ? "Superadmin" : "Admin"}
                  </span>
                  <small>{m.joined ? "Ulangan" : "Hali kirmagan"}</small>
                </div>
                <div className="member-actions">
                  {m.role === "admin" && (
                    <button
                      type="button"
                      className="btn btn-secondary role-promote"
                      aria-label={`${m.name}: superadmin qilish`}
                      disabled={promote.isPending}
                      onClick={() => promote.mutate(m.id)}
                    >
                      <ShieldCheck size={15} />
                      Superadmin qilish
                    </button>
                  )}
                  {!current && (
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`${m.name}: xodimni olib tashlash`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(m.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <form className="member-form" onSubmit={submit}>
        <h3>Yangi admin qo‘shish</h3>
        <label className="field">
          <span>Admin ismi</span>
          <input name="name" required maxLength={100} />
        </label>
        <label className="field">
          <span>Email manzili</span>
          <input name="email" type="email" required maxLength={254} />
        </label>
        <button type="submit" className="btn" disabled={add.isPending}>
          <Plus size={16} />
          {add.isPending ? "Qo‘shilmoqda..." : "Admin qo‘shish"}
        </button>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error.message.startsWith("[") ? "Ism va emailni tekshiring." : error.message}
        </p>
      )}
      <p className="settings-inline-note">
        Taklif xati yuborilmaydi: xodim shu email bilan ro‘yxatdan o‘tsa yoki kirsa, do‘koningizga
        admin sifatida avtomatik qo‘shiladi.
      </p>
    </section>
  );
}
