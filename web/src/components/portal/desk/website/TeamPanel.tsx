"use client";

import { useCallback, useEffect, useState } from "react";

import { ConfirmDialog, Skeleton } from "@/components/portal/office/ui";
import { moveItem, reorderPayload } from "@/lib/desk-website";

import { failureText, isRecord, itemsOf, p5, p5Form, textOf } from "./api";

type Group = { id: number; heading: string; translations: Record<string, { heading?: string }>; position: number };
type Social = { network: string; href: string };
type MemberTranslations = Record<string, { title?: string | null; bio_html?: string | null }>;
type Member = {
  id: number;
  group_id: number;
  full_name: string;
  title: string;
  linkedin_url: string;
  photo_url: string;
  detail_photo_url: string;
  external_id: string;
  email: string;
  phone_href: string;
  phone_label: string;
  bio_html: string;
  social: Social[];
  translations: MemberTranslations;
};

function socialText(social: Social[]): string {
  return social.map((item) => `${item.network} ${item.href}`).join("\n");
}

function parseSocial(value: string): Social[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map((line) => {
      const [network, ...rest] = line.split(/\s+/);
      return { network: network ?? "", href: rest.join("") };
    })
    .filter((item) => item.network !== "" && item.href !== "");
}

function profileFromForm(form: FormData, member: Member) {
  const external = String(form.get("external_id") ?? "").trim();
  return {
    external_id: external === "" ? null : Number(external),
    email: String(form.get("email") ?? ""),
    phone_href: String(form.get("phone_href") ?? ""),
    phone_label: String(form.get("phone_label") ?? ""),
    bio_html: String(form.get("bio_html") ?? ""),
    social: parseSocial(String(form.get("social") ?? "")),
    translations: {
      en: { title: member.translations.en?.title ?? "", bio_html: String(form.get("bio_en") ?? "") },
      de: { title: member.translations.de?.title ?? "", bio_html: String(form.get("bio_de") ?? "") },
    },
  };
}
type Pending = { kind: "group" | "member"; id: number } | null;

