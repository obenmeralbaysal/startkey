"use client";

import { useEffect, useState, type ReactNode } from "react";

import { officeCall } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { EmptyState, ErrorNote } from "@/components/portal/common";
import styles from "@/components/portal/desk/education/education.module.css";
import { ownAwards, ownClubs, ownTrainings, type OwnAward, type OwnClub, type OwnTraining } from "@/lib/education";

export function EducationAwards() {
  const { officeId } = useOffice();
  const [trainings, setTrainings] = useState<OwnTraining[]>([]);
  const [awards, setAwards] = useState<OwnAward[]>([]);
  const [clubs, setClubs] = useState<OwnClub[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      officeCall("my/trainings", officeId),
      officeCall("my/awards", officeId),
      officeCall("my/clubs", officeId),
    ])
      .then(([trainingBody, awardBody, clubBody]) => {
        if (cancelled) return;
        setTrainings(ownTrainings(trainingBody));
        setAwards(ownAwards(awardBody));
        setClubs(ownClubs(clubBody));
        setError("");
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Kayıtlar alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [officeId, tick]);

  return (
    <div className={styles.screen}>
      <h1>Eğitim ve Ödüllerim</h1>
      <p className="glass-muted">Yalnız sizin ve ofisinizin kayıtları. Bu ekran salt okunur.</p>
      {loading ? <p>Yükleniyor…</p> : null}
      {error ? <ErrorNote message={error} onRetry={() => setTick((value) => value + 1)} /> : null}
      {!loading && !error ? <>
      <Section title="Eğitimler" empty="Katıldığınız eğitim yok.">
        {trainings.map((item) => (
          <article key={item.id || item.title} className="glass-item">
            <p><strong>{item.title || "Eğitim"}</strong></p>
            <p className="glass-muted">{item.kind} · {item.online} · {item.startsAt || "Tarih yok"}</p>
            <p>{item.status} · {item.participation}</p>
          </article>
        ))}
      </Section>
      <Section title="Ödüller" empty="Size veya ofisinize verilmiş ödül yok.">
        {awards.map((item) => (
          <article key={item.id || item.title} className="glass-item">
            <p><strong>{item.title || "Ödül"}</strong></p>
            <p className="glass-muted">{item.period || "Dönem yok"} · {item.grantedAt || "Tarih yok"}</p>
            {item.badge.startsWith("/") ? <img className={styles.photo} alt="" src={item.badge} /> : null}
          </article>
        ))}
      </Section>
      <Section title="Kulüpler" empty="Üyesi olduğunuz kulüp yok.">
        {clubs.map((item) => (
          <article key={item.id || item.name} className="glass-item">
            <p><strong>{item.name || "Kulüp"}</strong></p>
            <p className="glass-muted">{item.kind || "Kulüp"}</p>
          </article>
        ))}
      </Section>
      </> : null}
    </div>
  );
}

function Section({ title, empty, children }: { title: string; empty: string; children: ReactNode }) {
  const items = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  return (
    <section className="glass-card">
      <h2>{title}</h2>
      {items.length === 0 ? <EmptyState message={empty} /> : items}
    </section>
  );
}
