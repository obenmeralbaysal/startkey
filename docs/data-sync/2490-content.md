# 2490 content sync (TEST only)

Do not run these commands against production, and do not run them from this worktree. Nothing here was executed against Reonix or against a StartKey database.

Source pages were read from https://startkey.com.tr on 2026-12-07. The site under test is https://startkey.sinapp.com.tr.

## What changes

### Management (StartKey CMS, not Reonix)

- Add person external id `602`, Melisa Aracı, role `Marmara Franchise Satış Yöneticisi`.
- Order on `/tr/yonetim-kadrosu`: after İlayda Timur Özdemir, before Dr. Melahet Berikan.
- English and German pages use the same Turkish role, matching the original.
- Photos: `/media/content/b6caec22-88fe-427e-bc34-4ee23f5df561-414x414.jpg` and `-574x574.jpg` (webp copies sit beside them).

### Champions (Reonix content)

September groups are replaced by the current original groups. Six photos per group, DOM order kept, two rows of three.

| Locale | Group 1 | Group 2 |
| --- | --- | --- |
| tr | Ekim Ayı Şampiyonları | III. Çeyrek Şampiyonları |
| en | Champions of October | III. Quarter Champions |
| de | Oktober-Champions | Champions des III. Quartals |

Champion external keys are `group-0`, `group-1`, … from the Turkish group order. A later full import rewrites those keys. It does not delete an older extra key.

### Announcements (Reonix content)

New rows, original order:

| External id | Date | Title |
| --- | --- | --- |
| 1543 | 3.12.2026 | Startkey Garden Çok Yakında Güzelbahçe, İzmir'de |
| 1542 | 2.12.2026 | Startkey Batı 2 Çok Yakında Karşıyaka, İzmir'de |
| 1541 | 1.12.2026 | Startkey Demas Çok Yakında Manisa, İzmir'de |
| 1539 | 24.11.2026 | Startkey Sakız Çok Yakında Çeşme, İzmir'de |
| 1535 | 9.11.2026 | Startkey Anzen Çok Yakında Beşiktaş, İstanbul'da |
| 1531 | 3.11.2026 | Startkey First Çok Yakında Karşıyaka, İzmir'de |

### Blog (Reonix content)

| External id | Date | Title |
| --- | --- | --- |
| 1252 | 1.11.2026 | Bizden Bize Haberler \| 40. Sayı |

### News heading (Reonix content)

The original Turkish page heading is still `Basında Biz`. The approved rename on our site is `Medyada Biz` for the Turkish list heading, breadcrumb, meta title, and category label. English stays `We in the Media`. German stays `In der Presse`. Navigation already used those labels.

### Trainings (Reonix content)

Add external id `387`, title `Piksel'den Portföy'e`, date `23.12.2026`, group `ongoing`, all three locales. Image `/media/content/5eec5946-5308-4287-930b-cb88f4275632.jpg`.

`355` (`Zihin Haritası`, 24.12.2026) stays `ongoing`.

The original upcoming list on 2026-12-07 is only `387` and `355`. The same original page now lists `383`, `386`, `384`, and `381` under completed, so their seed group is `completed`. They stay published. Drafting them would hide rows the original still shows.

`361`, `369`, `371`, and `373` are still in the seed (nothing is deleted) and are not on the original list. After import, set those four to `draft`.

## Commands

Paths below are the checkout devops imports from. `{NETWORK}` is the TEST network slug already used for StartKey content. No secret values belong in the command line.

### 1. People (StartKey API, TEST database)

```bash
php artisan db:seed --class=CorporateDataSeeder
```

Run inside the TEST API app, with that app's existing database environment. The seeder reads `database/data/corporate-seed.json`.

Idempotent: `updateOrCreate` on `external_id`. It updates the person's position and fields. It skips CMS page keys that already exist, so it does not overwrite edited corporate pages. It does not send people to Reonix.

### 2. Articles, champions, blog, trainings (Reonix TEST)

On the Reonix host:

```bash
php backend/scripts/build-startkey-content-bundle.php \
  --corporate=/path/to/startkey/api/database/data/corporate-seed.json \
  --academy=/path/to/startkey/api/database/data/academy-seed.json \
  --media-root=/path/to/startkey/web/public \
  --cache=/path/to/content-job/cache \
  --out=/path/to/content-job/cache/startkey-content-bundle.json

php artisan startkey:import-content \
  --network={NETWORK} \
  --bundle=/path/to/content-job/cache/startkey-content-bundle.json \
  --media-root=/path/to/startkey/web/public
```

`--dry-run` prints counts and writes nothing.

Idempotent upsert by external key. Today `StartkeyContentImporter::upsert` always sets `status` to `published`. A custom status in the seed JSON is dropped by the bundle builder. A later full import publishes again anything that was drafted after the previous import.

### 3. Draft the four trainings the original no longer lists

There is no portal-key command for this. After the import, on TEST, set status `draft` for network-content rows whose external keys are `361`, `369`, `371`, and `373`. Do not delete them. The franchise-admin route is `PUT /api/v1/admin/network-content/{id}` with `status=draft`. That route is not a portal-key devops command.

Do not draft `381`, `383`, `384`, or `386`. They are published and `completed`.

## Verify on https://startkey.sinapp.com.tr

- `/tr/yonetim-kadrosu` shows Melisa Aracı between İlayda Timur Özdemir and Dr. Melahet Berikan, with the photo, in tr, en, and de.
- `/tr/sampiyonlar` shows Ekim, then III. Çeyrek. Three equal photos per row, full width, not cropped. English and German titles match the table above.
- `/tr/duyurular` starts with the six titles in the table.
- `/tr/bloglar` shows `Bizden Bize Haberler | 40. Sayı`.
- `/tr/haberler` heading is `Medyada Biz`. `/en/haberler` is `We in the Media`. `/de/haberler` is `In der Presse`.
- `/tr/egitimlerimiz` upcoming is `387` then `355`. `381`, `383`, `384`, and `386` are under completed. `361`, `369`, `371`, and `373` are absent after the draft step.

## Reonix still needs

`StartkeyContentImporter::upsert` must keep a bundle status when the bundle says `draft` or `published` (default `published`). Until that ships, the draft step above is a follow-up, and the next full import sets those four rows back to `published`.
