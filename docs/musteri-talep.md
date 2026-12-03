# Müşteri ve talep (P10, #3030)

Ofis müşteri listesi, Excel aktarımı, müşteri raporu ve Genel Merkez «Marka Talepleri» Reonix sözleşmesine göre vekil edilir. StartKey puan hesaplamaz ve Excel dosyasını kendisi üretmez.

## Adımlar

- Talep bulma (Genel Merkez): Marka Talepleri (varsayılan Aktif) → filtre → Talep Kartı. 3 adım. Yeni talep ve düzenleme yoktur.
- Müşteri aktarımı: Müşterilerim → Excel'den Aktar → dosya seç (önizleme kendiliğinden) → Aktar. 4 adım. Geri al onay ister. İpucu: Doğum Tarihi gg.aa.yyyy (yalnız yıl kabul edilmez, geçersiz tarih hata satırıdır); tutarlarda nokta binlik, virgül ondalık (1.500 veya 1.500,75; «1,500» belirsiz sayılır); CSV UTF-8 veya Windows-1254.
- Müşteri raporu menüde raporların yanındadır. 11 aşama sözleşmedeki sıradadır.

## API

- `api/routes/portal/customers.php`: önizleme multipart `contacts/import/preview`; şablon, hata raporu ve `contacts/export` xlsx geçişi. Sorgu anahtarları sözleşmedeki filtrelerle sınırlıdır.
- `contacts/report`, commit ve undo ofis vekilinden gider. `PortalSettings` bu yollar için ofis yöneticisi ve danışman (`owner`, `manager`, `office_manager`, `agent`) ister.
- `api/routes/portal/demands.php`: `desk/demands` liste, kart, eşleşme ve export. Yalnız Genel Merkez oturumu. `per_page` 100'ü aşarsa 422.

## Sözleşmede kullanılmayanlar

- StartKey tarafında XLSX üretici yok; dosya Reonix'ten geçer. Boş sonuç 422'si Reonix'tedir.
- Puan formülü yok. Boş puan «—» ve «Puan kuralı henüz belirlenmedi».
- HQ için oluşturma, güncelleme ve silme yok.
- Eşleşen portföy StartKey'te hesaplanmaz; `desk/demands/{id}/matches` varsa kartta gösterilir.
- İçe aktarma partisi StartKey tablosuna yazılmaz.
