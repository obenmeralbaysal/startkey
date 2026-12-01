"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { SiteImageField } from "@/components/portal/desk/SiteImageField";
import { roleLabel } from "@/components/portal/desk/office/format";
import type { DeskUser, OfficeTabScreenProps } from "@/components/portal/desk/office/types";
import { PasswordInput, Skeleton } from "@/components/portal/office/ui";
import { useToast } from "@/components/portal/shell";
import { deskPath } from "@/lib/desk-routes";
import { withLang } from "@/lib/portal-ux";

export function OfficeUsers({ officeId, readOnly = false }: { officeId: number; readOnly?: boolean }) {
  const [users, setUsers] = useState<DeskUser[] | null>(null);
  const toast = useToast();

  useEffect(() => {
    void load();
  }, [officeId]);

  async function load() {
    const response = await fetch(`/api/v1/portal/offices/${officeId}/users`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast(body.message || "Kullanıcılar yüklenemedi.", "error");
      setUsers([]);
      return;
    }
    setUsers(Array.isArray(body.data) ? body.data : []);
  }

  async function save(url: string, payload: unknown, form: HTMLFormElement, clear: boolean) {
    const response = await fetch(url, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    toast(body.message || (response.ok ? "Kaydedildi." : "İşlem tamamlanamadı."), response.ok ? "info" : "error");
    if (response.ok) {
      if (clear) form.reset();
      await load();
    }
  }

  return (
    <div className="glass-section">
      <h4>Danışmanlar</h4>
      {users === null ? <Skeleton /> : null}
      {users !== null && users.length === 0 ? <p className="glass-muted">Bu ofiste danışman yok.</p> : null}
      {users
        ? users.map((user) => (
            <div key={`${user.id}-${user.email}-${user.first_name}-${user.phone ?? ""}`} className="glass-item">
              <p>
                <strong>
                  {user.first_name} {user.last_name}
                </strong>
                <span className="glass-muted"> — {roleLabel(user)}</span>
                <br />
                <span className="glass-muted">{user.email}</span>
              </p>
              <SiteImageField
                label="Danışman görseli"
                uploadUrl={`/api/v1/portal/offices/${officeId}/users/${user.id}/photo`}
                fieldName="photo"
                previewUrl={user.has_photo ? `/api/v1/catalogue/media/consultants/${user.id}` : null}
                hasImage={Boolean(user.has_photo)}
                readOnly={readOnly}
                onChanged={() => { void load(); }}
              />
              {readOnly ? null : (
                <>
                  <form
                    className="glass-fields"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const form = event.currentTarget;
                      const data = new FormData(form);
                      void save(
                        `/api/v1/portal/offices/${officeId}/users/${user.id}`,
                        {
                          first_name: data.get("first_name"),
                          last_name: data.get("last_name"),
                          email: data.get("email"),
                          phone: data.get("phone") || null,
                        },
                        form,
                        false,
                      );
                    }}
                  >
                    <input name="first_name" defaultValue={user.first_name} placeholder="Ad" required />
                    <input name="last_name" defaultValue={user.last_name} placeholder="Soyad" required />
                    <input name="email" type="email" defaultValue={user.email} placeholder="E-posta" required />
                    <input name="phone" defaultValue={user.phone ?? ""} placeholder="Telefon" />
                    <button className="glass-btn-lite" type="submit">
                      Bilgileri kaydet
                    </button>
                  </form>
                  <form
                    className="glass-fields"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const form = event.currentTarget;
                      const password = String(new FormData(form).get("password") || "");
                      void save(`/api/v1/portal/offices/${officeId}/users/${user.id}/password`, { password }, form, true);
                    }}
                  >
                    <PasswordInput name="password" placeholder="Yeni şifre" autoComplete="new-password" minLength={8} required />
                    <button className="glass-btn-lite" type="submit">
                      Şifreyi kaydet
                    </button>
                  </form>
                </>
              )}
            </div>
          ))
        : null}
    </div>
  );
}

export function ConsultantsTab({ office, readOnly }: OfficeTabScreenProps) {
  return (
    <>
      <OfficeUsers officeId={office.id} readOnly={readOnly} />
      <p className="glass-muted">
        Yeni danışman eklemek için{" "}
        <Link className="glass-link" href={withLang(deskPath("danismanlar"))}>Danışmanlar</Link>
        {" "}ekranını kullanın.
      </p>
    </>
  );
}
