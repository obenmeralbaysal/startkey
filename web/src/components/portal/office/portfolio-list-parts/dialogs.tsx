"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { advisorsFromTeam, officeCall } from "@/components/portal/office/api";
import { RemoteState, useRemote } from "@/components/portal/office/portfolio-detail/shared";
import { useOffice } from "@/components/portal/office/ui";
import { Button, ButtonLink, Input, Modal, SearchableSelect, Textarea } from "@/components/portal/ui";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { fill, PORTFOLIO_LIST_COPY } from "@/content/portfolio-list-copy";
import { missingFieldsMessage, revealMissingFieldSoon } from "@/lib/missing-fields";
import { missingForNextStage } from "@/lib/portfolio-card";
import { isRow, matchMeta, matchScore, matchTitle, rowList, str, yes } from "@/lib/portfolio-detail";
import { portfolioTitle, revisionNoteMissing, revisionPortfolioBody, revisionPortfolioPath, type PortfolioRow } from "@/lib/portfolio-list";
import { portfolioCreatorId } from "@/lib/portfolio-permissions";
import { withLang } from "@/lib/portal-ux";

import styles from "./portfolio-list.module.css";

type DialogProps = { row: PortfolioRow; onClose: () => void; onSaved: () => void };

const idOf = (row: PortfolioRow) => encodeURIComponent(String(row.id ?? ""));

export function useListCopy() {
  const { locale } = useOffice();
  return { copy: PORTFOLIO_LIST_COPY[locale], base: PORTAL_UX_COPY[locale].listings, locale };
}

/** Shared send: one request at a time, the server's own message on failure. */
function useSend(onDone: () => void) {
  const { officeId, notice } = useOffice();
  const { copy } = useListCopy();
  const [busy, setBusy] = useState(false);
  async function send(path: string, method: "POST" | "PUT", body: Record<string, unknown>, done: string) {
    if (busy) return;
    setBusy(true);
    try {
      await officeCall(path, officeId, { method, body });
      notice(done);
      onDone();
    } catch (error) {
      notice(`Hata: ${error instanceof Error && error.message ? error.message : copy.failed}`);
    } finally {
      setBusy(false);
    }
  }
  return { busy, send };
}

export function ConfirmModal({ title, body, confirm, busy, onConfirm, onClose }: { title: string; body: string; confirm: string; busy: boolean; onConfirm: () => void; onClose: () => void }) {
  const { copy } = useListCopy();
  return (
    <Modal open onClose={onClose} dismissible={!busy} title={title} footer={<><Button variant="secondary" disabled={busy} onClick={onClose}>{copy.cancel}</Button><Button loading={busy} onClick={onConfirm}>{confirm}</Button></>}>
      <p>{body}</p>
    </Modal>
  );
}

export function MissingModal({ row, onClose }: Omit<DialogProps, "onSaved">) {
  const { copy, locale } = useListCopy();
  const missing = missingForNextStage(row);
  const href = withLang(`/portal/office/portfolios/${idOf(row)}`, locale);
  return (
    <Modal open onClose={onClose} title={copy.missingTitle} subtitle={portfolioTitle(row)} footer={<><Button variant="secondary" onClick={onClose}>{copy.close}</Button><ButtonLink href={`${href}#${missing?.stage === "closing" ? "detay-yonetim" : "detay-bilgiler"}`}>{copy.goComplete}</ButtonLink></>}>
      <p>{copy.missingBody}</p>
      <ul className={styles.missingList}>{(missing?.labels ?? []).map((label) => <li key={label}>{label}</li>)}</ul>
    </Modal>
  );
}

const CALLER_FORM = "portfolio-caller-form";

export function CallerModal({ row, onClose, onSaved }: DialogProps) {
  const { copy } = useListCopy();
  const { busy, send } = useSend(() => { onSaved(); onClose(); });
  const [missing, setMissing] = useState<string[]>([]);
  const required = [["first_name", copy.firstName], ["last_name", copy.lastName], ["phone", copy.phone]] as const;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const read = (name: string) => String(data.get(name) ?? "").trim();
    const empty = required.filter(([name]) => read(name) === "").map(([name]) => name as string);
    setMissing(empty);
    if (empty.length > 0) {
      revealMissingFieldSoon(form, `[name="${empty[0]}"]`);
      return;
    }
    void send(`portfolios/${idOf(row)}/quick-lead`, "POST", { first_name: read("first_name"), last_name: read("last_name"), phone: read("phone"), ...(read("notes") ? { notes: read("notes") } : {}) }, copy.callerSaved);
  }

  const labels = required.filter(([name]) => missing.includes(name)).map(([, label]) => label);
  return (
    <Modal open onClose={onClose} dismissible={!busy} title={copy.callerTitle} subtitle={portfolioTitle(row)} footer={<><Button variant="secondary" disabled={busy} onClick={onClose}>{copy.cancel}</Button><Button type="submit" form={CALLER_FORM} loading={busy}>{copy.save}</Button></>}>
      <form id={CALLER_FORM} className={styles.form} noValidate onSubmit={submit}>
        {labels.length > 0 ? <p className={styles.alert} role="alert">{missingFieldsMessage(labels, copy.missingTitle)}</p> : null}
        <Input name="first_name" label={copy.firstName} required autoComplete="off" error={missing.includes("first_name") ? fill(copy.missingOne, { field: copy.firstName }) : undefined} />
        <Input name="last_name" label={copy.lastName} required autoComplete="off" error={missing.includes("last_name") ? fill(copy.missingOne, { field: copy.lastName }) : undefined} />
        <Input name="phone" label={copy.phone} required type="tel" inputMode="tel" autoComplete="off" error={missing.includes("phone") ? fill(copy.missingOne, { field: copy.phone }) : undefined} />
        <Textarea name="notes" label={copy.note} rows={3} maxLength={1000} />
      </form>
    </Modal>
  );
}

