# REOS P4 API (#3025)

Sözleşme StartKey portalı içindir. Tüm örnekler sahte veridir. HQ uçları dışarı e-posta, SMS veya ödeme göndermez. Hatırlatma zamanı `next_reminder_at` alanına yazılır; zamanı gelince yalnız panel bildirimi gider (OneSignal, e-posta ve SMS yok).

Yetki: franchise yöneticisi (kendi ağı) ve süper yönetici. Ofis yöneticisi ve danışman `403`. Başka ağın kaydı `404`. Kişisel veri (e-posta, telefon, IP) yalnız bu yetkili yanıtlardadır. Uygulama loglarında e-posta, telefon ve IP maskelenir.

Yanıt zarfı: `{ "status": "success", "data": ... }`. Hata: `{ "status": "error", "message": "..." }`.

Sayfalama (yeni listeler ve `GET hq/applications?page=`): `meta.current_page`, `per_page` (varsayılan 25, en fazla 100), `total`, `last_page`. `page` gönderilmeyen `GET /hq/applications` eskisi gibi en fazla 200 kayıt döner, `meta` yoktur.

XLSX dosya adı: `<rapor>-<yyyymmdd>.xlsx`. Filtre, liste/rapor ile aynıdır; export sayfa dilimini değil filtrenin tamamını alır. Kayıt yoksa dosya inmez: `422` ve `Dışa aktarılacak kayıt yok.`

Kimlik: HQ için `Authorization: Bearer`. Kariyer, ekspertiz ve gelen kutusu formları `portal.key` grubundadır: `X-Portal-Key`. Reonix limiter'ı ziyaretçi IP'si ve tür başına dakikada 30, ağ başına dakikada 600 istektir. Ağ, anahtarın ağıdır (`portal_network`). İstek gövdesindeki `network_id` ve `network_slug` yok sayılır. StartKey sunucusu ziyaretçi adresini `client_ip` ile iletir (`$request->ip()`; ham `X-Forwarded-For` okunmaz); değer geçerli IPv4 veya IPv6 ise kaydın `ip` alanına yazılır, aksi halde istek IP'si kullanılır. Aşımda Reonix `429` ve Türkçe `message` döner. StartKey bunu `429` olarak iletir ve yerel satır yazmaz; diğer Reonix hataları `503` kalır. Kariyer ve ekspertiz hata metni istekte `locale` yoksa Türkçedir.

## Sabit listeler

### Başvuru durumu (değişmedi)

`new`, `contacted`, `review`, `approved`, `rejected`.

### Takip durumu (`follow_up_status`)

| Anahtar | Etiket |
| --- | --- |
| basvuru_formu | Başvuru Formu |
| ilk_gorusme | İlk Görüşme |
| potansiyel | Potansiyel |
| cok_sicak | Çok Sıcak |
| sicak | Sıcak |
| gd_oneri | GD Öneri |
| takip | Takip |
| atil | Atıl |
| cevapsiz | Cevapsız |
| kara_liste | Kara Liste |
| cop_kutusu | Çöp Kutusu |

`status` ile bağımsızdır.

### Geliş kaynağı (`source`)

| Anahtar | Etiket |
| --- | --- |
| ofis_ziyareti | Ofis Ziyareti |
| fuar | Fuar |
| seminer | Seminer |
| telefon | Telefon |
| referans | Referans Kişi |
| google | Google |
| facebook | Facebook |
| instagram | Instagram |
| twitter | Twitter |
| linkedin | Linkedin |
| whatsapp | Whatsapp |
| dergi | Dergi |
| internet | İnternet |
| tv | TV |
| sinema | Sinema |
| radyo | Radyo |
| brosur | Broşür |
| gazete | Gazete |
| diger | Diğer |

### Öğrenim (`education_level`)

Anahtar `config/reos_p4.php` içindedir. Ekleme ve düzenlemede `Rule::in` ile doğrulanır; zorunludur. Eski serbest metin satırlar olduğu gibi kalır.

| Anahtar | Etiket |
| --- | --- |
| ilkokul | İlkokul |
| ortaokul | Ortaokul |
| lise | Lise |
| on_lisans | Ön Lisans |
| lisans | Lisans |
| yuksek_lisans | Yüksek Lisans |
| doktora | Doktora |

### Kariyer başvuru türü (`application_type`)

Portal formunda zorunlu. Liste dışı değer `422`.

| Anahtar | Etiket |
| --- | --- |
| danisman | Gayrimenkul Danışmanı |
| ofis_personeli | Ofis Personeli |
| yonetici | Yönetici |
| stajyer | Stajyer |
| diger | Diğer |

### Cinsiyet (`gender`)

