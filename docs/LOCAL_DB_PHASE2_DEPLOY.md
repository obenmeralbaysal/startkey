# StartKey yerel veritabanı kaldırma — 2. adım: bin-243 TEST kurulum notu

Hedef: yalnız **bin-243 TEST**. Reonix canlıya (tk-251) dokunulmaz.

Sıra önemlidir: **önce Reonix tarafı**, sonra StartKey.

## 1. Reonix TEST (bin-243)

1. Reonix PR'ını (ekip profil alanları) TEST'e al.
2. Migration'ı çalıştır (1 geri alınabilir migration):

   ```bash
   php artisan migrate --force
   ```

   `2026_12_23_040000_add_profile_fields_to_network_team_members` şu kolonları ekler:
   `external_id`, `email`, `phone_href`, `phone_label`, `bio_html`, `social` (json),
   `detail_photo_path`. Geri almak için: `php artisan migrate:rollback --step=1`.
3. Ekip üyelerinin profil alanlarını doldur (HQ site ekip yönetimi ekranı veya
   `PUT /api/v1/hq/site/team-members/{id}`): `external_id` eski kişi detay adresindeki
   kimliktir (örn. `/tr/kadro-detay/144/...` için `144`); boş bırakılırsa satır id'si kullanılır.
   Biyografi TR için `bio_html`, EN/DE için `translations.en.bio_html` / `translations.de.bio_html`.
   Detay görseli: `POST /api/v1/hq/site/team-members/{id}/detail-photo`.
4. Kontrol: `GET /api/v1/integrations/portal/site/team?locale=tr` yanıtında üyelerde
   `external_id`, `email`, `phone_href`, `phone_label`, `bio_html`, `social`, `detail_photo_url` görünmeli.

## 2. Eski StartKey PostgreSQL yedeği (kaldırmadan ÖNCE)

StartKey artık yerel veritabanı kullanmaz. Eski veri silinmeden önce yedek alınır:

```bash
cd <startkey TEST dizini>
mkdir -p /root/backups/startkey-test-local-db-phase2
# postgres servisi hâlâ çalışırken:
docker compose exec -T postgres pg_dump -U "${DB_USERNAME:-startkey}" -d "${DB_DATABASE:-startkey}" -Fc \
  > /root/backups/startkey-test-local-db-phase2/startkey-postgres-$(date +%Y%m%d-%H%M%S).dump
ls -lh /root/backups/startkey-test-local-db-phase2/
# yedeğin okunabildiğini doğrula:
docker compose exec -T postgres pg_restore -l < /root/backups/startkey-test-local-db-phase2/<dosya>.dump | head
```

Colocated kurulumda komutlara `-f docker-compose.yml -f docker-compose.behind-npm.yml` eklenir.
Yedek dosyası 0 bayt ise veya `pg_restore -l` hata verirse devam etme.

## 3. StartKey TEST kodu ve .env

1. StartKey PR'ını TEST'e al, imajları yeniden derle.
2. `.env` değişiklikleri:
   - `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` satırlarını kaldır
     (compose artık bunları api konteynerine vermez; verilse de kullanılmaz).
   - `SESSION_DRIVER=redis`, `QUEUE_CONNECTION=redis`, `CACHE_STORE=redis`.
   - `FORCE_DB_SEED` artık kullanılmaz, kaldırılabilir.
   - `REONIX_BASE_URL` ve `REONIX_PORTAL_KEY` dolu olmalı (tüm içerik Reonix'ten okunur).
3. API açılış betiği artık PostgreSQL beklemez, migrate/seed çalıştırmaz.

## 4. PostgreSQL servisini durdurma ve kaldırma

```bash
docker compose up -d --build --remove-orphans
docker compose ps            # postgres görünmemeli; redis, api, nginx, web çalışıyor olmalı
```

Yedek doğrulandıktan ve site kontrol edildikten sonra eski volume silinebilir:

```bash
docker volume ls | grep postgres-data      # örn. startkey_postgres-data
docker volume rm startkey_postgres-data
```

`docker compose down -v` kullanma; Redis ve diğer volume'lar da silinir.

## 5. Doğrulama

- `GET /api/v1/homepage?locale=tr` → 200
- `GET /api/v1/corporate?locale=tr&path=/tr/yonetim-kadrosu` → 200, `data.people` Reonix ekibinden
- `GET /api/v1/corporate?locale=tr&path=/tr/kadro-detay/144/halil-altunsu` → 200, biyografi/e-posta/telefon/sosyal medya dolu
- `GET /api/v1/corporate?locale=en&path=/en/people` ve `/de/people` → 200
- İletişim, bülten ve başvuru formları Reonix'e iletiliyor (201).
- `docker compose logs api` içinde veritabanı bağlantı hatası yok.

## Geri dönüş

1. StartKey'i önceki sürüme al.
2. Gerekirse yedeği geri yükle: postgres servisini eski compose ile başlatıp
   `pg_restore -U startkey -d startkey --clean < <yedek>.dump`.
3. Reonix migration'ını geri almak gerekirse Reonix TEST'te `php artisan migrate:rollback --step=1`
   (profil alanları silinir; önce yedek al).
