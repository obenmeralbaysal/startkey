"use client";

import { Building2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";

import { ConfirmButton } from "@/components/portal/office/ui";
import {
  Accordion, BrandLogo, Button, ButtonLink, Card, DataTable, DatePicker, Drawer, EmptyState, FilterChip, IconButton, Input, List, ListRow, Modal, MultiSelectBadges,
  PageHeader, Pagination, PriceInput, SearchableSelect, Select, Spinner, StatusBadge, Switch, Tabs, Textarea, UiLocaleProvider, type Column, type SelectOption,
} from "@/components/portal/ui";
import type { Locale } from "@/lib/locales";

const options = (labels: string[]): SelectOption[] => labels.map((label) => ({ value: label, label }));
const CITIES = options(["Zonguldak", "İstanbul", "Ankara", "İzmir", "Çanakkale", "Şanlıurfa", "Iğdır", "Bursa", "Antalya", "Uşak"]);
const TYPES = options(["Satılık", "Kiralık", "Devren"]);
const ROOMS = options(["1+0", "1+1", "2+1", "3+1", "4+1", "5+1", "6+1", "7+1"]);

type Row = { id: number; title: string; place: string; status: ReactNode; price: string };
const ROWS: Row[] = [
  { id: 1, title: "Örnek 3+1 daire", place: "Kadıköy, İstanbul", status: <StatusBadge tone="success">Aktif</StatusBadge>, price: "8.250.000 ₺" },
  { id: 2, title: "Örnek bahçeli villa", place: "Çeşme, İzmir", status: <StatusBadge tone="warning">Onay bekliyor</StatusBadge>, price: "24.900.000 ₺" },
  { id: 3, title: "Örnek ofis", place: "Çankaya, Ankara", status: <StatusBadge>Pasif</StatusBadge>, price: "45.000 ₺" },
];
const COLUMNS: Column<Row>[] = [
  { key: "title", header: "Portföy", primary: true, cell: (row) => row.title },
  { key: "place", header: "Konum", cell: (row) => row.place },
  { key: "status", header: "Durum", cell: (row) => row.status },
  { key: "price", header: "Fiyat", align: "end", cell: (row) => row.price },
];

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <div data-part={id}><Card title={title}><div style={{ display: "grid", gap: 16, minWidth: 0 }}>{children}</div></Card></div>;
}

const Line = ({ children }: { children: ReactNode }) => <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>{children}</div>;
const Grid = ({ children }: { children: ReactNode }) => <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>{children}</div>;

