# Eğitim, ödül, kulüp (P13 / #3031)

## StartKey vekil

`api/routes/portal/education.php` HQ uçlarını `portal/desk/education/...` önekiyle Reonix `integrations/portal/desk/...` yoluna iletir. Dosya `api/routes/api.php` içinde portal oturum grubuna ada göre yüklenir; `api.php` bu pakette değiştirilmedi.

Ofis salt okunur uçlar `my/trainings`, `my/awards`, `my/clubs` `PortalPath` izin listesinin sonuna eklendi. `portal/office/{path}` yakalayıcısı bunları Reonix ofis API'sine geçirir. Katılımcı Excel'i bu ofis yakalayıcısından geçmez; masa vekili baytları ve `Content-Type` / `Content-Disposition` başlıklarını kendisi döner.

Kulüp logosu `multipart` alan `logo` (png, jpg, webp, en fazla 2 MB) ile kulüp oluşturma ve güncelleme isteğine eklenir. Kapak için ayrı bir yükleme ucu yok; eğitim kaydı `cover_path` metnini iletir.

## franchise_admin yazma

`AuthenticatePortalSession` değiştirilmedi. `PortalNetworkAccess::isReader`, `franchise_admin` ve `franchise_staff` için doğrudur. GET, HEAD ve OPTIONS dışındaki istekler denetleyiciye ulaşmadan 403 döner.

Vekil kapısı süper admin (`is_admin`) ve `franchise_admin` yazmasına izin verecek şekilde durur. `franchise_staff` ve ofis rolleri vekilde de 403 alır. `franchise_admin` yazması, P2'de middleware'e eklenen tek satırlık izne bağlıdır. Bu paket o satırı eklemez. İzin gelene kadar franchise admin yazma istekleri oturum middleware'inde kalır.

`Eğitim/Seminer`, `Ödüller` ve `Kulüpler` menüde kalır (`adminOnly` false). `franchise_staff` listeleri, detayı, katılımcıları ve dışa aktarmayı açar. Yazma düğmeleri `canWriteEducation` ile gizlenir: `is_admin` veya `franchise_admin` yazar, `franchise_staff` salt okur.

## Public form

`TrainingApplication` satırı oluşunca `TrainingApplication::created` kancası Reonix `POST /api/v1/integrations/portal/content/trainings/{external_id}/applications` yoluna `first_name`, `last_name`, `email` ve `phone` gönderir. Kapasite denetlenmez. Reonix 404, 5xx veya bağlantı hatası yerel başvuruyu değiştirmez; log yalnız başvuru kimliği ve `external_id` tutar. `base_url` veya `portal_key` boşsa çağrı yapılmaz. Public controller ve site/CMS dosyaları değişmedi. Kanca, public form ile gelen kutusu dahil her yeni satırı kapsar.

## P10 seçiciler ve birleştirme sırası

Ofis ve danışman seçicileri P10 PR #35'ten değişmeden kopyalandı: `web/src/components/portal/desk/hq-pages.tsx` (`useDeskOffices`, `useOfficeOptions`), `web/src/components/portal/office/api.ts` (`advisorsFromTeam`, `AdvisorOption`) ve `web/src/components/portal/office/advisors.tsx`. Bu üç dosya P10 ile aynıdır; birleştirmede çakışma bu kopyadan gelir. P13, P2 #33 (`franchise_admin` yazma izni) birleşmeden önce birleşmemelidir.

## Hakediş listesi

`GET portal/desk/education/awards/{id}/grants` Reonix `GET desk/awards/{id}/grants` listesini iletir (`{status, data:{rows, meta}}`). Satır alanları: `id`, `award_id`, `office_id`, `office_name`, `user_id`, `user_name`, `period`, `note`, `granted_at`. Silme numara kutusu yoktur; onay «Hakediş silinecek.» POST ve `DELETE portal/desk/education/awards/{id}/grants/{grant}` durur. Hakediş paneli `per_page=100` ister ve sayfaları `meta.total` tükenene kadar izler. P13, P2 #33 birleşmeden önce birleşmemelidir.

## Excel hata metni

`ExportButton` (`href`) başarısız yanıtta gövdeyi `exportFailureMessage` ile gösterir: `message` varsa o, boş/okunamaz ve 422 ise «Bu eğitimde indirilecek katılımcı yok.», aksi halde «Excel dosyası hazırlanamadı. Tekrar deneyin.» P10 PR #35 (birleşmemiş, `feat/3030-reos-p10-musteri-talep`) aynı dosyaya `headers` ve `label` ekler; bu paket o alanları almaz. Birleştirmede çakışma bu dosyadadır.

## Ödül başlığı ve merkez danışman listesi

Ödül yazmalarında vekil, `title` alanını Reonix `desk/awards` çağrısından önce yerelleştirilmiş diziye çevirir (`title.tr` ve diğer diller). `title_i18n` Reonix'e gitmez. Merkez danışman seçicisi `GET portal/desk/consultants` listesini tüm sayfalar ve `per_page=50` ile okur. Ofis vekilindeki üyelik kontrolü aynıdır; P10 dosyalarına dokunulmadı.
