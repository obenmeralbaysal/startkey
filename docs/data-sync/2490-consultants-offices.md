# 2490 consultants and offices (TEST only)

Do not run the import against production. This worktree did not call the catalogue import, and it did not write a Reonix database.

Compared on 2026-12-07:

- Original lists: https://startkey.com.tr — 1145 consultant cards, 87 offices.
- Test site: https://startkey.sinapp.com.tr — 1085 people plus 85 office cards on `/tr/danismanlar` (1170 rows), 85 offices on `/tr/ofisler`.

The public test-site URL uses the Reonix user id or office id. It does not use the original external id, so the lists were matched on display name. `api/database/data/offices-seed.json` is gitignored because it holds phone numbers and email addresses. It was not in this clone before this crawl. There is no earlier seed in this worktree to diff against.

49 original consultant cards are an office under a name ending in `Gayrimenkul` (for example `1872 Gayrimenkul`). The test site shows those offices as office cards, not as extra people. They are not in the new-people table.

## New offices

These are on the original office list and not on the test site, except Yön, which is a rename. Seed external ids are from the office crawl in this worktree. Import key: `office:{externalId}`.

| Slug | Name | Original external id |
| --- | --- | --- |
| anzen | Anzen | 20702 |
| bati2 | Batı 2 | 20828 |
| demas | Demas | 20716 |
| first | First | 20675 |
| garden | Garden | 20835 |
| sakiz | Sakız | 20787 |
| yon | STARTKEY YÖN | 18030 |

`yon` is already on the test site as `Yön` (`/tr/ofisler/254/yon`). The import updates that office's name when the stored import key is `office:18030`. Do not unpublish it.

## Departed offices

On the test site, not on the original list. The id is the Reonix office id in the public URL. Do not delete the row. Set `portal_presence` to `passive`.

| Test-site id | Name | Public path |
| --- | --- | --- |
| 200 | İlke | /tr/ofisler/200/ilke |
| 220 | Parla | /tr/ofisler/220/parla |
| 222 | Pearl | /tr/ofisler/222/pearl |
| 247 | Vadi | /tr/ofisler/247/vadi |

## Same display name, more than one original id

The original list has two or three cards with the same name, and the test site has one. The new-consultant table includes the surplus only. The other original id may already be the person on the test site. The crawl imports every current original id. An existing `consultant:{id}` key is updated. A new key is inserted.

| Name | Original ids | On test site |
| --- | --- | --- |
| Adnan Bulu | 38349, 38345 | 1 |
| Ali Hökenek | 24608, 40862 | 1 |
| Cankan Aktenk | 16489, 41662 | 1 |
| Cevdet Kömürcüoğlu | 31957, 40728 | 1 |
| Emel Koç | 40173, 39719 | 1 |
| Emrah Işıkcı | 40944, 41135 | 1 |
| Ethem Aka | 40729, 39544 | 1 |
| Eylül Yalçınkaya | 31940, 42532 | 1 |
| Fahrettin Dilek | 29353, 23694 | 1 |
| Müjde Uygur | 27716, 41750, 20952 | 1 |
| Nihat Algan | 16387, 41661 | 1 |
| Timur Koç | 23876, 29354 | 1 |

## New consultants

Count: 101. Reference id is the id in the original URL `/tr/danismanlar/{id}/`. Office name is from that person's original Turkish detail page.

