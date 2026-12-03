"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { Sheet } from "@/components/portal/shell";

export function P4Sheet({
  open,
  title,
  onClose,
  children,
  className,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return createPortal(
    <Sheet open={open} title={title} onClose={onClose} className={className}>
      <div className="p4-sheet">{children}</div>
    </Sheet>,
    document.body,
  );
}