export function UiGallery({ locale }: { locale: Locale }) {
  const [city, setCity] = useState("İstanbul");
  const [district, setDistrict] = useState("");
  const [price, setPrice] = useState<number | undefined>(8250000);
  const [rooms, setRooms] = useState(["2+1", "7+1"]);
  const [tab, setTab] = useState<"all" | "sale" | "rent">("all");
  const [kind, setKind] = useState<"all" | "sale" | "rent">("sale");
  const [page, setPage] = useState(6);
  const [on, setOn] = useState(true);
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const tabs = [{ id: "all", label: "Tümü", count: 24 }, { id: "sale", label: "Satılık", count: 16 }, { id: "rent", label: "Kiralık", count: 8 }] as const;

  return (
    <UiLocaleProvider value={locale}>
      <main style={{ display: "grid", gap: 20, maxWidth: 1120, margin: "0 auto", padding: "24px 16px 64px", gridTemplateColumns: "minmax(0, 1fr)" }}>
        <div data-part="header" style={{ display: "grid", gap: 20 }}>
          <BrandLogo />
          <PageHeader
            icon={<Building2 size={32} />}
            title="Portföyler"
            subtitle="Ofisinizdeki ilanları yönetin"
            actions={<><Button variant="secondary">Dışa aktar</Button><Button leftIcon={<Plus size={18} aria-hidden="true" />}>Yeni portföy</Button></>}
          />
          <PageHeader title="Yeni talep" subtitle="Müşteri ve kriterler" onBack={() => undefined} step={{ current: 2, total: 3 }} />
        </div>

        <Part id="buttons" title="Düğmeler">
          <Line><Button>Kaydet</Button><Button variant="secondary">Vazgeç</Button><Button variant="ghost">Atla</Button><Button variant="danger">Sil</Button><Button variant="dangerSoft">Kaldır</Button></Line>
          <Line><Button size="sm">Küçük</Button><Button>Orta</Button><Button size="lg">Büyük</Button><Button loading>Kaydediliyor</Button><Button disabled>Kapalı</Button><ButtonLink href="/portal/ui-gallery" variant="secondary">Bağlantı</ButtonLink></Line>
          <Line><IconButton label="Düzenle"><Pencil size={18} aria-hidden="true" /></IconButton><IconButton label="Sil" variant="dangerSoft"><Trash2 size={18} aria-hidden="true" /></IconButton><IconButton label="Ekle" variant="primary"><Plus size={18} aria-hidden="true" /></IconButton></Line>
          <Button fullWidth>Tam genişlik</Button>
        </Part>

        <Part id="fields" title="Alanlar">
          <Grid>
            <Input label="Başlık" required placeholder="Örnek 3+1 daire" hint="En çok 80 karakter" />
            <Input label="Telefon" type="tel" defaultValue="0555 000" error="Telefon eksik: 10 hane yazın." />
            <Input label="Ara" type="search" leading={<Search size={18} aria-hidden="true" />} placeholder="Portföy ara" />
            <PriceInput label="Fiyat" value={price} onChange={setPrice} warning={price !== undefined && price < 1000 ? "Fiyat çok düşük görünüyor." : undefined} />
            <DatePicker label="Yetki bitişi" defaultValue="2027-02-10" />
            <Select label="İşlem türü" options={TYPES} defaultValue="Satılık" />
            <SearchableSelect label="İl" options={CITIES} value={city} onChange={setCity} sortLocale />
            <SearchableSelect label="İlçe" options={TYPES} value={district} onChange={setDistrict} error="İlçe seçin." />
            <Input label="Portföy no" value="SK-101" disabled readOnly />
          </Grid>
          <Textarea label="Açıklama" placeholder="Öne çıkan özellikler" />
          <MultiSelectBadges label="Oda sayısı" options={ROOMS} value={rooms} onChange={setRooms} limit={5} />
          <Grid>
            <Switch label="Ağda paylaş" description="Diğer ofisler ilanı görür" checked={on} onChange={(event) => setOn(event.target.checked)} />
            <Switch label="Fiyatı gizle" />
          </Grid>
        </Part>

        <Part id="tabs" title="Sekme, rozet ve süzgeç">
          <Tabs label="Portföy türü" tabs={tabs} current={tab} onChange={setTab} />
          <Tabs label="İşlem türü" variant="pill" tabs={tabs.map(({ id, label }) => ({ id, label }))} current={kind} onChange={setKind} />
          <Line><StatusBadge>Pasif</StatusBadge><StatusBadge tone="navy">Merkez</StatusBadge><StatusBadge tone="primary">Yeni</StatusBadge><StatusBadge tone="success">Aktif</StatusBadge><StatusBadge tone="warning">Onay bekliyor</StatusBadge></Line>
          <Line><FilterChip label="İstanbul" onRemove={() => undefined} /><FilterChip label="3+1" onRemove={() => undefined} /></Line>
        </Part>

        <Part id="data" title="Tablo ve sayfalama">
          <DataTable caption="Örnek portföyler" columns={COLUMNS} rows={ROWS} rowKey={(row) => row.id} />
          <Pagination page={page} pages={12} onPage={setPage} numbers />
          <Pagination page={1} pages={3} onPage={() => undefined} />
        </Part>

        <Part id="list" title="Liste ve açılır bölüm">
          <List label="Kişiler">
            <ListRow leading="ÖM" title="Örnek Müşteri" subtitle="0555 000 00 11" trailing={<StatusBadge tone="navy">Alıcı</StatusBadge>} href="/portal/ui-gallery" />
            <ListRow leading="DA" title="Deneme Alıcı" subtitle="0555 000 00 13" trailing={<Button size="sm" variant="secondary">Ara</Button>} />
          </List>
          <Accordion title="Konum bilgisi" description="İl, ilçe ve mahalle" badge={<StatusBadge tone="success">Tamam</StatusBadge>} defaultOpen><p>İstanbul / Kadıköy / Caferağa</p></Accordion>
          <Accordion title="Belgeler" description="Tapu ve yetki sözleşmesi"><p>Belge yok.</p></Accordion>
        </Part>

        <Part id="states" title="Boş durum ve yükleniyor">
          <EmptyState icon={<Search size={48} strokeWidth={1.5} />} title="Aramanıza uygun portföy yok" description="Süzgeçleri azaltıp yeniden deneyin." action={<Button variant="secondary">Süzgeçleri temizle</Button>} />
          <Spinner />
        </Part>

        <Part id="overlays" title="Pencereler">
          <Line><Button variant="secondary" onClick={() => setModal(true)}>Pencere aç</Button><Button variant="secondary" onClick={() => setDrawer(true)}>Yan pencere aç</Button><ConfirmButton label="Kaydı sil" message="Örnek kayıt kalıcı olarak silinir." onConfirm={() => undefined} /></Line>
        </Part>
      </main>

      <Modal open={modal} onClose={() => setModal(false)} title="Portföyü devret" subtitle="Örnek 3+1 daire" footer={<><Button variant="secondary" onClick={() => setModal(false)}>Vazgeç</Button><Button onClick={() => setModal(false)}>Devret</Button></>}>
        <Select label="Danışman" options={options(["Ada Deneme", "Can Deneme"])} placeholder="Danışman seçin" />
        <Textarea label="Not" />
      </Modal>
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Süzgeçler" subtitle="24 portföy" footer={<><Button variant="secondary" onClick={() => setDrawer(false)}>Temizle</Button><Button onClick={() => setDrawer(false)}>Uygula</Button></>}>
        <SearchableSelect label="İl" options={CITIES} value={city} onChange={setCity} sortLocale />
        <MultiSelectBadges label="Oda sayısı" options={ROOMS} value={rooms} onChange={setRooms} />
        <Switch label="Yalnız benim portföylerim" />
      </Drawer>
    </UiLocaleProvider>
  );
}
