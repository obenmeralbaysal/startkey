# REOS P5 — Website CMS (#3026)

HQ masa: `/portal/desk/website/{sekme}`. Varsayılan sekme `menuler`. Sekmeler: Menüler, İçerik Sayfaları, Haber / Blog / Duyuru, Anasayfa Düzeni, Slider Ayarları, SEO, SSS, İletişim&Adres, Sosyal Medya, Analitik kodları, Yasal Metinler, Footer, Popup Yönetimi, GM Paylaşılmış Dosyalar, Genel Müdürlük Ekibimiz, Website Yorumları, Başarı Listeleri.

İçerik Sayfaları mevcut İçerik ekranını olduğu gibi gösterir. Haber / Blog / Duyuru sekmesi Reonix `admin/network-content` editörüdür; `/portal/desk/icerik` davranışı değişmez. Ofis menüsü `GM Paylaşılmış Dosyalar` → `/portal/office/gm-dosyalar` (Çalışma grubu, salt okuma, İndir, alt çubukta yok). Panel popup oturum varsa `site-popups/active?audience=panel&locale=` arayüz dilini (`lang` veya `documentElement.lang`, yoksa `tr`) okur; 401/403 sessizdir.

## Adım sayıları

- Popup: 3. «Yeni Popup» → form → «Kaydet».
- Slider: 3. «Slayt Ekle» → görsel ve metin → «Kaydet».
- Dosya: 3. «Yeni Dosya» → dosya ve alanlar → «Kaydet».
- Kariyer formu: 2. Alanlar ve KVKK onayı → «Gönder» (captcha `career`). Ekspertiz aynı akış, captcha `appraisal`.

## Fallback

`GET /api/v1/site/cms?locale=` parçaları `settings`, `popups`, `team`, `testimonials`, `successLists`, `documents`. Reonix hatasında parça `null`, yanıt 200. Boş veya `null` parça yerleşik menü, SEO, SSS, footer ve yasal metni değiştirmez. Slider ve SSS yalnız dolu dizide yazılır. Anasayfa bölümünde bilinmeyen anahtar yok sayılır; listede olmayan anahtar varsayılan sırasında kalır. Yorum ve başarı listesi yalnız CMS kaydı varken ve bölüm görünürken basılır. Doküman listesi boşsa hata değil, boş metin.

Önbellek: API `Cache::remember` 60 saniye, anahtar dil içerir. Next okuması `revalidate: 60`. Üst sınır 60 saniyedir.

## reCAPTCHA

reCAPTCHA anahtarları burada tutulmaz; sunucu ayarındadır. Analitik yalnız GA4, GTM, Meta Pixel ve sohbet sağlayıcı + kimlik alanlarıdır. Kimlikler sabit script şablonlarına yazılır. CMS HTML’i enjekte edilmez.

## Paylaşılan dosyalar (tek satır)

- `web/src/lib/desk-registry.ts` — `DESK_SECTION_DEFS` sonuna `website`
- `web/src/components/portal/desk/screens.tsx` — `DESK_SCREENS` `website` satırı
- `web/src/components/portal/office/screens/registry.tsx` — `OFFICE_SCREENS` `gm-dosyalar`
- `web/src/lib/portal-ux.ts` — `officeMenu` `GM Paylaşılmış Dosyalar`
- `web/src/app/portal/layout.tsx` — `<PanelPopup />`
- `api/bootstrap/providers.php` — `ReosP5RouteServiceProvider`

Ayrıca `api/app/Support/CorporateResolver.php` içine P5 sayfa çözümü ve `api/config/site.php` kurumsal yolları eklendi. `api/routes/api.php`, `portal.css`, `ContentApp` ve ofis `work.tsx` değişmedi.

UX ön incelemesi yapılmadı; PR birleşmeden önce UX incelemesi gerekli.
