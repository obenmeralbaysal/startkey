import tabs from "./nav.module.css";
import styles from "./portfolio-detail.module.css";

const SECTIONS = [
  ["detay-one-cikan", "Öne çıkanlar"],
  ["detay-ozellikler", "Özellikler"],
  ["detay-gecmis", "Geçmiş"],
  ["detay-evraklar", "Evraklar"],
  ["detay-bilgiler", "Bilgiler"],
  ["detay-konum", "Konum"],
  ["detay-randevular", "Randevular"],
  ["detay-arayanlar", "Arayanlar"],
  ["detay-malik", "Mülk sahibi"],
  ["detay-gorevler", "Görevler"],
  ["detay-yonetim", "Yayın ve kapanış"],
] as const;

export function DetailNav() {
  return (
    <nav className={styles.nav + " " + tabs.nav} aria-label="Portföy bölümleri">
      {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
    </nav>
  );
}
