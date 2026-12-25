import { SECTION_DENIED_TEXT } from "@/lib/portal-ux";
import { STARTKEY_LOGO_SRC } from "@/lib/startkey-brand";

export default function OfficeForbidden() {
  return (
    <main className="glass-login">
      <section className="glass-card">
        <img className="glass-logo" alt="Startkey" src={STARTKEY_LOGO_SRC} />
        <h2>Ayarlar</h2>
        <p>{SECTION_DENIED_TEXT}</p>
      </section>
    </main>
  );
}
