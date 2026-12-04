import assert from "node:assert/strict";
import test from "node:test";

import { emailSettingsBody, outboundBody, preferencePutBody, sentListPath, togglePreference } from "./p12-email.ts";

test("an empty SMTP password is omitted so the saved one stays", () => {
  const saved = emailSettingsBody({
    display_name: "StartKey",
    reply_to: "ofis@example.com",
    signature: "İmza",
    smtp_host: "smtp.example.com",
    smtp_port: "587",
    smtp_username: "ofis",
    smtp_password: "",
    smtp_encryption: "tls",
  });
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  assert.equal("smtp_password" in saved.body, false);
  assert.equal(saved.body.smtp_port, 587);
  const replaced = emailSettingsBody({
    display_name: "",
    reply_to: "",
    signature: "",
    smtp_host: "",
    smtp_port: "",
    smtp_username: "",
    smtp_password: "yeni-gizli",
    smtp_encryption: "ssl",
  });
  assert.equal(replaced.ok, true);
  if (!replaced.ok) return;
  assert.equal(replaced.body.smtp_password, "yeni-gizli");
});

test("outbound mail and preference updates stay explicit", () => {
  const mail = outboundBody("a@example.com, b@example.com", "Konu", "Gövde");
  assert.equal(mail.ok, true);
  if (!mail.ok) return;
  assert.deepEqual(mail.body.emails, ["a@example.com", "b@example.com"]);
  assert.equal(outboundBody("not-an-email", "Konu", "Gövde").ok, false);
  const rows = togglePreference([
    { channel: "email", channel_label: "E-Posta", type: "internal_message", type_label: "Mesaj", enabled: true },
  ], "email", "internal_message");
  assert.equal(rows[0]?.enabled, false);
  assert.deepEqual(preferencePutBody(rows).preferences, [{ channel: "email", type: "internal_message", enabled: false }]);
  assert.equal(sentListPath({ q: "duyuru", date_from: "2026-12-01", date_to: "" }), "outbound-emails?q=duyuru&date_from=2026-12-01");
});
