import styles from "./portfolio-detail.module.css";

const SECTIONS = [
  ["detay-bilgiler", "Bilgiler"],
  ["detay-ozellikler", "Özellikler"],
  ["detay-konum", "Konum"],
  ["detay-malik", "Mülk sahibi"],
  ["detay-evraklar", "Evraklar"],
  ["detay-arayanlar", "Arayanlar"],
  ["detay-randevular", "Randevular"],
  ["detay-gorevler", "Görevler"],
  ["detay-gecmis", "Geçmiş"],
  ["detay-yonetim", "Yayın ve kapanış"],
] as const;

export function DetailNav() {
  return (
    <nav className={styles.nav} aria-label="Portföy bölümleri">
      {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
    </nav>
  );
}
