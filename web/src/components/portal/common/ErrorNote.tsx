"use client";

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <p className="sk-error-note" role="alert">
      <span>{message}</span>
      {onRetry ? (
        <button className="glass-btn-lite" type="button" onClick={onRetry}>
          Tekrar dene
        </button>
      ) : null}
    </p>
  );
}