| Original id | Name | Office |
| --- | --- | --- |
| 42458 | Abdullah Gülmak | Platin |
| 42277 | Adile Koşar | Ref 2 |
| 38345 | Adnan Bulu | Zeta |
| 42272 | Akif Kuzucuoğlu | First |
| 42462 | Ali Aslanhan | Final |
| 42290 | Ali Büke | Umay |
| 40862 | Ali Hökenek | A Plus 2 |
| 24665 | Ali İrfan Kaynak | Kaynak |
| 42266 | Almıla Kaşıkcı | First |
| 42513 | Ataman Özdemir | Pelit |
| 42561 | Aydan Dönmez | First |
| 42420 | Aysen Dönmez | Akın |
| 34965 | Ayşenur Sözer | Zirve |
| 42316 | Bahar Erce | Anzen |
| 42321 | Barış Kara | Little |
| 42580 | Berat Çınar | Pars |
| 42364 | Berkan Besen | Laya |
| 42539 | Berkant Şen | Final |
| 42557 | Bilal Badak | Maya 2 |
| 37687 | Burak Baytu | Baytu Realty |
| 42402 | Cahit Ergül | Sirius |
| 41662 | Cankan Aktenk | Maya 2 |
| 42288 | Cansu Üsal | Umay |
| 42264 | Cem Elitaş | First |
| 42274 | Cemile Şalgam | First |
| 40728 | Cevdet Kömürcüoğlu | Ref 2 |
| 42471 | Cihan Certel | Sakız |
| 42366 | Cüneyt Orkun Artem | Maya 2 |
| 42284 | Defne Güzey Karakaya | City |
| 42560 | Deniz Burcu Adıtatar | Marin |
| 42390 | Deniz Solmaz | Macro |
| 42331 | Derya Eskihisarli | Yalı 2 |
| 42260 | Derya Tütüncüoğlu | First |
| 42387 | Derya Çetin | Life |
| 29460 | Dilara Öztürk | Ege |
| 42275 | Dilber Çelik | First |
| 42406 | Doğukan Okcu | Demas |
| 39719 | Emel Koç | Sembol |
| 42484 | Emin Gürlek | Demas |
| 41135 | Emrah Işıkcı | Vega |
| 42361 | Emrah Öztürk | Çözüm |
| 42545 | Erkan Koçbaş | Haktan |
| 39544 | Ethem Aka | Sembol |
| 42532 | Eylül Yalçınkaya | Batı 2 |
| 23694 | Fahrettin Dilek | Kuzey |
| 42270 | Gamze Karaböce | First |
| 42540 | Gökhan Türkay | Final |
| 42265 | Güler Tükenmez Selçuk | First |
| 42256 | Hakan Zayim | Zirve |
| 42407 | Hasan Talha İşçimen | Demas |
| 42269 | Hilmi Bülbül | First |
| 42385 | Hira Küçükgökçe | Focus |
| 42202 | İlker Yazıcı | Hayat |
| 39229 | İlknur Kozak Yavuz | Ref 2 |
| 42554 | İltem Tunç | Garden |
| 42542 | İlyas Yanıker | Haktan |
| 42355 | İrem Başargan | Yalı |
| 42259 | İsmail Erman Gürsel | First |
| 42258 | Kamer Baş | Evka 3 |
| 39228 | Kenan Yavuz | Ref 2 |
| 42408 | Kübra Yıldız | Demas |
| 42459 | Mehmet Şahin | Demas |
| 42536 | Melike Civir | Sui's |
| 29806 | Meral Akın | Akın |
| 30780 | Mert Toptaş | Final |
| 42455 | Murat Coşkun | Demas |
| 42343 | Musa Coşkun | Demas |
| 42483 | Mustafa Coşkun | Demas |
| 41750 | Müjde Uygur | Yalı Vira |
| 20952 | Müjde Uygur | Yalı |
| 42201 | Müjgan Yazıcı | Hayat |
| 41661 | Nihat Algan | Maya 2 |
| 42500 | Nilgün Tanrıkulu | Hayat |
| 42267 | Nur Taşkan | First |
| 42401 | Nurhan Eker | Sirius |
| 42367 | Pelin Balaban | Kuzey |
| 39673 | Pelin İnkaya | Lider |
| 40583 | Pelingül Yalçın | Pars |
| 42405 | Rabia Yolcu | Demas |
| 42559 | Remzi Yılmaz | First |
| 42249 | Reza Zamini | Sirius |
| 42263 | Rukiye Varol Canoğlu | First |
| 42392 | Sevda Doğan | Life |
| 42253 | Sevil Albahar Güler | Puzzle |
| 42257 | Sevilay Aker | Zirve |
| 42424 | Sinem Uçar | Akın |
| 42323 | Susen Gözde Helvacızade | Maya 2 |
| 42547 | Süleyman Düdükçü | Umay |
| 42281 | Tezcan Okay | Yalı Vira |
| 42279 | Tijen Özkol | First |
| 42250 | Tilbe Arpat | Final |
| 29354 | Timur Koç | Kuzey2 |
| 42454 | Tugay Akçıl | Demas |
| 42509 | Umut Kaça | Çözüm |
| 42262 | Vesile Altun | First |
| 42553 | Yiğit As | Haktan |
| 42546 | Zeynep Timur | Macro |
| 42409 | Çağlar Güler | Marin |
| 42280 | Çisem Horasan | Maya 2 |
| 42404 | Özer Volkan Kıvrak | Demas |
| 42298 | Şebnem Kaplan | Yalı 2 |

