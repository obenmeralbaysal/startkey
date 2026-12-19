# Finans (REOS P2, #3023)

Genel Merkez masasında «Finans» (`/portal/desk/finans`). Aidat ile aynı kapı: yalnız `canWrite` olan masa kullanıcısı bölümü görür. Ağ okuyucusu (`franchise_admin` / `franchise_staff` oturumu) StartKey'te salt okunurdur; finans POST/PUT/DELETE 403 döner. Ofis kullanıcısı ve danışman 403 alır. Çek ve senet ödeme yöntemi değildir; aidat tahsilatı EFT/havale olarak kalır.

Ödeme Ekle tutarı `min(fatura remaining, cari open_debt)` olur. `open_debt` 0 ise «Bu ofisin açık borcu yok.» görünür ve Kaydet kapalıdır. Kayıttan sonra fatura listesi ve cari satırı yenilenir. İstek mevcut `POST /api/v1/portal/dues/offices/{id}/collections` ucuna gider (`method`: `eft` veya `havale`). Yeni ödeme tipi yoktur.

## Ekranlar

| Sekme | Reonix | StartKey |
| --- | --- | --- |
| Ofis Fatura Yönetimi | `GET desk/finance/invoices` | `GET /api/v1/portal/desk/finance/invoices` |
| Ofis Cari Listesi | `GET desk/finance/cari` | `GET /api/v1/portal/desk/finance/cari` |
| Cari ekstre | `GET desk/finance/cari/{officeId}/statement` | `GET /api/v1/portal/desk/finance/cari/{officeId}/statement` |
| Banka Hesaplarım | `desk/finance/bank-accounts` | aynı yol, `portal/desk/finance/bank-accounts` |
| Çek Listesi / Senet Listesi | `desk/finance/instruments?kind=cek\|senet` | aynı yol |
| Ofis faturası | `GET hq/office/billing` (`bank_accounts`) | mevcut ofis vekili |
| Ofis cari ekstre | `GET hq/office/statement` | `GET /api/v1/portal/office/hq/office/statement` |

Fatura durumu: `open` Açık, `paid` Ödendi, `overdue` Vadesi geçti, `cancelled` İptal.

Çek/senet tahsilat geçişi: yalnız `beklemede` → `tahsil_edildi` veya `karsiliksiz`.

## Adımlar

| İş | Adım |
| --- | --- |
| Ödeme Ekle | 3: satırdaki «Ödeme Ekle» → kalan tutarı kontrol et → «Kaydet» |
| Ekstre yazdır | 3: «Cari Ekstre» → dönem (yıl başı–bugün hazır) → «Yazdır/PDF» |

`Yazdır/PDF` `window.print()` çağırır. Yazıcı görünümünde menü, üst çubuk ve filtre gizlenir.