Portal formunda opsiyonel (`nullable`). Liste dışı değer `422`.

| Anahtar | Etiket |
| --- | --- |
| kadin | Kadın |
| erkek | Erkek |
| belirtmek_istemiyorum | Belirtmek İstemiyorum |

Yanıtlarda `education_level_label`, `application_type_label` ve `gender_label` döner. Anahtar listede yoksa etiket ham değerdir.

`GET /api/v1/hq/p4/options` — aynı yetki. `education_levels`, `sources`, `follow_up_statuses`, `application_types`, `genders`. Her biri anahtar → Türkçe etiket, yukarıdaki sırada.

### 11 varsayılan adım (`network_id` null)

Sıra: Ön Görüşme Bilgileri (`on_gorusme_bilgileri`), Satış Uzmanına Yönlendirme (`satis_uzmanina_yonlendirme`), Müşteriye Yönlendirme (`musteriye_yonlendirme`), Mali ve Disc Analizleri (`mali_ve_disc_analizleri`), Genel Müdür Ara Değerlendirmesi (`genel_mudur_ara_degerlendirmesi`), Lokasyon Alternatifleri (`lokasyon_alternatifleri`), Ödeme Bilgisi (`odeme_bilgisi`), Genel Müdür Onayı (`genel_mudur_onayi`), Sözleşme (`sozlesme`), Lokasyon Seçimi (`lokasyon_secimi`), Ofis Oluşumu (`ofis_olusumu`).

`fields` şimdilik `null`. Ağın kendi satırı yoksa genel liste kullanılır. Ağ için ilk yazma, genel listeyi ağa kopyalar; genel satır değişmez.

Adım durumu: `pending` (Beklemede), `completed` (Tamamla).

### Gelen kutusu türleri

Tabloda: `contact`, `newsletter`, `training`, `brand_contact`, `offer`, `consultant_form`.

Sanal sekme: `listing_inquiry` (mevcut talep kaydı, `demands.source = listing_inquiry`). Okundu alanı yoktur; sayaç kayıt sayısıdır.

Danışman başvuruları ayrı tablodadır (`consultant_applications`); sayaç anahtarı `consultant_application`. Kariyer ve ekspertiz sayaç anahtarları `career` ve `appraisal` (okunmamış, ağ kapsamı).

Kayıt kanalı: `public_form`, `hq_manual`.

## Aday hattı

`GET /api/v1/hq/applications`

Filtre: `search`, `name`, `email`, `phone`, `network_id`, `status`, `follow_up_status`, `source`, `city`, `district`, `assigned_user_id`, `has_interview` (1/0), `referred_to_sales` (1/0), `office_formed` (1/0), `reminder_due=1`, `date_from`, `date_to` (`applied_at`, yoksa `created_at`), `page`, `per_page`.

`name`, `email` ve `phone` birbirine ve `search`'e AND ile eklenir. `name` ad soyadda, `email` e-postada kısmi eşleşir. `phone` karşılaştırması her iki tarafta yalnız rakamdır (boşluk, `+` ve parantez yok sayılır; Postgres `regexp_replace`). Aynı filtreler görüşme raporu ve aday/rapor dışa aktarma uçlarında da geçerlidir.

`GET /api/v1/hq/applications/assignees` — atanabilir satış uzmanları. Kullanıcının ağlarındaki franchise yöneticileri (`franchise_network_admins`) ve franchise personeli (`franchise_network_staff`). Süper yönetici tüm ağları görür. Yanıt `[{ "id": 4, "name": "Ag Yoneticisi" }]`, ada göre (`first_name`, `last_name`) sıralı. E-posta ve telefon yoktur.

`GET /api/v1/hq/applications/{id}`

Detayda sıralı `steps` (durum, kim, ne zaman), `follow_up_status`, `events`, atanan kişi.

```json
{
  "status": "success",
  "data": {
    "id": 1,
    "applicant_name": "Aday Örnek",
    "email": "aday@example.test",
    "phone": "+90 500 000 00 00",
    "status": "new",
    "follow_up_status": "potansiyel",
    "assigned_user_name": "Ag Yoneticisi",
    "steps": [{"key": "on_gorusme_bilgileri", "status": "completed", "completed_by_name": "Ag Yoneticisi"}],
    "events": [{"type": "follow_up", "from": "basvuru_formu", "to": "potansiyel"}]
  }
}
```

`POST /api/v1/hq/applications` — elle aday. Zorunlu: `first_name`+`last_name` (veya `applicant_name`), `email`, `phone`, `applied_at`, `education_level` (listedeki anahtar), `city`, `district`, `source`. `entry_channel` her zaman `hq_manual`. Ad ve soyad `applicant_name` alanına birleştirilir. Liste dışı `education_level` `422`.