## Departed consultants

Count: 90. These names are on https://startkey.sinapp.com.tr and not on the original list. The id is the id in the test-site URL. That id is the Reonix user id, not the original external id. Office name is the `location` field on the test-site card.

| Test-site id | Name | Office |
| --- | --- | --- |
| 2152 | Ali Heidari | Ref 2 |
| 2167 | Arşın Yayman | Zeta 2 |
| 2181 | Aycan Karadağ | İlke |
| 2200 | Aysun Gürbüz | Parla |
| 2212 | Aytaç Tutkun | Ata |
| 2211 | Ayşenur Gökbudak | Final |
| 2229 | Barkın Kesici | Astra |
| 2233 | Bedirhan Özdemir | Rose |
| 2236 | Belgin Gölge | Sirius |
| 2238 | Berk Banuş | Ref 2 |
| 2246 | Berna Gündoğar | Marin |
| 2258 | Buket Şenay | Puzzle |
| 2260 | Burak Gökçe | İlke |
| 2268 | Burçak Kayacan | Puzzle |
| 2274 | Büşra Öztürk Alataş | Focus |
| 2282 | Canan Dönmez | Pera |
| 2296 | Cemal Atılgan | Platin |
| 2353 | Dilek Esirtgen | Final |
| 2350 | Dilek Haldenbilen | Parla |
| 2364 | Duygu Can Gülışık | Parla |
| 2362 | Duygu Evren | Yön |
| 2371 | Ebru Kurt | Parla |
| 2402 | Emre Gezgin | Zeta 2 |
| 2430 | Esra Daşkıran | Maya |
| 2434 | Evren Karakaya | İlke |
| 2438 | Evrim Azlağ | Pelit |
| 3098 | Ferhat Türksoy | Vadi |
| 2472 | Furkan Yıldırım | Yön |
| 3100 | Fırat Yıldırım | İlke |
| 2478 | Gamze Azov | Time |
| 2486 | Gökay Ay | İlke |
| 3106 | Gül Paycı | Parla |
| 3110 | Hamdi Sarı | Pelit |
| 2548 | Harika Yaparoğlu | City |
| 2550 | Hasan Dayıoğulları | Anka |
| 2556 | Havva Tufan | Ref |
| 2568 | Hüseyin Gegeroğlu | Ref |
| 2587 | İncisu Birinci | Focus |
| 2604 | Kaderhan Yaşar | Zirve |
| 2606 | Kadir Kurtuluş Karakaya | Sembol |
| 2611 | Kemal Yıldız | Zeta |
| 2624 | Leyla Baş | Tim |
| 3217 | Leyla İsayeva | Akın |
| 2632 | Mahmut Kebabçı | Trend |
| 2660 | Meltem Çağlar | Ege |
| 2708 | Mustafa Aydın Kanber | İlke |
| 2729 | Nermin Kayacan | Puzzle |
| 2738 | Nezih Çarpıkoğlu | Pera |
| 2741 | Nihan Atmaca | Puzzle |
| 2749 | Niyazi Saraç | İlke |
| 3247 | Oben Test Broker | Ref |
| 3248 | Oben Test Danışman | Ref |
| 2768 | Onur Öztürk | Yalı 2 |
| 2772 | Orçun Uluz | Artı |
| 2780 | Ozan Güncü | Macro |
| 2761 | Oğulcan Sevim | Premium |
| 2763 | Oğuzhan Alpay | Sembol |
| 1075 | Portal Test | 1872 |
| 2820 | Pınar Barım | Akın |
| 2825 | Rasim Çavuş | İlke |
| 2838 | Savaş Aldemir | Casa |
| 2852 | Selda Tırak | Yalı Vira |
| 2859 | Selinay Eski | Akın |
| 2862 | Selman Senindikoğlu | Zeta 2 |
| 2865 | Semih Bay | Sembol |
| 2873 | Sercan Sarı | Premium |
| 2886 | Serkan Güzhan | Final |
| 3225 | Seçil Sevgener | Marin |
| 2904 | Sidel Özzehir | Time |
| 2907 | Sinan Hışman | Anka |
| 3170 | Sinem Batumlu | Parla |
| 2921 | Süleyman Uzelli | Umay |
| 3229 | Tolga Vardar | Life |
| 2953 | Tuğba Aratlı | Sui's |
| 3182 | Vildan Adın | Marin |
| 2976 | Volkan Özer | Mavi |
| 2989 | Yasemin Günana | İlke |
| 2986 | Yasemin Tellioğlu | Parla |
| 2992 | Yasin Gündoğmuş | İlke |
| 3002 | Yeliz Demirci | Puzzle |
| 3004 | Yeşim Yücel | Puzzle |
| 3016 | Yiğit Aksun | Sembol |
| 3020 | Yurdagül Kanat | Eksper |
| 3034 | Zehra Özberk | Sembol 2 |
| 3186 | Zeki Ofluoğlu | Hayat |
| 3040 | Zerrin Kurt | Mega |
| 2321 | Çağrı Sevim | Puzzle |
| 2805 | Özlem Taze | Akın |
| 2932 | Şerife Şensez | Ege |
| 2938 | Şükran Çırakoğlu | Mega |