export function MatchesModal({ row, onClose }: Omit<DialogProps, "onSaved">) {
  const { copy, locale } = useListCopy();
  const remote = useRemote(`portfolios/${idOf(row)}/matches`);
  const items = isRow(remote.data) ? rowList(remote.data.data) : [];
  return (
    <Modal open onClose={onClose} title={copy.matchesTitle} subtitle={portfolioTitle(row)}>
      <RemoteState remote={remote} isEmpty={items.length === 0} empty={copy.matchesEmpty} />
      <ul className={styles.matchList}>
        {items.map((item) => (
          <li key={str(item.id)}>
            <div className={styles.boardText}><strong>{matchTitle(item)}</strong><small>{[matchMeta(item), matchScore(item) ? fill(copy.score, { score: matchScore(item) }) : ""].filter(Boolean).join(" · ")}</small></div>
            {yes(item.is_masked) ? null : <Link href={withLang(`/portal/office/demands/${str(item.id)}`, locale)}>{copy.openDemand}</Link>}
          </li>
        ))}
      </ul>
    </Modal>
  );
}

export function ReassignModal({ row, onClose, onSaved }: DialogProps) {
  const { copy } = useListCopy();
  const team = useRemote("team");
  const { busy, send } = useSend(() => { onSaved(); onClose(); });
  const [picked, setPicked] = useState("");
  const [asked, setAsked] = useState(false);
  const current = portfolioCreatorId(row);
  const people = advisorsFromTeam(team.data).filter((item) => String(item.id) !== current);
  const target = people.find((item) => String(item.id) === picked);

  function save() {
    if (!target) {
      setAsked(true);
      return;
    }
    void send(`portfolios/${idOf(row)}/reassign`, "PUT", { user_id: target.id }, fill(copy.reassigned, { name: target.name }));
  }

  return (
    <Modal open onClose={onClose} dismissible={!busy} title={copy.reassignTitle} subtitle={portfolioTitle(row)} footer={<><Button variant="secondary" disabled={busy} onClick={onClose}>{copy.cancel}</Button><Button loading={busy} onClick={save}>{copy.confirm}</Button></>}>
      <div className={styles.tall}>
        <SearchableSelect label={copy.reassignTo} required sortLocale disabled={team.loading || busy} value={picked} onChange={setPicked} options={people.map((item) => ({ value: String(item.id), label: item.name }))} error={asked && !target ? fill(copy.missingOne, { field: copy.reassignTo }) : undefined} />
        {team.error ? <RemoteState remote={team} empty="" isEmpty={false} /> : null}
      </div>
    </Modal>
  );
}

export function RevisionModal({ row, onClose, onSaved }: DialogProps) {
  const { base } = useListCopy();
  const { busy, send } = useSend(() => { onSaved(); onClose(); });
  const [note, setNote] = useState("");
  const [short, setShort] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const body = revisionPortfolioBody(note);
    if (revisionNoteMissing(note) || !body) {
      setShort(true);
      return;
    }
    void send(revisionPortfolioPath(String(row.id ?? "")), "POST", body, base.revisionSent);
  }

  return (
    <Modal open onClose={onClose} dismissible={!busy} title={base.revisionTitle} subtitle={portfolioTitle(row)} footer={<><Button variant="secondary" disabled={busy} onClick={onClose}>{base.cancel}</Button><Button type="submit" form="portfolio-revision-form" loading={busy}>{base.send}</Button></>}>
      <form id="portfolio-revision-form" onSubmit={submit} noValidate>
        <Textarea label={base.note} rows={4} required value={note} error={short ? base.noteRequired : undefined} onChange={(event) => { setNote(event.target.value); setShort(false); }} />
      </form>
    </Modal>
  );
}

export function ShareModal({ row, url, onClose }: { row: PortfolioRow; url: string; onClose: () => void }) {
  const { notice } = useOffice();
  const { copy } = useListCopy();
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      notice(copy.copied);
    } catch {
      // Clipboard may be closed; the link stays selectable in the field.
    }
  }
  return (
    <Modal open onClose={onClose} title={copy.shareTitle} subtitle={portfolioTitle(row)} footer={<><Button variant="secondary" onClick={onClose}>{copy.close}</Button><Button onClick={() => { void copyLink(); }}>{copy.copy}</Button></>}>
      <p>{copy.shareReady}</p>
      <Input label={copy.link} readOnly value={url} onFocus={(event) => event.target.select()} />
    </Modal>
  );
}