`PUT /api/v1/hq/applications/{id}` — aynı alanlar, kısmi. Liste dışı `education_level` burada da `422`. `birth_date` ve `source_detail` (en fazla 200 karakter) isteğe bağlıdır; boş gelebilir.

`PUT /api/v1/hq/applications/{id}/status` — mevcut. `status`, `notes`, `rejection_reason`. Durum değişince `type=status` olay yazılır.

`POST /api/v1/hq/applications/{id}/convert-to-office` — `{ "office_name": "Ofis", "package": "kod" }`. `package` boş veya yoksa ağ varsayılanı. Başarılı olunca Ofis Oluşumu adımı `completed` olur.

`PUT /api/v1/hq/applications/{id}/follow-up` — `{ "follow_up_status": "potansiyel", "note": "Arandı" }`

`PUT /api/v1/hq/applications/{id}/assignment` — `{ "assigned_user_id": 4, "note": null }`. Kişi `GET .../assignees` listesinde olmalıdır. Listede yoksa `422`. `null` atamayı kaldırır.

`PUT /api/v1/hq/applications/{id}/reminder` — `{ "next_reminder_at": "2026-12-15T09:00:00+03:00", "reminder_note": "Ara" }`. Bu uç bildirim göndermez; `reminder_set_by` çağıran kullanıcı olur. `reminder_due=1` zamanı gelmiş olanları listeler.

Zamanı gelen kayıtlar `app:dispatch-franchise-reminders` ile işlenir (`everyFiveMinutes`, `withoutOverlapping`). Koşul: `next_reminder_at <= now()` ve (`reminder_notified_at` boş veya `reminder_notified_at < next_reminder_at`). Satır kilidi altında `reminder_notified_at = now()` yazılır; ikinci çalışma aynı hatırlatmayı tekrar göndermez. Tarih son bildiriden sonraya alınırsa süre gelince yeniden gider.

Alıcı: `assigned_user_id`, yoksa `reminder_set_by`. Bildirim `NotificationService::send(..., push: false)`. Başlık `Franchise aday hatırlatması`. Gövde yalnız aday adıdır (telefon ve e-posta yok). Veri: `application_id` ve `url` = `/portal/desk/basvurular/{id}`. Gönderimde `franchise_application_events.type = reminder` yazılır. E-posta, SMS ve OneSignal yoktur.

`POST /api/v1/hq/applications/{id}/notes` — `{ "note": "Not" }`

`POST /api/v1/hq/applications/{id}/interviews` — `{ "interviewed_at": "2026-12-01", "note": "Ofiste" }`. `type=interview`.

`POST /api/v1/hq/applications/{id}/steps/{stepId}/complete` ve `.../pending` — `{ "note": null }`

`GET /api/v1/hq/pipeline-steps?network_id=`

`POST /api/v1/hq/pipeline-steps` — `key`, `name`, `position`, `is_active`, `fields`, `network_id`.

`PUT /api/v1/hq/pipeline-steps/{id}` — ad, sıra, aktif, `fields`. Anahtar değişmez.

`POST /api/v1/hq/pipeline-steps/{id}/deactivate` — silmez, `is_active=false`.

## Rapor ve XLSX

`GET /api/v1/hq/applications/interview-report` — aynı aday filtreleri.

Kolonlar: Ad Soyad, Tarih (`applied_at`), Yönlendirilme Tarihi (ilk atama veya satış adımının tamamlanması), Franchise Satış Yöneticisi, Görüşme (sayı), İlk Görüşme Tarihi.

`GET /api/v1/hq/applications/export` — `adaylar-<yyyymmdd>.xlsx`. Kolonlar: Ad Soyad, E-posta, Telefon, İl, İlçe, Başvuru Durumu, Takip Durumu, Geliş Kaynağı (etiket), Satış Uzmanı, Ofis Oluşumu, Başvuru Tarihi, Öğrenim (etiket; anahtar yoksa ham değer).

`GET /api/v1/hq/applications/interview-report/export` — `gorusme-raporu-<yyyymmdd>.xlsx`

## Kariyer

`POST /api/v1/integrations/portal/career-applications` — `X-Portal-Key`. `multipart`: `full_name`, `email`, `mobile`, `application_type` (listedeki anahtar), `cv` (pdf/doc/docx, en fazla 5 MB, private disk). Opsiyonel: `birth_date`, `gender` (listedeki anahtar veya boş), `message`, `office_id`, `client_ip`. Anahtar yok veya yanlışsa `401`. Liste dışı `application_type` veya `gender` `422`.

