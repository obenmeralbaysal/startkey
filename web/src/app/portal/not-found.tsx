import type { Metadata } from "next";
import Link from "next/link";

import { NotFoundTitle } from "@/app/portal/NotFoundTitle";
import { Icon } from "@/components/portal/shell";
import { STARTKEY_LOGO_SRC } from "@/lib/startkey-brand";

export const metadata: Metadata = {
  title: "404",
};

export default function PortalNotFound() {
  return (
    <main className="glass-login">
      <NotFoundTitle title="Sayfa bulunamadı - Startkey Emlak Sistemi" />
      <section className="glass-panel glass-confirm">
        <img className="glass-logo" alt="Startkey" src={STARTKEY_LOGO_SRC} />
        <div className="glass-hero-icon"><Icon name="search" /></div>
        <h1>Sayfa yok</h1>
        <Link className="glass-btn" href="/portal">
          Giriş
        </Link>
      </section>
    </main>
  );
}