## Commands (TEST only)

`offices-seed.json` is produced by the crawl and is not committed. Resume is built in: a finished detail is skipped.

```bash
python3 scripts/crawl-offices.py
```

Then, with `REONIX_BASE_URL` and `REONIX_PORTAL_KEY` set in the environment (names only; do not put the values in a shell history note):

```bash
python3 scripts/import-catalogue.py --dry-run
python3 scripts/import-catalogue.py
```

Optional flags already on the script: `--allow-empty-offices`, `--media-state`, `--media-only`, `--no-media`. The default import upserts. It does not unpublish rows that are missing from the file. There is no `--unpublish-missing` flag. Do not add one until Reonix has the endpoint below.

Idempotent for rows whose import key is already `office:{externalId}` or `consultant:{externalId}`. A consultant whose email is already taken by another user is skipped by the existing importer. Offices in the file are set active. Consultants in the file are not suspended.

The crawl in this worktree finished the 87 office details and was still walking consultant lists when these notes were written. Run the same command again on the TEST checkout until it prints `DONE` before the import. That fills consultant rows. It does not remove departed people from the JSON.

## Unpublish (not available yet)

After the import, unpublish only the departed ids in this file. Do not delete them.

`POST /api/v1/integrations/portal/catalogue/unpublish`

Portal key, same as the import. Body:

```json
{
  "offices": [
    200,
    220,
    222,
    247
  ],
  "consultants": [
    2152,
    2167,
    2181,
    2200,
    2212,
    2211,
    2229,
    2233,
    2236,
    2238,
    2246,
    2258,
    2260,
    2268,
    2274,
    2282,
    2296,
    2353,
    2350,
    2364,
    2362,
    2371,
    2402,
    2430,
    2434,
    2438,
    3098,
    2472,
    3100,
    2478,
    2486,
    3106,
    3110,
    2548,
    2550,
    2556,
    2568,
    2587,
    2604,
    2606,
    2611,
    2624,
    3217,
    2632,
    2660,
    2708,
    2729,
    2738,
    2741,
    2749,
    3247,
    3248,
    2768,
    2772,
    2780,
    2761,
    2763,
    1075,
    2820,
    2825,
    2838,
    2852,
    2859,
    2862,
    2865,
    2873,
    2886,
    3225,
    2904,
    2907,
    3170,
    2921,
    3229,
    2953,
    3182,
    2976,
    2989,
    2986,
    2992,
    3002,
    3004,
    3016,
    3020,
    3034,
    3186,
    3040,
    2321,
    2805,
    2932,
    2938
  ]
}
```

`consultants` is the test-site user id from the departed table (the number in `/tr/danismanlar/{id}/`). `offices` is the test-site office id from the departed office table.

Idempotent. Unknown ids do nothing. Rows not listed stay as they are. An office gets `portal_presence = passive`. A consultant gets `office_users.suspended_at` set. Neither row is deleted.

## Verify

- https://startkey.sinapp.com.tr/tr/ofisler lists Anzen, Batı 2, Demas, First, Garden, Sakız, and STARTKEY YÖN.
- İlke, Parla, Pearl, and Vadi are absent after the unpublish call. They stay absent only once that endpoint exists. The import alone will not hide them.
- https://startkey.sinapp.com.tr/tr/danismanlar includes the new names and, after unpublish, hides the departed names.
