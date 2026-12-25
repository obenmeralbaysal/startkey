"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";

import { cx } from "./helpers";
import styles from "./ui.module.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "dangerSoft";
export type ButtonSize = "sm" | "md" | "lg";

type Look = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
};

function look({ variant = "primary", size = "md", fullWidth }: Look, className?: string) {
  return cx(styles.btn, styles[variant], styles[size], fullWidth && styles.full, className);
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & Look & { loading?: boolean };

export function Button({ variant, size, fullWidth, leftIcon, rightIcon, loading = false, className, disabled, type = "button", children, ...rest }: ButtonProps) {
  return (
    <button {...rest} type={type} className={look({ variant, size, fullWidth }, className)} disabled={disabled || loading} aria-busy={loading || undefined}>
      {loading ? <span className={styles.spin} aria-hidden="true" /> : leftIcon}
      {children}
      {loading ? null : rightIcon}
    </button>
  );
}

/** Başka sayfaya götüren düğme: görünüm düğme, davranış bağlantı. */
export function ButtonLink({ variant, size, fullWidth, leftIcon, rightIcon, className, children, ...rest }: ComponentProps<typeof Link> & Look) {
  return (
    <Link {...rest} className={look({ variant, size, fullWidth }, className)}>
      {leftIcon}
      {children}
      {rightIcon}
    </Link>
  );
}

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "title"> & {
  /** Zorunlu: ekran okuyucu adı ve ipucu. */
  label: string;
  variant?: ButtonVariant;
};

export function IconButton({ label, variant = "ghost", className, type = "button", children, ...rest }: IconButtonProps) {
  return (
    <button {...rest} type={type} className={cx(styles.btn, styles[variant], styles.iconBtn, className)} aria-label={label} title={label}>
      {children}
    </button>
  );
}
