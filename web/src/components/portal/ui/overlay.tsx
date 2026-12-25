"use client";

import { X } from "lucide-react";
import { useId, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { IconButton } from "./button";
import { cx } from "./helpers";
import { useUiCopy } from "./locale";
import styles from "./ui.module.css";
import { useDialog } from "./use-dialog";

export type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  footer?: ReactNode;
  /** false: kayıt sürerken dışarı dokunma, Escape ve çarpı kapatmaz. */
  dismissible?: boolean;
  children: ReactNode;
};

function Dialog({ open, onClose, title, subtitle, footer, dismissible = true, children, side }: DialogProps & { side: boolean }) {
  const copy = useUiCopy();
  const id = useId();
  const panelRef = useDialog(open, onClose, dismissible);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className={cx(styles.backdrop, side && styles.backdropSide)} onPointerDown={(event) => { if (dismissible && event.target === event.currentTarget) onClose(); }}>
      <div ref={panelRef} className={side ? styles.drawer : styles.modal} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={subtitle ? `${id}-sub` : undefined} tabIndex={-1}>
        <header className={styles.dialogHead}>
          <div className={styles.rowText}>
            <h2 id={`${id}-title`} className={styles.dialogTitle}>{title}</h2>
            {subtitle ? <p id={`${id}-sub`} className={styles.rowSub}>{subtitle}</p> : null}
          </div>
          <IconButton label={copy.close} disabled={!dismissible} onClick={onClose}><X size={20} aria-hidden="true" /></IconButton>
        </header>
        <div className={styles.dialogBody} data-dialog-body="">{children}</div>
        {footer ? <footer className={styles.dialogFoot}>{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
}

/** Mobilde alttan açılır, masaüstünde ortada durur. */
export function Modal(props: DialogProps) {
  return <Dialog {...props} side={false} />;
}

/** Sağdan açılan yan pencere; alt düğmeler sabit kalır. */
export function Drawer(props: DialogProps) {
  return <Dialog {...props} side />;
}