Yanıt: `{ "status": "success", "data": { "id": 1 } }`

`GET /api/v1/hq/career-applications` — `search`, `office_id`, `application_type`, `read=read|unread|all`, `date_from`, `date_to`.

`POST /api/v1/hq/career-applications/{id}/read`

`GET /api/v1/hq/career-applications/{id}/cv` — dosya. CV yolu JSON'da dönmez; `cv_available` vardır.

`GET /api/v1/hq/career-applications/export` — `kariyer-basvurulari-<yyyymmdd>.xlsx`. Başvuru türü ve cinsiyet kolonlarında etiket yazılır; anahtar yoksa ham değer. JSON listede `application_type_label` ve `gender_label` vardır.

## Ekspertiz

`POST /api/v1/integrations/portal/appraisal-requests` — `X-Portal-Key`. Zorunlu: `full_name`, `phone`, `ada`, `pafta`, `parsel`, `address`. Opsiyonel: `email`, `requested_at`, `office_id`, `client_ip`. Anahtar yok veya yanlışsa `401`.

`GET /api/v1/hq/appraisal-requests`

`POST /api/v1/hq/appraisal-requests/{id}/read`

`GET /api/v1/hq/appraisal-requests/export` — `ekspertiz-talepleri-<yyyymmdd>.xlsx`

## Gelen kutusu

Tek tablo `hq_inbox_messages`: türler aynı kolonları paylaşır (ad, e-posta, telefon, konu, mesaj, JSON `payload`). İlan sorusu zaten talep olarak açıldığı için kopyalanmaz.

`POST /api/v1/integrations/portal/inbox/{type}` — `X-Portal-Key`. `type` yukarıdaki altı değer. `email` zorunlu. `contact` için `message` zorunlu. `newsletter` için ad zorunlu değil. Opsiyonel: `phone`, `subject`, `payload` (eğitim adı, dil, iletişim tercihi), `source_site`, `office_id`, `consultant_user_id`, `client_ip`. Anahtar yok veya yanlışsa `401`.

`newsletter` aynı e-posta ile ikinci kez gelirse Reonix `200` ve aynı `id` döner. StartKey relay'i 2xx cevabı başarı sayar ve ziyaretçiye yine başarı döner.

`GET /api/v1/hq/inbox` — `type`, `read`, `date_from`, `date_to`, `search`, `office_id`, `consultant_user_id`. `type` boşsa yalnız kutu tablosu. `type=listing_inquiry` talepleri salt okur.

`GET /api/v1/hq/inbox/counts` — tür başına okunmamış adet. `listing_inquiry` okundu tutmaz; değer kayıt sayısıdır. `consultant_application` danışman başvurularının okunmamış sayısıdır. `career` ve `appraisal` ilgili tabloların okunmamış, ağ kapsamındaki sayısıdır.

`POST /api/v1/hq/inbox/{id}/read` ve `.../unread`

`POST /api/v1/hq/inbox/read` — `{ "ids": [1, 2] }` veya `{ "all": true }` (query filtresiyle).

`GET /api/v1/hq/inbox/export` — `gelen-kutusu-<yyyymmdd>.xlsx`. İlan sorusu sekmesinde `ilan-sorulari-<yyyymmdd>.xlsx`.

## Danışman başvuruları

Mevcut `consultant_applications` kaydına `read_at` ve `ip` eklendi. Public/portal oluşturma IP'yi yazar.

`GET /api/v1/hq/consultant-applications` — `search`, `status`, `office_id`, `read`, tarih.

`POST .../{id}/read` ve `.../unread`

`GET .../export` — `danisman-basvurulari-<yyyymmdd>.xlsx`

## Yorum moderasyonu

Public sitede yalnız `status=approved` görünür (katalog danışman ucu). Mevcut süper yönetici uçları durur: `GET/POST /api/v1/admin/consultant-reviews`.

`GET /api/v1/hq/consultant-reviews` — `status` (`pending|approved|rejected|all`), `office_id`, `consultant_id`, `date_from`, `date_to`.

Kolonlar: danışman, ofis, ad, soyad, cep, e-posta, yorum, tarih, IP, yıldız, durum, kaynak (`source`; boşsa içe aktarma anahtarı varsa `catalogue_import`, yoksa `portal`).

`POST /api/v1/hq/consultant-reviews/{id}/decision`

```json
{ "decision": "approve" }
```

```json
{ "decision": "reject", "rejection_reason": "Uygun değil" }
```

Karar, mevcut admin ucuyla aynı durum ve denetim kaydını kullanır.

`GET /api/v1/hq/consultant-reviews/export` — `danisman-yorumlari-<yyyymmdd>.xlsx`
