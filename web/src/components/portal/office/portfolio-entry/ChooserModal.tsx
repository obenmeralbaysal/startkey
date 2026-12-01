"use client";

import { ENTRY_COPY } from "@/lib/portfolio-entry";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { useOffice } from "@/components/portal/office/ui";
import { Sheet } from "@/components/portal/shell";

export type ChooserChoice = "sahibinden" | "manual" | "voice";

export function ChooserModal({
  open,
  onClose,
  onChoose,
}: {
  open: boolean;
  onClose: () => void;
  onChoose: (choice: ChooserChoice) => void;
}) {
  const { locale, notice } = useOffice();
  const copy = PORTAL_UX_COPY[locale].manual;
  const entry = ENTRY_COPY[locale];
  const cards: { id: ChooserChoice; title: string; hint: string }[] = [
    { id: "sahibinden", title: entry.importCard, hint: entry.importHint },
    { id: "manual", title: copy.detailed, hint: copy.detailedHint },
    { id: "voice", title: copy.voice, hint: copy.voiceHint },
  ];

  return (
    <Sheet open={open} title={copy.title} onClose={() => { onClose(); notice(copy.backToast); }} className="entry-chooser">
      <p className="glass-muted">{copy.prompt}</p>
      <div className="portfolio-choice-grid entry-chooser-grid">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            className="portfolio-choice"
            data-choice={card.id}
            onClick={() => {
              notice(card.title);
              onChoose(card.id);
            }}
          >
            <span>
              <strong>{card.title}</strong>
              <small>{card.hint}</small>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
