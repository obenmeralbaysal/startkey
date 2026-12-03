# Eğitim, ödül, kulüp (P13 / #3031)

## StartKey vekil

`api/routes/portal/education.php` HQ uçlarını `portal/desk/education/...` önekiyle Reonix `integrations/portal/desk/...` yoluna iletir. Dosya `api/routes/api.php` içinde portal oturum grubuna ada göre yüklenir; `api.php` bu pakette değiştirilmedi.

Ofis salt okunur uçlar `my/trainings`, `my/awards`, `my/clubs` `PortalPath` izin listesinin sonuna eklendi. `portal/office/{path}` yakalayıcısı bunları Reonix ofis API'sine geçirir. Katılımcı Excel'i bu ofis yakalayıcısından geçmez; masa vekili baytları ve `Content-Type` / `Content-Disposition` başlıklarını kendisi döner.

Kulüp logosu `multipart` alan `logo` (png, jpg, webp, en fazla 2 MB) ile kulüp oluşturma ve güncelleme isteğine eklenir. Kapak için ayrı bir yükleme ucu yok; eğitim kaydı `cover_path` metnini iletir.

## franchise_admin yazma

`AuthenticatePortalSession` değiştirilmedi. `PortalNetworkAccess::isReader`, `franchise_admin` ve `franchise_staff` için doğrudur. GET, HEAD ve OPTIONS dışındaki istekler denetleyiciye ulaşmadan 403 döner.

Vekil kapısı süper admin (`is_admin`) ve `franchise_admin` yazmasına izin verecek şekilde durur. `franchise_staff` ve ofis rolleri vekilde de 403 alır. `franchise_admin` yazması, P2'de middleware'e eklenen tek satırlık izne bağlıdır. Bu paket o satırı eklemez. İzin gelene kadar franchise admin yazma istekleri oturum middleware'inde kalır.

## Public form

StartKey public `TrainingApplication` akışı ve gelen kutusu bu pakette `POST desk/trainings/{id}/participants` ucuna bağlanmaz. Bağlama sonraki iştir. Public controller'lar ve site/CMS dosyaları değişmedi.

## Hakediş silme yolu

Manuel hakediş silme `DELETE portal/desk/education/awards/{id}/grants/{grant}` olarak Reonix `desk/awards/{id}/grants/{grant}` yoluna gider.
