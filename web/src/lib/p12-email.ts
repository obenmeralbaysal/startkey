export type EmailSettingsInput = {
  display_name: string;
  reply_to: string;
  signature: string;
  smtp_host: string;
  smtp_port: string;
  smtp_username: string;
  smtp_password: string;
  smtp_encryption: string;
};

export type EmailSettingsResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; message: string };

export function emailSettingsBody(input: EmailSettingsInput): EmailSettingsResult {
  const encryption = input.smtp_encryption.trim();
  if (encryption && encryption !== "tls" && encryption !== "ssl" && encryption !== "none") {
    return { ok: false, message: "Şifreleme tls, ssl veya none olmalıdır." };
  }
  const port = input.smtp_port.trim();
  let smtpPort: number | null = null;
  if (port) {
    smtpPort = Number(port);
    if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
      return { ok: false, message: "SMTP portu geçersiz." };
    }
  }
  const body: Record<string, unknown> = {
    display_name: input.display_name.trim(),
    reply_to: input.reply_to.trim(),
    signature: input.signature,
    smtp_host: input.smtp_host.trim(),
    smtp_username: input.smtp_username.trim(),
    smtp_encryption: encryption || "none",
  };
  if (smtpPort !== null) body.smtp_port = smtpPort;
  const password = input.smtp_password;
  if (password.trim()) body.smtp_password = password;
  return { ok: true, body };
}

export function outboundBody(to: string, subject: string, message: string): EmailSettingsResult {
  const emails = to.split(/[\s,;]+/).map((item) => item.trim()).filter(Boolean);
  if (emails.length === 0) return { ok: false, message: "Alıcı zorunludur." };
  if (emails.some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return { ok: false, message: "Alıcı adresi geçerli bir e-posta olmalıdır." };
  }
  if (!subject.trim()) return { ok: false, message: "Konu zorunludur." };
  if (!message.trim()) return { ok: false, message: "İçerik zorunludur." };
  return { ok: true, body: { emails, subject: subject.trim(), body: message.trim() } };
}

export type PreferenceRow = {
  channel: string;
  channel_label: string;
  type: string;
  type_label: string;
  enabled: boolean;
};

export function preferenceRows(payload: unknown): PreferenceRow[] {
  const root = record(payload);
  const data = record(root?.data) ?? root;
  const rows = data && Array.isArray(data.preferences) ? data.preferences : [];
  return rows.flatMap((item) => {
    const row = record(item);
    if (!row || typeof row.channel !== "string" || typeof row.type !== "string") return [];
    return [{
      channel: row.channel,
      channel_label: typeof row.channel_label === "string" ? row.channel_label : row.channel,
      type: row.type,
      type_label: typeof row.type_label === "string" ? row.type_label : row.type,
      enabled: row.enabled !== false,
    }];
  });
}

export function preferencePutBody(rows: PreferenceRow[]): { preferences: Array<{ channel: string; type: string; enabled: boolean }> } {
  return {
    preferences: rows.map((row) => ({ channel: row.channel, type: row.type, enabled: row.enabled })),
  };
}

export function togglePreference(rows: PreferenceRow[], channel: string, type: string): PreferenceRow[] {
  return rows.map((row) => (row.channel === channel && row.type === type ? { ...row, enabled: !row.enabled } : row));
}

export function sentListPath(filters: { q: string; date_from: string; date_to: string }): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.date_from.trim()) params.set("date_from", filters.date_from.trim());
  if (filters.date_to.trim()) params.set("date_to", filters.date_to.trim());
  const query = params.toString();
  return query ? `outbound-emails?${query}` : "outbound-emails";
}

function record(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}
