"use client";

import { useState } from "react";

import type { CmsSlide } from "@/lib/site-cms";

export function CmsSlider({ slides }: { slides: CmsSlide[] }) {
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  if (!slide) return null;
  const href = slide.button_url && (slide.button_url.startsWith("/") || slide.button_url.startsWith("https://")) ? slide.button_url : "";

  return (
    <section className="sk-cms-slider" aria-roledescription="carousel">
      {slide.image_url ? <img src={slide.image_url} alt={slide.title || ""} /> : null}
      {slide.title ? <h2>{slide.title}</h2> : null}
      {slide.subtitle ? <p>{slide.subtitle}</p> : null}
      {href && slide.button_label ? <a href={href}>{slide.button_label}</a> : null}
      {slides.length > 1 ? (
        <div>
          <button type="button" onClick={() => setIndex((current) => (current - 1 + slides.length) % slides.length)}>
            ‹
          </button>
          <button type="button" onClick={() => setIndex((current) => (current + 1) % slides.length)}>
            ›
          </button>
        </div>
      ) : null}
    </section>
  );
}
