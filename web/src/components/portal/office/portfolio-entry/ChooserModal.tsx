"use client";

import { ENTRY_COPY, listingFirst } from "@/lib/portfolio-entry";
import { PORTAL_UX_COPY } from "@/content/portal-ux";
import { useOffice } from "@/components/portal/office/ui";
import { Sheet } from "@/components/portal/shell";

export type ChooserChoice = "quick" | "sahibinden" | "manual" | "voice";

export function ChooserModal({
  open,
  onClose,
  onChoose,
}: {
  open: boolean;
  onClose: () => void;
  onChoose: (choice: ChooserChoice) => void;
}) {
  const { office, locale, notice } = useOffice();
  const copy = PORTAL_UX_COPY[locale].manual;
  const entry = ENTRY_COPY[locale];
  const first = listingFirst(office.sahibinden_intake_order);
  const cards: { id: ChooserChoice; title: string; hint: string; recommended: boolean }[] = first
    ? [
        { id: "sahibinden", title: entry.sahibindenCard, hint: entry.sahibindenHintFirst, recommended: true },
        { id: "quick", title: copy.quick, hint: entry.quickHintFirst, recommended: false },
        { id: "manual", title: copy.detailed, hint: copy.detailedHint, recommended: false },
        { id: "voice", title: copy.voice, hint: copy.voiceHint, recommended: false },
      ]
    : [
        { id: "quick", title: copy.quick, hint: copy.quickHint, recommended: true },
        { id: "sahibinden", title: entry.sahibindenCard, hint: entry.sahibindenHint, recommended: false },
        { id: "manual", title: copy.detailed, hint: copy.detailedHint, recommended: false },
        { id: "voice", title: copy.voice, hint: copy.voiceHint, recommended: false },
      ];

  return (
    <Sheet open={open} title={copy.title} onClose={() => { onClose(); notice(copy.backToast); }} className="entry-chooser">
      <p className="glass-muted">{copy.prompt}</p>
      <div className="portfolio-choice-grid entry-chooser-grid">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            className={card.recommended ? "portfolio-choice is-recommended" : "portfolio-choice"}
            data-choice={card.id}
            onClick={() => {
              notice(card.title);
              onChoose(card.id);
            }}
          >
            <span>
              <strong>
                {card.title}
                {card.recommended ? <em className="entry-recommended">{entry.recommended}</em> : null}
              </strong>
              <small>{card.hint}</small>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