export function TeamPanel() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState("");
  const [heading, setHeading] = useState("");
  const [en, setEn] = useState("");
  const [de, setDe] = useState("");
  const [editing, setEditing] = useState<Group | null>(null);
  const [pending, setPending] = useState<Pending>(null);

  const load = useCallback(async () => {
    const [groupResponse, memberResponse] = await Promise.all([p5("hq/site/team-groups"), p5("hq/site/team-members")]);
    if (!groupResponse.ok || !memberResponse.ok) {
      setError(failureText(groupResponse.ok ? memberResponse.status : groupResponse.status, groupResponse.ok ? memberResponse.body : groupResponse.body));
      setGroups([]);
      return;
    }
    setError("");
    setGroups(itemsOf(groupResponse.body).map(asGroup));
    setMembers(itemsOf(memberResponse.body).map(asMember));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function addGroup() {
    const response = await p5("hq/site/team-groups", {
      method: "POST",
      body: { heading, translations: { en: { heading: en }, de: { heading: de } }, position: groups?.length ?? 0 },
    });
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    setHeading("");
    setEn("");
    setDe("");
    await load();
  }

  async function saveGroup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const form = new FormData(event.currentTarget);
    const response = await p5(`hq/site/team-groups/${editing.id}`, {
      method: "PUT",
      body: {
        heading: String(form.get("heading") ?? ""),
        translations: { en: { heading: String(form.get("en") ?? "") }, de: { heading: String(form.get("de") ?? "") } },
        position: editing.position,
      },
    });
    if (!response.ok) {
      setError(failureText(response.status, response.body));
      return;
    }
    setEditing(null);
    await load();
  }

  async function remove(current: { kind: "group" | "member"; id: number }) {
    const path = current.kind === "group" ? `hq/site/team-groups/${current.id}` : `hq/site/team-members/${current.id}`;
    const response = await p5(path, { method: "DELETE" });
    if (!response.ok) setError(failureText(response.status, response.body));
    else await load();
  }

  async function reorder(nextGroups: Group[], nextMembers: Member[]) {
    setGroups(nextGroups);
    setMembers(nextMembers);
    const response = await p5("hq/site/team/reorder", { method: "POST", body: reorderPayload(nextGroups, nextMembers) });
    if (!response.ok) setError(failureText(response.status, response.body));
  }

  if (groups === null) return <Skeleton label="Yükleniyor" />;

  return (
    <div>
      {error ? <p role="alert">{error}</p> : null}
      {groups.length === 0 ? <p>Henüz kayıt yok.</p> : null}
      {groups.map((group, index) => (
        <section className="web-card" key={group.id}>
          <h3>{group.heading}</h3>
          <div className="web-row">
            <button className="glass-btn-lite" type="button" onClick={() => setEditing(group)}>Düzenle</button>
            <button className="glass-btn-lite" type="button" onClick={() => setPending({ kind: "group", id: group.id })}>Sil</button>
            <button className="glass-btn-lite" type="button" onClick={() => void reorder(moveItem(groups, index, -1), members)}>Yukarı</button>
            <button className="glass-btn-lite" type="button" onClick={() => void reorder(moveItem(groups, index, 1), members)}>Aşağı</button>
          </div>
          {editing?.id === group.id ? (
            <form className="web-grid" onSubmit={(event) => void saveGroup(event)}>
              <label>Üst Başlık<input name="heading" defaultValue={group.heading} required /></label>
              <label>EN<input name="en" defaultValue={group.translations.en?.heading ?? ""} /></label>
              <label>DE<input name="de" defaultValue={group.translations.de?.heading ?? ""} /></label>
              <button className="glass-btn" type="submit">Kaydet</button>
              <button className="glass-btn-lite" type="button" onClick={() => setEditing(null)}>Kapat</button>
            </form>
          ) : null}
          <MemberList
            groupId={group.id}
            members={members.filter((member) => member.group_id === group.id)}
            onMove={(memberIndex, direction) => {
              const scoped = members.filter((member) => member.group_id === group.id);
              const moved = moveItem(scoped, memberIndex, direction);
              const rest = members.filter((member) => member.group_id !== group.id);
              void reorder(groups, [...rest, ...moved]);
            }}
            onReload={() => void load()}
            onError={setError}
            onDelete={(id) => setPending({ kind: "member", id })}
          />
        </section>
      ))}
      <form className="web-grid" onSubmit={(event) => { event.preventDefault(); void addGroup(); }}>
        <label>Üst Başlık<input value={heading} onChange={(event) => setHeading(event.target.value)} required /></label>
        <label>EN<input value={en} onChange={(event) => setEn(event.target.value)} /></label>
        <label>DE<input value={de} onChange={(event) => setDe(event.target.value)} /></label>
        <button className="glass-btn" type="submit">Kaydet</button>
      </form>
      <ConfirmDialog
        open={pending !== null}
        title="Kayıt silinsin mi?"
        message="Kayıt silinsin mi?"
        confirmLabel="Sil"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const current = pending;
          setPending(null);
          if (current) void remove(current);
        }}
      />
    </div>
  );
}

