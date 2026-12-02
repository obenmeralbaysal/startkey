# Raporlar (P1)

Genel Merkez masasında «Raporlar» yalnız HQ yöneticisine açıktır (`canSeeHq`: `is_admin` veya `franchise_admin`). Menüde görünmez ve doğrudan adres `DeskDenied` olur. Ofis yöneticisi ve danışman bu uçlara 403 alır.

Açılışta «Ciro/İşlem Raporları» seçilidir. Tarih varsayılanı Europe/Istanbul’a göre bu yılın 1 Ocak’ı ile bugündür; ofis «Tüm ofisler»dir. «Hedef (Ofis Karnesi)» dönemi içinde bulunulan `YYYY-MM`dir. Filtreler URL’de ve `localStorage` anahtarı `sk:filters:desk-report:<slug>` içinde kalır. Boş sonuç: «Bu filtreyle kayıt yok.»

## Raporlar

| Slug | Ad | Filtreler |
| --- | --- | --- |
| `ciro-islem` | Ciro/İşlem Raporları | `date_from`, `date_to`, `office_id`, `portfolio_type` (`sale`/`rent`), `report_type` (`office` varsayılan / `consultant`) |
| `kapama` | Kapama İşlemleri | `date_from`, `date_to`, `office_id`, `status` (`success` başarılı / `failure` başarısız), `closing_type` (`own` kendi sattı/kiraladı / `other` diğer) |
| `odeme` | Ödeme Raporları | `date_from`, `date_to`, `office_id`, `type` (`charge` borç / `collection` tahsilat / `adjustment` düzeltme) |
| `huni` | Müşteri Aşamaları | `date_from`, `date_to`, `office_id` |
| `hedef` | Hedef (Ofis Karnesi) | `period`, `office_id` |
| `ofis-kullanim` | Ofis Kullanım Raporu | `date_from`, `date_to` |
| `portfoy` | Portföy Raporları | `date_from`, `date_to`, `office_id`, `status` (portföy durumları, boş «Tümü»), `listing_type` (`sale` satılık / `rent` kiralık), `city_id` (serbest sayı; il listesi raporda sabit değil) |
| `musteri` | Müşteri Raporları | `date_from`, `date_to`, `office_id`, `stage` (`buyer`, `seller`, `contractor`, `tenant`, `landlord`, `portfolio_seeker`, `other`) |
| `talep` | Talep Raporu | `date_from`, `date_to`, `office_id`, `status` (`active`, `pending_closing_approval`, `closed`, `expired`) |

`huni` tablo olarak gösterilir. `charts.tsx` içinde aşama başına yatay çubuk bileşeni yoktur.

`musteri` ad, e-posta ve telefon yalnız bu HQ raporundadır. Loga yazılmaz.

## Uçlar

StartKey, oturum çereziyle Reonix `GET /api/v1/integrations/portal/desk/reports/{slug}` ve `…/{slug}/export` adresine iletir.

- `GET /api/v1/portal/desk/reports/{slug}` — JSON `{ data: { report, columns, rows, totals, meta } }`
- `GET /api/v1/portal/desk/reports/{slug}/export` — aynı filtreler, sayfasız `.xlsx`

İletilen sorgu anahtarları: `page`, `per_page`, `date_from`, `date_to`, `office_id`, `portfolio_type`, `report_type`, `status`, `closing_type`, `type`, `period`, `listing_type`, `city_id`, `stage`. Boş ve listedışı anahtarlar düşer.

Oturum yoksa 401. Upstream 401, 403, 404 ve 422 aynı durum kodu ve Türkçe `message` ile döner. Bilinmeyen slug: «Rapor bulunamadı.»

Excel dosya adı `<slug>-<yyyymmdd>.xlsx` (Europe/Istanbul). Üst bilgi satırı kolon etiketleridir. `totals` varsa altta «Toplam» satırı Reonix tarafında eklenir. Ekrandaki «Excel'e Aktar» aynı filtreleri kullanır; sayfa parametresi gitmez.

Metin hücrelerinde ilk karakter `=`, `+`, `-`, `@`, sekme veya CR ise önüne tek tırnak konur (`safeCellText`). Para ve sayı `<v>` olarak kalır. Yüzde kolonu kesirdir (`0.15` = %15): ekranda ×100, Excel biçimi `0.00%` (değer çarpılmaz, biçim çarpar).

## Ofis kapama listesi

Ofis portalı «Kapama listesi» `GET /api/v1/portal/office/reports/closings` ve `…/export` kullanır. Filtreler `from`, `to` ve `result` (`success` başarılı, `failure` başarısız). Danışman bu ekranı görmez; «Performansım» listesi aynı kalır. Dışa aktarma `X-Portal-Office` başlığını ofis çağrısıyla aynı gönderir.

## Yeni rapor

1. `web/src/components/portal/desk/reports/defs.ts` içine bir nesne ekle (slug, Türkçe ad, filtreler, `range`).
2. Reonix kayıt defterine aynı slug ile satır, kolon ve Excel çıktısını ekle.
3. Yeni sorgu anahtarı gerekiyorsa `PortalReportController` beyaz listesine de ekle.
