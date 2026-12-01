export function openDebtOf(balance: number): number {
  return Number.isFinite(balance) && balance > 0 ? roundMoney(balance) : 0;
}

export function prepaidCredit(amount: number, openDebt: number): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }
  const extra = roundMoney(amount) - openDebtOf(openDebt);
  return extra >= 0.01 ? extra : 0;
}

export function overpayWarning(amount: number, openDebt: number, currency = "TRY"): string | null {
  const extra = prepaidCredit(amount, openDebt);
  if (extra <= 0) {
    return null;
  }
  return `Bu tutar açık borçtan fazla. ${formatTry(extra, currency)} peşin bakiye (cari alacağı) olarak kalır. Tahsilat kaydedilir.`;
}

export function collectConfirmMessage(amount: number, openDebt: number, currency = "TRY"): string {
  const base = `${formatTry(amount, currency)} tutarında havale/EFT tahsilatı kaydedilecek. Faturaya eşlenmez.`;
  const warning = overpayWarning(amount, openDebt, currency);
  return warning ? `${base} ${warning}` : base;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatTry(value: number, currency: string): string {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(Number.isFinite(value) ? value : 0);
}