function MemberList({
  groupId,
  members,
  onMove,
  onReload,
  onError,
  onDelete,
}: {
  groupId: number;
  members: Member[];
  onMove: (index: number, direction: -1 | 1) => void;
  onReload: () => void;
  onError: (message: string) => void;
  onDelete: (id: number) => void;
}) {
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [editing, setEditing] = useState<Member | null>(null);

  async function add() {
    const response = await p5("hq/site/team-members", {
      method: "POST",
      body: { group_id: groupId, full_name: name, title, linkedin_url: linkedin, position: members.length },
    });
    if (!response.ok) {
      onError(failureText(response.status, response.body));
      return;
    }
    onError("");
    setName("");
    setTitle("");
    setLinkedin("");
    onReload();
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const form = new FormData(event.currentTarget);
    const response = await p5(`hq/site/team-members/${editing.id}`, {
      method: "PUT",
      body: {
        group_id: groupId,
        full_name: String(form.get("full_name") ?? ""),
        title: String(form.get("title") ?? ""),
        linkedin_url: String(form.get("linkedin_url") ?? ""),
        ...profileFromForm(form, editing),
      },
    });
    if (!response.ok) {
      onError(failureText(response.status, response.body));
      return;
    }
    onError("");
    setEditing(null);
    onReload();
  }

  async function detailPhoto(id: number, file: File | null) {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    const response = await p5Form(`hq/site/team-members/${id}/detail-photo`, form);
    if (!response.ok) {
      onError(failureText(response.status, response.body));
      return;
    }
    onError("");
    onReload();
  }

  async function photo(id: number, file: File | null) {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    const response = await p5Form(`hq/site/team-members/${id}/photo`, form);
    if (!response.ok) {
      onError(failureText(response.status, response.body));
      return;
    }
    onError("");
    onReload();
  }

  return (
    <div>
      {members.map((member, index) => (
        <div className="web-row" key={member.id}>
          <span>{member.full_name}</span>
          <span>{member.title}</span>
          <button className="glass-btn-lite" type="button" aria-label="Fotoğraf" onClick={() => document.getElementById(`team-photo-${member.id}`)?.click()}>
            {member.photo_url ? <img src={member.photo_url} alt="" width={48} height={48} /> : "Fotoğraf"}
          </button>
          <input
            id={`team-photo-${member.id}`}
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              event.target.value = "";
              void photo(member.id, file);
            }}
          />
          <button className="glass-btn-lite" type="button" aria-label="Detay görseli" onClick={() => document.getElementById(`team-detail-photo-${member.id}`)?.click()}>
            {member.detail_photo_url ? <img src={member.detail_photo_url} alt="" width={48} height={48} /> : "Detay görseli"}
          </button>
          <input
            id={`team-detail-photo-${member.id}`}
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              event.target.value = "";
              void detailPhoto(member.id, file);
            }}
          />
          <button className="glass-btn-lite" type="button" onClick={() => setEditing(member)}>Düzenle</button>
          <button className="glass-btn-lite" type="button" onClick={() => onDelete(member.id)}>Sil</button>
          <button className="glass-btn-lite" type="button" onClick={() => onMove(index, -1)}>Yukarı</button>
          <button className="glass-btn-lite" type="button" onClick={() => onMove(index, 1)}>Aşağı</button>
          {editing?.id === member.id ? (
            <form className="web-grid" onSubmit={(event) => void save(event)}>
              <label>Ad soyad<input name="full_name" defaultValue={member.full_name} required /></label>
              <label>Unvan<input name="title" defaultValue={member.title} /></label>
              <label>LinkedIn<input name="linkedin_url" defaultValue={member.linkedin_url} /></label>
              <label>Kişi kimliği (detay adresi)<input name="external_id" type="number" min={1} defaultValue={member.external_id} /></label>
              <label>E-posta<input name="email" type="email" defaultValue={member.email} /></label>
              <label>Telefon bağlantısı<input name="phone_href" placeholder="tel:902323305330" defaultValue={member.phone_href} /></label>
              <label>Telefon etiketi<input name="phone_label" defaultValue={member.phone_label} /></label>
              <label>Biyografi (TR)<textarea name="bio_html" rows={6} defaultValue={member.bio_html} /></label>
              <label>Biyografi (EN)<textarea name="bio_en" rows={4} defaultValue={member.translations.en?.bio_html ?? ""} /></label>
              <label>Biyografi (DE)<textarea name="bio_de" rows={4} defaultValue={member.translations.de?.bio_html ?? ""} /></label>
              <label>Sosyal medya (her satır: ağ https://adres)<textarea name="social" rows={3} defaultValue={socialText(member.social)} /></label>
              <button className="glass-btn" type="submit">Kaydet</button>
              <button className="glass-btn-lite" type="button" onClick={() => setEditing(null)}>Kapat</button>
            </form>
          ) : null}
        </div>
      ))}
      <div className="web-grid">
        <label>Ad soyad<input value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Unvan<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>LinkedIn<input value={linkedin} onChange={(event) => setLinkedin(event.target.value)} /></label>
        <button className="glass-btn" type="button" onClick={() => void add()}>Kaydet</button>
      </div>
    </div>
  );
}

function asGroup(row: Record<string, unknown>): Group {
  const translations = isRecord(row.translations) ? row.translations as Group["translations"] : {};
  return { id: Number(row.id), heading: textOf(row, "heading"), translations, position: Number(row.position) || 0 };
}

function asMember(row: Record<string, unknown>): Member {
  return {
    id: Number(row.id),
    group_id: Number(row.group_id),
    full_name: textOf(row, "full_name"),
    title: textOf(row, "title"),
    linkedin_url: textOf(row, "linkedin_url"),
    photo_url: textOf(row, "photo_url"),
    detail_photo_url: textOf(row, "detail_photo_url"),
    external_id: typeof row.external_id === "number" ? String(row.external_id) : "",
    email: textOf(row, "email"),
    phone_href: textOf(row, "phone_href"),
    phone_label: textOf(row, "phone_label"),
    bio_html: textOf(row, "bio_html"),
    social: Array.isArray(row.social)
      ? row.social.filter(isRecord).map((item) => ({ network: textOf(item, "network"), href: textOf(item, "href") }))
      : [],
    translations: isRecord(row.translations) ? (row.translations as MemberTranslations) : {},
  };
}
