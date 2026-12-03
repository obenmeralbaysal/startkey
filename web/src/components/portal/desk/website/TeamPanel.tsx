"use client";

import { useCallback, useEffect, useState } from "react";

import { Skeleton } from "@/components/portal/office/ui";
import { moveItem, reorderPayload } from "@/lib/desk-website";

import { failureText, isRecord, itemsOf, p5, p5Form, textOf } from "./api";

type Group = { id: number; heading: string; translations: Record<string, { heading?: string }>; position: number };
type Member = { id: number; group_id: number; full_name: string; title: string; linkedin_url: string; photo_url: string };

export function TeamPanel() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState("");
  const [heading, setHeading] = useState("");
  const [en, setEn] = useState("");
  const [de, setDe] = useState("");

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
            <button className="glass-btn-lite" type="button" onClick={() => void reorder(moveItem(groups, index, -1), members)}>Yukarı</button>
            <button className="glass-btn-lite" type="button" onClick={() => void reorder(moveItem(groups, index, 1), members)}>Aşağı</button>
          </div>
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
          />
        </section>
      ))}
      <form className="web-grid" onSubmit={(event) => { event.preventDefault(); void addGroup(); }}>
        <label>Üst Başlık<input value={heading} onChange={(event) => setHeading(event.target.value)} required /></label>
        <label>EN<input value={en} onChange={(event) => setEn(event.target.value)} /></label>
        <label>DE<input value={de} onChange={(event) => setDe(event.target.value)} /></label>
        <button className="glass-btn" type="submit">Kaydet</button>
      </form>
    </div>
  );
}

function MemberList({
  groupId,
  members,
  onMove,
  onReload,
  onError,
}: {
  groupId: number;
  members: Member[];
  onMove: (index: number, direction: -1 | 1) => void;
  onReload: () => void;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [linkedin, setLinkedin] = useState("");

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
          {member.photo_url ? <img src={member.photo_url} alt="" width={48} height={48} /> : null}
          <input aria-label="Fotoğraf" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void photo(member.id, event.target.files?.[0] ?? null)} />
          <button className="glass-btn-lite" type="button" onClick={() => onMove(index, -1)}>Yukarı</button>
          <button className="glass-btn-lite" type="button" onClick={() => onMove(index, 1)}>Aşağı</button>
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
  };
}
