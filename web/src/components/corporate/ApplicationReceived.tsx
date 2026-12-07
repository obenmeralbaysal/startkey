"use client";

import { useEffect, useRef } from "react";

/** Large confirmation that replaces the application form after a 201. */
export function ApplicationReceived({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  return (
    <div
      ref={ref}
      role="status"
      className="border-2 border-[#198754] bg-white text-center [margin-bottom:calc(24px*var(--sk-scale,1))] [padding:calc(48px*var(--sk-scale,1))_calc(32px*var(--sk-scale,1))]"
    >
      <h2 className="m-0 font-heading text-[calc(40px*var(--sk-scale,1))] font-bold leading-tight text-[#198754]">
        {message}
      </h2>
    </div>
  );
}

export function ApplicationError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="text-center font-semibold text-[#dc3545] [margin-bottom:calc(16px*var(--sk-scale,1))] text-[calc(18px*var(--sk-scale,1))]"
    >
      {message}
    </div>
  );
}
