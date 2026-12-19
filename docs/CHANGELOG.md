## [2026-12-17]

- **[Portal]**: Aktife alma ile web yayını ayrıldı. Aktife alma yalnız durum `active` gönderir. Aktif ilanda rozet «Yayında değil», «Yayın onayı bekliyor» veya «Yayında» olur. «Yayına gönder» ve «Yayından kaldır» ofis vekili üzerinden yayın uçlarına gider; metin ve durum Reonix yanıtından okunur. Onay beklerken yeniden gönderme yoktur.

## [2026-12-15]

- **[Portal]**: Genel Merkez franchise admini inceleme uçlarında ve toplu katalog onayında işlem yapabilir; franchise personeli ve ofis sahibi 403 almaya devam eder. Portal vekili Reonix'in 403, 404 ve 422 hatalarını Türkçe gösterir: Reonix Türkçe mesaj verdiyse o, yoksa «Bu işlem için yetkiniz yok.», «Kayıt bulunamadı.» ya da «Gönderilen bilgiler geçersiz.».
- **[Portal]**: Genel Merkez portföy masasında inceleme sekmesinin adı «İnceleme bekleyenler» oldu. Liste tür süzgeci Tümü, İçe aktarılan ve Muaf seçeneklerini taşır; satırda Tür «İçe aktarılan» veya «Muaf» görünür. Muaf ilanlar da aynı incelemede durur.
- **[Frontend]**: `/de/berater` kalıcı 301 ile `/de/immobilienmakleren` adresine gider. Sorgu dizesi durur. #2618
- **[Portal]**: Genel Merkez portföy masasında «İçe aktarılan inceleme» sekmesi açıldı. Bekleyen içe aktarılan kayıtlar tek tek veya toplu incelenir; kuru çalışma yazmadan sayıları gösterir. İstekler desk import-review uçlarına vekil edilir. #2618
- **[Bugfix]**: Sunum ve Vitrin paylaşım sayfaları alan adlarını Türkçe etiketlerle gösterir; sayfa başlığı «Sunum - <portföy> - StartKey Emlak Sistemi» / «Vitrin - <ofis> - StartKey Emlak Sistemi» olur.
- **[Bugfix]**: İlan bilgisi etiketleri, boş etiketli özelliklerin Türkçe adı ya da gizlenmesi, bilinmeyen alanların gizlenmesi, TL binlik ayracı, Vitrin'de tekrarlanan özelliklerin kalkması, geçersiz Vitrin bağlantısı için «Vitrin bulunamadı.».
- **[Portal]**: Kapalı Vitrin bağlantısı düğmesinin açıklaması her durumda «Yayın kararı bekliyor.» olur.
- **[Portal]**: Genel Merkez menüsünde sıra «Raporlar, Finans, Aidat» oldu. Raporlar Finans ile aynı yetkiyi kullanır: franchise admin'ler açabilir, franchise staff 403 alır. Aidat kendi simgesini kullanır; rapor toplamındaki `office_count` «Ofis Sayısı» olarak gösterilir.
- **[Bugfix]**: Danışman kataloğunda `type` dizi, null, sayı veya bool gelse de anasayfa ve danışman listesi çökmez. İç içe dizide trim ve küçük harften sonra `office` varsa satır ofistir; boş dizi kişidir. Portföy `type` listesi satış/kiralık etiketi üretmez, isteği de düşürmez. Ofis filtresi `?ofis=` değerini ofis adıyla da seçer; arama kutusu seçili ofisi listeden düşürmez.

## [2026-12-14]

- **[Bugfix]**: Anasayfa danışman sayacı ofis satırlarını (büyük/küçük harf ve boşluk farkıyla) saymaz ve aynı kişiyi bir kez sayar; liste ile aynı kişi sayısıdır. Danışman listesinin ofis filtresi büyük/küçük harf ile baştaki ve sondaki boşluğa duyarsızdır.
- **[Bugfix]**: Site popup'ı iletişim, franchise, danışman başvurusu, kariyer, ekspertiz ve eğitim detayı form sayfalarında açılmaz. Diğer sayfalarda açılmaya devam eder. Form sayfasında gösterilmeyen popup görüldü sayılmaz.
- **[Bugfix]**: İngilizce ve Almanca sayfa başlıklarına site adı eklenir (`Startkey Türkiye | Home`). Türkçe başlıklar ve dolu CMS SEO başlığı aynı kalır.
- **[Portal]**: Ofis yetki ayarları, yayın bilgisi yetkisini ofis bazında gösterir. Vitrin bağlantısı yayın kararı yayımlanabilir değilken kapalıdır. Yayın bilgileri formu yetki yokken salt okunurdur. Yabancı uyruklu notu bu işaretin tek başına dış yayını açmadığını söyler.
- **[Bugfix]**: Danışman listesi, arama ve danışman seçenekleri ofis profillerini kişi kartı olarak göstermez. Ofis listesi, ofis sayfası ve il/ofis süzgeçleri durur.
- **[Bugfix]**: Portföy il filtresi `İzmir , Konak` gibi birleşik il metnini ilk parçadan plakaya çevirir; ilçe aynı ayrımdan okunur. `keyword`, `Keyword`, `q`, `searchText` ve `FilterDTO.keyword` anahtar kelime süzgecine girer. Eşleşme başlık, adres, il, ilçe, mahalle ve tipe bakar.

## [2026-12-11]

- **[Bugfix]**: Portföy listesi katalog satırında il, tip, durum, fiyat, m², ilçe, mahalle, ofis, danışman ve para birimi filtrelerini uygular. İl plaka kodundan il adına çözülür; `address_detail` içindeki il de sayılır. Tarih sıralaması `published_at`, `created_at`, `updated_at` sırasını kullanır. Anasayfa şehir kartları plaka ile `/portfoy?FilterDTO.CityId=` üretir. Ofis ve danışman araması anasayfadaki il/ilçe kimliğini ada çevirir. Para birimi listesi katalogdan gelir; mahalle verisi yoksa Mahalle alanı gizlenir. Filtreli boş sonuçta «Aramanızla eşleşen portföy bulunamadı.» ve «Filtreleri temizle» gösterilir. #2523
- **[UI]**: Üst menü logosu başlık yüksekliği 72px kalacak şekilde 56px yüksekliğe çıktı. Franchise SSS ilk soru açık, tek seferde bir cevap. Şehir kartları boş API listesinde dokuz ilin yerel görseli ve plaka bağlantısıyla durur. Hakkımızda fotoğraf katmanı %75 beyaz. Paylaş bağlantıları sayfanın tam adresini kodlar. Danışman listesinin görünen TR adı Profesyonellerimiz.

## [2026-12-07]

- **[Bugfix]**: Katalog içe aktarma, dolu süreç ortamını ve dolu `.env` değerlerini boş bir sonraki değerin ezmesine izin vermez. Dosya sırası kök `.env`, sonra `api/.env`; son dolu değer kalır. Reonix çağrıları `StartKey/1.0` User-Agent gönderir; `REONIX_USER_AGENT` ile değiştirilebilir. `/portfoyler` ve `/{tr,en,de}/portfoyler` kalıcı olarak `/portfoy` yoluna gider. Sorgu dizesi durur.
- **[Content]**: Site X ikonu `https://x.com/startkeyemlak` adresine gider. #2495
- **[Bugfix]**: Danışman başvurusunda aynı e-posta 422 ve `duplicate_email` döner; mesaj formun üstünde ve E-posta alanındadır. Ofis listesi `portal_presence` veya `active` taşıyan satırlarda yalnız açık ofisleri gösterir. `office_outside_network` ofis alanında görünür. Ofis seçimindeki «Tüm Türkiye» `nationwide: true` ve boş `office_id` gönderir; boş seçim `nationwide: false` gönderir. #2495
- **[Content]**: 2490 yayından kaldırma listesinden üç test hesabı çıkarıldı. Danışman sayısı 87. #2495
- **[Bugfix]**: Footer’daki «CRM & MLS Servis Sağlayıcısı» satırı kalktı. İletişim çalışma saatleri beyaz. Portföy başlığı diğer sayfalarla aynı koyu görselde. Şampiyon fotoğrafları üç eşit sütunda tam genişlikte. Sosyal ikon X. Haber listesinin TR başlığı «Medyada Biz». #2490
- **[Content]**: Yönetim kadrosuna Melisa Aracı eklendi. Şampiyonlar Ekim ve III. çeyrek. Yeni duyurular, blog 40. sayı ve eğitim 387 seed’e alındı. Danışman ve ofis fark listesi yazıldı. TEST adımları `docs/data-sync/2490-content.md` ve `docs/data-sync/2490-consultants-offices.md`. #2490
- **[Bugfix]**: Üst şerit yalnız yayımlanmış ve tarihi geçmemiş eğitimleri sayar; metin «yaklaşan N eğitim/seminer bulunuyor detaylar için tıklayınız.» olur ve sayı sıfırsa gizlenir. #2486
- **[Bugfix]**: Franchise başvurusunda aynı e-posta 422 ve `duplicate_email` döner; başarıda formun yerini büyük «Başvurunuz alındı» paneli alır. Danışman formunda il/ilçe/ofis/pozisyon ve metin alanları tek state'te durur, ofis isteğe bağlıdır. Hakkımızda fotoğrafındaki başlık düz beyaz kutu içinde okunur. #2486

## [2026-12-04]

- **[Portal]**: Entegrasyon Takip matrisi Genel Merkez ve ofis portalında açılır. Durumlar Reonix portal yayın uçlarından okunur; hatalı hücre «Tekrar Dene», satır «Portallara gönder» kullanır. Portföy sayfasındaki panel, donmuş portföy bloğu yüzünden satır ayrıntısına alındı. Ofis entegrasyon ayarı hesap bilgisini salt okur. #3029
- **[Portal]**: Genel Merkez ve ofis portalına bildirim zili, toplu bildirim, iç mesaj ve e-posta ekranları eklendi. Kayıtlar StartKey tablosuna yazılmaz; istekler mevcut ofis vekiliyle Reonix’e gider. #3033
- **[Portal]**: «Yayın için eksikler» kaydından sonra Tapu Tipi EİDS bölümünde yeniden okunur. #3030
- **[Portal]**: «Yayın için eksikler» başka danışmanın EİDS kodunu ve bitiş tarihini göstermez. Gizli kayıtta alanlar basılmaz ve `PUT portfolios/{id}` atılmaz; değişmeyen bitiş tarihi yeniden gönderilmez. #3030
- **[Portal]**: Değişmeyen EİDS bitiş tarihi gönderilmez; 422 yanıtında ilk alan hatası gösterilir. Ek bilgiler kaydından sonra Tapu Tipi EİDS bölümünde yeniden okunur. #3030
- **[Bugfix]**: Takvim olay detayı ızgaranın üstünde açılır. Silme onay ister. Randevu gizliliği Bana özel veya Herkese açık olarak kaydedilir. Varsayılan takvim türlerine Kira Radarı eklendi. #3032
- **[Portal]**: Dış yayın kararı ofis portföyünde gösterilir. Rozet yalnız `exempt` («Muaf») ve `eids_approved` («EİDS onaylı») için basılır. Karar yayımlanabilir değilse «Yayına al» kapalıdır; portföy ofiste aktif kalır. Sahip ve yönetici yayın bilgisi ile ofis belgesi veya yerel inceleme kontrolü kaydeder. Kişi formunda «Yabancı uyruklu» vardır.
- **[Portal]**: StartKey kendi veritabanına içerik yazmaz. Kurumsal sayfalar, içerik masası (sayfa, haber, görsel), ana sayfa sayaçları, popüler şehirler ve açılır listeler Reonix'ten okunur; yazmalar anında Reonix'e gider. Franchise/danışman başvurusu, ilan sorusu ve danışman yorumu yerel kopya tutmaz; Reonix yoksa `503`. Okuma önbelleği varsayılan olarak Redis. Yerel kayıtları Reonix'e taşımak için `php artisan startkey:export-reonix-bundle`. #3040

## [2026-12-03]

- **[Portal]**: Yetkinin biteceği tarih aynı `PUT .../eids` isteğinde kaydolur. #3030
- **[Portal]**: Portföy formuna EİDS Seçenekleri eklendi. Genel Merkez vekili `GET/PUT .../eids` ve `POST .../eids/restart` çağrılarını Reonix P9 sözleşmesine iletir. Listede 30 günlük yetki uyarısı, bitiş tarihi ve yetki işareti görünür. Resmi EİDS, TKGM veya UAVT sorgusu yoktur; faz 2 uygulanmadı. #3030

- **[Bugfix]**: İsteğe bağlı portföy alanı temizlenince boş değer kaydolur. Koşul kapanınca üst alanın güncel değeri gider; kayıtlı değerle aynıysa istek atılmaz ve «Değişiklik yok» denir. #3027
- **[Portal]**: «Sözleşmesiz» süzgeci `contract_type=none` olarak sunucuya gider. HQ danışman seçici tüm sayfaları yükler. Portföyler yazma yetkisi `is_admin` veya `franchise_admin` içindir. Ülke süzgeci kaldırıldı. #3027
- **[Portal]**: REOS portföy araçları mevcut Portföyler ve Portföylerim ekranlarının sekmelerine alındı. Panellerin süzgeçleri birbirine karışmaz; Excel, harita, sözleşme ve güncel olmayan liste telefon ve salt okur kullanımda düzeltildi. İsteğe bağlı alan başlığı «Ek bilgiler (isteğe bağlı)». #3027
- **[Portal]**: Portföy formunda aktif aşamada zorunlu olmayan kategori özellikleri «Ek Özellikler» altında düzenlenir. Tarih alanları tarih seçicidir; alt kategori üst kategorinin özelliklerini de gösterir. Yayın zorunluluğu değişmez. #3027
- **[Bugfix]**: HQ REOS çağrılarının tamamı portal anahtarını ve oturum tokenini gönderir; Reonix 403/404/409/422 gövdesi (Türkçe mesaj dahil) aynen döner. Ulaşılamayan veya 5xx yanıt 422 olur. #3027
- **[Portal]**: Genel Merkez ve ofis portalına REOS portföy araçları eklendi: detaylı liste, harita, sözleşmeler, güncel olmayan ve pasife çekilen ilanlar, Excel içe aktarma ve güncelleme uyarısı. HQ istekleri `portal/hq/reos` üzerinden Reonix sözleşmesine vekil olur. #3027

- **[Portal]**: Görüşme listesi satırdaki kişi ve portföy adını kullanır. Excel içe aktarma şablonu tarayıcıda indirilir. Ofis aktivitesi kategorisi aktivite türü listesinden seçilir. Ofis yolu `activities`, `meetings` ve `tasks` uçlarına izin verir.
- **[Portal]**: Danışmanlar ekranı Ekip Yönetimi ile birleşti. Menüde tek madde kalır; Kullanıcılar, Toplu Portföy Aktarımı, Ünvan Yönetimi ve Roller kendi adreslerine gider. Eski `/portal/desk/danismanlar` kalıcı olarak Kullanıcılar sekmesine döner. #3024
- **[Bugfix]**: Ofise Döndür onayı sayfa gövdesinde açılır. Kartın filtre ve yükseliş animasyonu sabit pencereyi görünümün dışına itmez. #3025
- **[Bugfix]**: Popup görseli kayıtta depolama yolunu, önizlemede görsel adresini kullanır. İçerik Sayfaları, Website Yönetimi içinde ikinci masa kabuğu açmaz. Haber türü Türkçe görünür ve yayın saati İstanbul saatine göre yazılır. #3026
- **[Portal]**: Popup dilleri ve hazır hedefler, yorum/başarı/ekip/haber düzenleme, GM dosya rol notu, kariyer ve ekspertiz form iletileri ve ofis menüsünde GM dosyalarının Çalışma grubuna alınması. #3026
- **[Portal]**: Website Yönetimi popup önizlemesi, gruplu sekmeler, slider yayını, hata metinleri, site iletişim/footer/yasal bağlantısı, ofis dosya listesi ve boş blokların yerleşik içerikle doldurulması güncellendi. #3026
- **[Portal]**: Website Yönetimi masası, public site CMS yedeği, panel popup, GM dosyaları ve kariyer/ekspertiz formları eklendi. Reonix okunamazsa site yerleşik içeriğini gösterir. #3026
- **[Portal]**: Başvurular tek menüdür. Franchise Müşterileri `/portal/desk/basvurular`, Danışman başvuruları `/portal/desk/basvurular/danisman-basvurulari` adresindedir. Eski `/portal/desk/adaylar` adresi kalıcı olarak yeni adrese gider. Ofise Döndür isteğe bağlı paket seçer. #3025
- **[Bugfix]**: Genel Merkez bildirim zili 1024px ve üzerinde sayfanın sağ üstünde durur. Dar ekranda aynı tek zil araç çubuğunda kalır. Tüm bildirimler bağlantısı HQ'da gizlidir. #3025
- **[Portal]**: Genel Merkez masasının araç çubuğunda bildirim zili vardır. Tüm bildirimler bağlantısı HQ'da gizlidir. #3025
- **[Bugfix]**: Mobil gelen kutusu ve yorum ret penceresi sayfa gövdesinde açılır. Masaüstünde ret paneli satırın altında tam genişliktedir. Aday listesinde başvuru durumu kolonu ve filtresi yoktur; olay satırı kalır. Görüşme ve hatırlatma metni olayın `to` ve `note` alanındandır. Eski eğitim değeri listeden seçilemez. Yeni adayda doğum tarihi ve geliş kaynağı detayı isteğe bağlıdır. Bülten sözleşmesi Reonix hız sınırını ve aynı e-postanın `200` cevabını yazar. #3025
- **[Portal]**: Genel Merkez masasına Finans eklendi: ofis faturaları, cari ekstre, banka hesapları, çek ve senet. Bölüm Aidat ile aynı `canWrite` kapısındadır; ağ okuyucusu yazamaz. Fatura ödemesi mevcut aidat tahsilatına (EFT/havale) gider; tutar fatura kalanı ile cari açık borcun küçüğüdür, açık borç yoksa kayıt kapalıdır. Tahsilattan sonra fatura listesi ve cari satırı yenilenir. Ofis faturalama ekranı aktif IBAN ve yazdırılabilir cari ekstre gösterir. #3023
- **[UI]**: Excel aktarım önizlemesi hata nedenini (alan ve ileti) ve 50 satırın ötesindeki hataları gösterir. Aynı dosya yeniden seçilebilir; indirme hatası bildirilir. Müşteri ve aktarım danışmanı ile marka talebi ofisi adlı seçicidir. HQ talep kartında serbest not yoktur. #3031
- **[Bugfix]**: Müşteri listesinde «Eklenme» Europe/Istanbul saatine göre gg.aa.yyyy gösterilir. Aktarım ipucu doğum tarihi, tutar ayracı ve CSV kodlamasını söyler. #3030
- **[Portal]**: Ofiste müşteri arama ve filtre, aşama ve puan, Excel içe/dışa aktarma (önizleme, hata raporu, geri al) ve müşteri raporu eklendi. Talebe amaç, ROI, evcil hayvan ve bina yaşı eklendi. Genel Merkezde «Marka Talepleri» listelenir; yeni talep açılmaz. #3030
- **[Bugfix]**: Ödül başlığı vekilde dil dizisi olarak Reonix'e gider. Merkez danışman seçicisi ofis ekibi yerine masa danışman listesini okur. #3034
- **[Bugfix]**: Hakediş paneli `per_page=100` ister ve `meta.total` tükenene kadar sayfaları okur; ilk sayfadan sonraki kayıtlar da listelenir ve silinebilir. #3034
- **[Portal]**: Masa hakediş listesi `GET desk/awards/{id}/grants` ile okunur. Excel aktarımı başarısız yanıtta gövde mesajını gösterir. #3034
- **[Portal]**: Eğitim başvurusu oluşunca Reonix `content/trainings/{external_id}/applications` ucuna iletilir. Reonix hatası yerel kaydı bozmaz. `franchise_staff` Eğitim/Seminer, Ödüller ve Kulüpler bölümlerini okur; yazma düğmeleri gizlenir. #3034
- **[Portal]**: Genel Merkez masasına Eğitim/Seminer, Ödüller ve Kulüpler bölümleri eklendi. Kayıtlar Reonix `desk` uçlarına vekil ile gider; ofis portalı «Eğitim ve Ödüllerim» yalnız kendi eğitim, ödül ve kulüp kayıtlarını okur. #3031

## [2026-12-02]

- **[Portal]**: Genel Merkez masasına Ekip Yönetimi ve Ofis/Bölge Yönetimi eklendi. Ofis kartında telefon dahil profil alanları yerinde düzenlenir. Kullanıcı pasife alma, portföy devri, MYK belgesi ve bölge bağlantısı StartKey üzerinden Reonix’e gider. #3024
- **[Bugfix]**: Toplu portföy aktarımı ofis üyelerini 50 kayıtlık sayfalarla yükler. Son ofis sahibinin çıkarılamaması Reonix cümlesiyle gösterilir. Ekip, bölge ve ofis profili düğmeleri en az 44px dokunma alanına çıkar. #3024
- **[Bugfix]**: Son ofis sahibi Düzenle ekranında hem uyarıda hem Yetkisi altında görünür. Pasife alma ve arşive göndermede aynı cümle yalnız alan notunda durur. #3024
- **[Portal]**: Toplu Portföy Aktarımı varsayılan olarak tüm portföyleri taşır; listeden tek tek veya seçili portföyler de aktarılabilir. #3024
- **[Bugfix]**: Form iletimi ziyaretçi adresini `client_ip` olarak gönderir. Reonix `429` cevabı aynı durum ve Türkçe mesajla döner; yerel kayıt yazılmaz. Kariyer ve ekspertiz hata metni, istekte dil yoksa uygulama dilinden bağımsız Türkçedir. #3025
- **[Portal]**: İletişim, bülten, eğitim, kariyer ve ekspertiz gönderimleri yerel satır yazmadan Reonix'e iletilir. Eğitim ve geliş kaynağı seçenekleri `hq/p4/options` ucundan gelir. Hatırlatma alanına panel bildirimi notu eklendi. #3025
- **[Portal]**: Gelen kutusu kopyası portal anahtarıyla `integrations/portal` uçlarına gider; ziyaretçi adresi `client_ip` olur ve ağ kimliği gönderilmez. Satış uzmanı atanabilir listeden seçilir. Kariyer ve ekspertiz rozetleri kutu sayaçlarındandır. Ad, e-posta ve telefon ayrı filtrelenir. #3025
- **[Portal]**: Genel Merkez masasına Gelen Kutusu, Franchise Müşterileri ve Danışman Müşteri Yorumları eklendi. İletişim, bülten ve eğitim formları yerel kaydı tutup portala iletir. Kariyer ve ekspertiz için public API eklendi. #3025
- **[Portal]**: Rapor yüzdesi kesir olarak gösterilir (`0.15` → %15) ve Excel `0.00%` kullanır. Kapama, portföy, talep, müşteri, ödeme ve ciro filtreleri Reonix’in kabul ettiği değerlerle seçilir. #3022
- **[Portal]**: Genel Merkez masasına «Raporlar» eklendi: dokuz rapor, kalıcı filtre, toplam şeridi ve aynı filtreyle Excel. Ofis kapama listesi tarih ve durumla süzülür; Excel formül metni tek tırnakla etkisizleştirilir. #3022


## [2026-12-01]

- **[Architecture]**: Ofis ekranları, Genel Merkez sekmeleri ve masa bölümleri paket kaydına ayrıldı. P1–P15 her biri tek satır ekler. Raporlar listesine «Excel'e Aktar» eklendi. Ayrıntı `docs/reos-paketleri.md`.

## [2026-11-30]

- **[UI]**: İçerik ile HQ masa sayfaları tek paylaşılan kenar çubuğu ve yerleşimi kullanır: Panel, Başvurular, Ofisler, Danışmanlar, Portföyler, İçerik. #2182 #2314
- **[UI]**: İçerik tablosu dar ekranda hücre genişliğini sıfırlar; tarih ve rozet alt alta kırılmaz. #2182 #2314
- **[Portal]**: HQ Portföyler Onay bekleyen, Yayında ve Kaldırılmış sekmeleri, tekli ve toplu onay/kaldırma ile menüdeki bekleyen rozetini kullanır. Yayındaki mevcut ilanlar değişmez; Reonix göçü onları onaylı olarak doldurur. #2182 #2315
- **[UI]**: HQ İçerik listesi tam genişlikte tablodur: başlık, durum, güncelleme tarihi, Düzenle ve Yayından kaldır. «Yeni» sağ üstte normal boyuttadır. Yayından kaldırma onay ister ve kaydı silmez. Menü HQ masasıyla aynıdır. #2182 #2314
- **[Bugfix]**: Portal şifre sıfırlama, doğrulama geçse bile `password_confirmation` yüzünden 500 vermez; alan Reonix'e iletilir. #2182 #2311
- **[Portal]**: HQ masasına ağın tüm aktif danışmanlarını arama, ofis süzmesi ve sayfalama ile gösteren «Danışmanlar» sayfası eklendi. `/portal/network/consultants` bu sayfaya gider. #2182 #2314
- **[Portal]**: Aynı masaya «Portföyler» sayfası eklendi: arama, ofis ve durum süzmesi, sayfalama; satırda Yayınla / Siteden kaldır (mevcut catalogue ucu; kaldırmada onay). #2182 #2314

## [2026-11-29]

- **[UI]**: Ofis ayarlarından «Yöneticiler hakedişi görebilir» ve «Hakediş oranları» kalkar (2283 A). Mevcut kural kaydı kaydetmede olduğu gibi iletilir, arayüzden değiştirilmez. #2182
- **[UI]**: StartKey'te hakediş kalkar. Özet «Bu ay kapanış» gösterir; menü «Raporlar»; danışman «Hakedişim» ve Hakediş ekranı yoktur. F4 yalnız Raporlar. #2182
- **[UI]**: Portföy listesinde varsayılan sekme Tümü'dür; prospect ve incomplete_data satırları listelenir. Sekme sayıları `meta.status_counts` ile gelir, yüklenirken «…» görünür. Liste `page` ile sayfalanır. 719px altında fiyat ve durum rozeti görünür. Portföy detayında özet kartı durur; ham kayıt dökümü kalkar. Talep `pool` ofis içi hazırlık metnidir. Hatalı talepte Kapat ve Sil gizlenir. Kapat, sonuç seçilmeden istek atmaz. Özet, ofis ve kişisel istatistik 403 ise KPI basmaz. Birincil düğme rengi `#C62A1C`. Girişten sonra belge başlığı bölüme göre değişir. #2182
- **[Portal]**: Hızlı Yayın Onayı `/portal/office/portfolios/new/quick` üzerinden ofis aktivasyon kurallarını ve EİDS alanlarını yayın onayına gönderir. Taslak `portfolios/ultra-quick` ile açılır; evrak `compliance-submit` (`stage=activate`) ile gider. #2182 F2
- **[Bugfix]**: Portal oturumundaki ofiste `role_slug` yoksa `PortalSettings::role()` `role` / `role_name` değerine düşer; PHP uyarısı artık 500 olmaz. `GET settings` ve `PUT offices/{id}` Reonix'e iletilir. #2182
- **[Bugfix]**: Manuel medya yüklemesi `uploadMedia` olayını `FormEvent<HTMLFormElement>` olarak tipler; Next derlemesi `FormData` ve `reset` hatalarını vermez. #2182 F2
- **[Portal]**: Yeni portföy seçimi Detaylı Manuel Portföy, Sesli Giriş ve kapalı Hızlı Yayın Onayı sunar. Manuel kayıt iki adımdır: bilgi ve kişi taslak olarak `portfolios/quick` ile kaydolur, görsel ve medya ikinci adımdadır. Boş fiyat 0 olarak gönderilmez. #2182 F2
- **[Bugfix]**: Ekip Rol sütunu role_id'yi rol listesinden çözer; boş toplu oran "Oran girin" gösterir / buton pasif olur. #2182 F1
- **[Test]**: Franchise başvuru hız sınırı testi, sahte Reonix cevabında 9’dan artan `id` kullanır. Beş kayıt oluşur, altıncı istek 429 döner; `external_id` benzersiz indeksi durur. `OfficesApiTest` değiştirilmedi. `345ce9e4` üzerinde PHP 8.4, mbstring ve intl ile 6/6 geçer; tam API paketinde kalan tek hata Footer testidir. #2180

## [2026-10-26]

- **[Bugfix]**: Danışman listesindeki ciro, işlem ve kulüp rozetleri, kişinin birden fazla ofis üyeliği olsa da kartta kalır. Aynı satırdaki kartlar rozeti olsun olmasın eşit yüksekliktedir; rozetler kartın içinde yatayda ortalanır ve taşmaz. #2185
- **[Bugfix]**: Katalog medya yüklemesi Reonix'in atladığı kayıtlara dosya göndermez; başarılı yüklemenin sha256'si durum dosyasına yazılır ve aynı dosya tekrar gönderilmez. Medya 404 satırı basılıp sürer, diğer HTTP hataları bir kez denenip `media_failed` sayılır. `--media-only` yalnız medyayı çalıştırır, `--no-media` medyayı atlar, `--dry-run` yüklenecek ve kayıtlı medya sayısını basar. #2185
- **[Bugfix]**: Katalog içe aktarma her istekte `StartKey-Import/1.0` User-Agent gönderir. `--dry-run` ofis, danışman ve atlanan sayıları basar; REONIX ortamını okumaz ve HTTP yapmaz. 0 ofis ve danışman varken içe aktarma durur (`--allow-empty-offices` ile sürer). `/tr/ofisler` anasayfa dönerse ofis sırası en sonra de kısa slug birleşiminden kurulur; üç dil de boşsa tarama içe aktarmaya geçmeden çıkar. #2185
- **[UI]**: Ofis ayarlarındaki LOGO kutusu kalktı; logo notu durur. Ekip listesinde rol TR/EN/DE etiketidir, şube GET şube listesindeki addır, bulunamazsa "—". Özet, role kapalı kartı basmaz; o rolde yalnız bekleyen iş sayısı ve bağlantısı durur. `/portal/office/team` ekip ayarına döner. #2182
- **[Security]**: Danışman `portfolios/{id}/approve` ve `portfolios/{id}/revision-request` için 403 alır. Ofis izni yoksa portföy listesi sorgusu `scope=mine` olur. #2182
- **[UI]**: Portföy listesi `/portal/office/listings` adresinde Portföylerim / Tümü, durum sekmeleri, filtre ve sıralama ile açılır. Onayla ve Düzeltme iste yalnız ofis sahibi, yönetici ve ofis yöneticisindedir. Danışman kendi kayıtlarını görür; Tümü `can_view_all_portfolios` ile açılır. Onay kaydı Aktif sekmesine alır. Düzeltme notu zorunludur. #2182
- **[Bugfix]**: Portal giriş e-posta kontrolü herhangi bir `local@domain.tld` adresini kabul eder. `.invalid` gibi uzun son ekler artık reddedilmez. #2182
- **[Security]**: Ekip ve şube yazma (ekleme, güncelleme, silme, davet, rol, durum) yalnız ofis sahibi ve ofis yöneticisindedir. Yönetici bu kayıtları okur; ekip ekleme formu ve satır düzenleme gizlenir. #2182
- **[UI]**: Ekip ekranındaki toplu oran düğmesi ve formu yalnız ofis sahibi için basılır. Diğer rollerde bu alan hiç görünmez. Gönderim `POST commission-policy/changes` kalır; `pending_approval` "Onaya gönderildi" olur. #2182
- **[Portal]**: Ofis ayarları `GET settings` grubu ve `GET/PUT settings/office` ile ad, telefon, adres, Sahibinden mağaza bağlantısı, TTBS ve kuralları kaydeder. Geçersiz TTBS veya mağaza adresi alan hatası olarak durur. Logo ve marka rengi yalnız okunur. Ekip `branch_id`, `ttbs_no` ve `myk_no` gönderir; başka ofisin şubesi alan hatasıdır. Şube adı sahibi ve ofis yöneticisi için yazılır. Toplu oran `202` ve `pending_approval` ile "Onaya gönderildi" olur. Özet yeni eşleşme, bu ay eklenen portföy, kapanış ve hakediş anahtarlarını okur; null olanı gizler. Danışman `dashboard/agent-stats` kullanır. Bildirim kök `unread_count` ve randevu `title` / `starts_at` sözleşmesindedir. Üst arama `global-search` sorgusuna bağlıdır ve bayrak kapalıyken görünmez. #2182
- **[Portal]**: Ofis ayarları `GET/PUT office/settings` ile ad, adres, Sahibinden mağaza bağlantısı ve TTBS kaydeder. Telefon ve kurallar "Yakında" olarak kapalıdır ve gönderilmez. Şubeli ofis yöneticisi bu ucu okur, yazamaz. İşbirlikleri gelen ve giden olarak `direction=in|out` ile açılır. Özet, istatistik cevabındaki kapsam ve rolü kullanır; danışmanın 403 yanıtı kartı gizler. Toplu oran `pending_approval` olunca "Onaya gönderildi" basılır. #2182
- **[UI]**: Karşılama unvanı profil formundaki alanlarla sınırlıdır; profilde unvan alanı yoktur. Kira takvimi tek metin anahtarındadır. Ofis sahibi, yönetici ve ofis yöneticisi Raporlar ile Hakediş sekmelerini tek menüde görür; hakediş sekmesi yönetici bayrağına bağlıdır. Danışman Performansım ve Hakedişim ayrı kalır. Özet bekleyen iş sayısını listeye bağlar. Şubeli ofis yöneticisi ofis ayarlarını salt okunur görür. Alt menü Portföyler yazar. Üst arama kutusu sözleşme gelene kadar gizlidir. #2182
- **[UI]**: Portal kenar menüsü, kırmızı oluştur düğmesi ve kısayol başlıkları bağlantı mavisini almaz. Marka rengi küçük örnek ve yanındaki hex olarak okunur. Karşılama alt satırı rol adı (Broker dahil) taşımaz; rol yalnız rozettedir. #2182
- **[UI]**: Ofis ayarları Genel ve Kurallar sekmelerinde Türkçe formdur. Logo ve marka rengi salt okunurdur. Ekip ekleme, satırdan rol ve çıkarma ile toplu oran onay akışı Ekip sekmesindedir. Kira takvimi adı, tanımı ve boş metni menü ve sayfadadır. Ofis ve ağ listeleri aynı sayfa başlığı ve kart tabloyu kullanır; dar ekranda satır kart olur. #2182
- **[UI]**: Portal ofis ve ağ ekranları lacivert kenar çubuğu, üst arama ve zil, rol rozeti ve 900px altında çekmece ile alt menü kullanır. Girişten sonra ofis rolleri `/portal/office` özetine, ağ rolleri `/portal/network` adresine iner. Özet karşılama, dört kısayol, KPI kartları ve onay listesini mevcut portal okumalarından basar. #2182
- **[Bugfix]**: Portal 422 yanıtında API mesajı ve alan doğrulama metni görünür. Formda aynı adlı alan varsa her alanın ilk hatası alanın yanında durur. `/portal/network/offices/{id}` "Ofis bulunamadı" sayfasını HTTP 404 ile açar. #2182
- **[Bugfix]**: Harita en uzak seviyede dünyayı kadrajın tamamına yayar. `minZoom`, kap genişliğinden `getBoundsZoom` ile hesaplanır ve boyut değişince yenilenir; `maxBounds`, `maxBoundsViscosity` 1 ve `noWrap` her Leaflet haritasında durur. “Filigranlı görsel” rozeti beyaz yazı, koyu kontur ve `rgba(0,0,0,.65)` zeminle ilan kartında, ana sayfa şeridinde, galeri küçük resminde ve portalda okunur. #2185
- **[Bugfix]**: Franchise ağ listesi Reonix 422 gövdesindeki `message` ve `errors` metnini gösterir. `office_id` hatası 422, 403 veya 404 ise danışman, ofis ve özet ekranı "Ofis bulunamadı / erişim yok" durumuna düşer. Bağlantı kopması genel "liste alınamadı" metninde kalır. #2182
- **[Bugfix]**: Franchise ağ özeti `/portal/network` ve `/portal/network/summary` açılır; ofisler ve danışmanlar aynı salt okunur menüdedir. `/{tr|en|de}/portal/...` portala döner. Franchise rolleri `admin/portal-limit-requests` çağırmaz; 403 boş liste sayılır, ofis sayfası kırılmaz. #2182
- **[Security]**: Portal vekili F1 okumalarını iletir. Danışman `dashboard/stats` ve `dashboard/pending-approvals` için 403 alır; `dashboard/agent-stats` her üyeye açıktır. Ofis ayarı yazması yalnız sahip ve ofis yöneticisindedir; logo ve renk alanları vekilde düşer. Hakediş, kapanış raporu ve işbirliği sorguları (`from`, `to`, `result`, `status`, `source`, `direction`) geçer. Ofis ayarı okuması 15 saniye tutulur ve yazınca düşer. Pano önbelleği oturum ve ofise bağlıdır; hakediş önbelleğe alınmaz. #2182
- **[Bugfix]**: Ofis ciro, işlem ve kulüp rozetleri ofis kartında ve ofis sayfası başlığında görünür. Reonix `office_rank_badges` (ve `image_url`) boş `rankBadges` yüzünden düşmez. Arayüz `imageUrl`, `label`, `category`, `year` ve `rank` bekler. #2178
- **[UI]**: “Filigranlı görsel” rozeti açık fotoğraflarda okunur: koyu zemin opaklığı yükseldi, yazıda gölge ve kontur var. Rozet public ilan kartında, ana sayfa vitrininde ve ilan galerisi küçük resminde de durur; yalnız portal stilinde kalmaz. #2184
- **[Bugfix]**: Ofis haritası dünya sınırının soluna kaydırılınca gri şerit çıkmaz (`maxBounds`, `maxBoundsViscosity` 1, karo `noWrap`). Başvuru menüsü fare ayrılınca, odak dışarı çıkınca ve sayfa değişince kapanır. #2185
- **[UI]**: Portföy küçük resmindeki “Filigranlı görsel” rozeti koyu yarı saydam zemin, açık yazı ve küçük köşe yarıçapı kullanır. Yerleşim aynı kalır. #2184
- **[Bugfix]**: Başvuru ve diğer formlardaki reCAPTCHA bildirimi, reCAPTCHA betiği yüklenene kadar basılmaz. Betik yüklenince metin aynı kalır.
- **[Backend]**: Ofis kataloğu birden fazla sahibi listeler. Üye kartında `role` ham roldür, `title` ünvan ya da yedek etikettir. Ofis yöneticisi ünvanı "Owner" içermiyorsa BROKER/OWNER grubuna girmez; sahip listesine yalnız `owner` rolü yazılır. Tekil `owner` alanı ilk sahip olarak kalır. #2182
- 662-1: Ana sayfa franchise linkleri mutlak /tr/franchise-basvuru yapıldı (göreli tr/... alt sayfalarda 404 veriyordu).
- **[Backend]**: Ofis ciro, işlem ve kulüp rozetleri (`rankBadges`) ofis kartında, ofis listesinde ve ofis detayında görünür. Katalog içe aktarması her ofis ve danışman için `rankBadges` gönderir; boş liste kayıtlı rozetleri siler. Tam ofis ve danışman taraması gecelik çalışır. #2178
- **[Backend]**: Franchise yöneticisi ve franchise personeli mevcut portal girişi ile ağı salt okunur görür. Ofis seçimi bu roller için gerekmez; `/me` `context: network` ve `role` döner. Ağ özeti, ofis ve danışman listeleri Reonix’ten gelir. Bu rollerin portal yazma istekleri 403 olur. #2182
- **[Portal]**: Franchise ağı salt okunur açılır. Oturumdaki `/me` cevabı `context: network` ve rol `franchise_admin` veya `franchise_staff` ise ofis seçimi atlanır; menü yalnız Ağ Özeti, Ofisler ve Danışmanlardır. Listeler StartKey vekilinden gelir, telefon ve e-posta düşer. Danışman unvanı ofis rolünden TR, EN ve DE basılır. #2182
- **[Backend]**: Katalog görselleri yerel diskte 6 saat tutulur; üst sistem susarsa eski kopya döner, eşleşen ETag 304 verir. Medya ucu dakikada 600 isteğe çıkar. Galeri küçük resimleri ve aktif olmayan kareler geç yüklenir. #2185
- **[Portal]**: Sahibinden’den gelen filigranlı görseller portföy galerisinde “Filigranlı görsel” rozeti, portföyde uyarı bandı ve listede küçük rozet ile gösterilir. Aktife alma 422 `watermarked_media` yanıtı ofise iletilir. Katalog ve portal API’si `is_watermarked` ile `has_watermarked_media` alanlarını, yoksa false, geçirir. Ziyaretçi sayfalarında uyarı yoktur. #2184
- **[Backend]**: Danışman ciro, işlem ve kulüp rozetleri (`rankBadges`) katalog listesinde ve danışman detayında Reonix cevabından geçer. A Plus ekibi ofis sayfasındaki danışman bağlantılarından içe aktarılır; ofis adlı tek kart düşer, kişiler ofise bağlanır.

- **[UI]**: İlan detayındaki danışman fotoğrafı 72px yuvarlak yerine kartın tam genişliğinde, kendi oranıyla gösterilir; kırpılmaz, yüz kesilmez. Telefonda da kart genişliğindedir. #2185
- **[UI]**: Danışman listesinde ofis kartları yeniden durur. Kişi başına bir kart kalır; ofis satırları aynen geçer ve kişilerle tek Türkçe A-Z sırada karışır. Ofis kartının alt satırı Gayrimenkul Danışmanı (EN Real Estate Consultant, DE Immobilienberater), görseli ofis logosu, bağlantısı ofis detayıdır. Liste sayacı ofisleri de sayar; boş sonuç “0 Danışman Bulundu” kalır. Üst sayaç yalnız kişileri sayar. #2178
- **[UI]**: Üst menü, iyileştirme sunumundaki 72px beyaz çubuktur. Sıra Kurumsal, Portföyler, Danışmanlar, Ofisler, Akademi ve Medya’dır; İletişim Kurumsal’da, haber ve blog Medya’dadır. Kırmızı düğme Başvuru menüsüdür (Franchise ve Danışman). Telefonda menü soldan açılır; çubukta ☰ ve kısa Başvur kalır. Harita başlığı ofis ve ülke sayısı ile ülke etiketlerini canlı pinlerden üretir; pini olmayan listede başlık basılmaz. #2185
- **[UI]**: Ana menüye tıklanınca açılan Başvuru listesi eklendi. Danışman ve Franchise, mevcut başvuru sayfalarına gider; alt satırdaki açıklama TR, EN ve DE sayfa metnidir. Esc ve dışarı tıklama listeyi kapatır. Telefonda aynı düğme çekmecedeki alt menüyü açar. Startkey Global haritası, pini olan ofis sayısını gösterir; veri yoksa sayı basılmaz. #2185
- **[UI]**: Portföy listesinde üst başlık açık gri; fotoğrafı olmayan ilan kırık çerçeve yerine “Fotoğraf hazırlanıyor” gösterir. İlan detayında ana fotoğraf ve küçük resimler, beş ve üzeri fotoğrafta “+N”, lightbox, yapışkan fiyat ve danışman kartı ile telefonda alt iletişim çubuğu vardır. Yeni portföy seçenekleri ikon kartıdır. #2185
- **[UI]**: Yeni portföy ekranı El ile, Sesle ve Sahibinden linkiyle seçeneklerini sunar. Sahibinden ilan adresi veya numarası mevcut içe aktarma ile formu doldurur; kayıt ayrıca onaylanır. Sahibinden menüsü yeni portföy ekranına, satıcı listesi Ofis Ayarları › Entegrasyonlar › Sahibinden altına alındı. #2185
- **[Backend]**: Katalog ilan detayı Reonix açıklamasını paragraflı metin olarak, özellikleri ve özellik gruplarını referans kart şekliyle basar. Liste kartında oda ve alan doluysa görünür. #2178
- **[Security]**: Rozet, ofis kaydı, nöbet listesi ve WhatsApp okumaları yeniden önceki erişime alındı. Bu uçlarda yalnızca yazma 403 olur. Kapalı ayar sayfası HTTP 403 kalır. #2185
- **[Security]**: Yetkisiz bir ayar sekmesi artık HTTP 403 döner ve "Bu ayara erişim yetkiniz yok" metnini basar. Aynı sekmenin okuma API'leri de rol yetmezse 403 JSON döner. #2185
- **[Backend]**: Portföy listesi 20 saniye önbelleğe alınır. Önbelleğe giren okumalar `Cache-Control: private, max-age` ile gelir; tarayıcı aynı süre içinde ikinci açılışı yeniden Reonix'e götürmez. Sorgu sırası ve `_` gibi tek kullanımlık parametreler anahtarı bozmaz. #2185
- **[Bugfix]**: Yeni portföy formu il veya ilçe seçilmeden mahalle listesini istemez. `district_id` veya `city_id` 0 ise API Reonix'e gitmez ve 422 döner. Büyük düz listelerde yük temizliği ikinci kopya çıkarmaz. #2185
- **[Security]**: Ayarlar sekmesi role kapalıysa liste yerine "Bu ayara erişim yetkiniz yok" görünür. API aynı kapıyı ofis rolüne göre 403 ile uygular; Reonix'in 403 yanıtı da iletilir. #2185
- **[Backend]**: Portal oturumu, kategori, il ve pano okumaları kısa süre Redis'te tutulur. Aynı sayfa ikinci kez açıldığında bu uçlar Reonix'e yeniden gitmez. #2185
- **[Bugfix]**: Portföy galerisi en fazla 12 fotoğraf veriyordu. İlan detayı kayıtlı fotoğrafların tamamını, medya vekilinin 0–59 aralığına kadar (en fazla 60) gösterir. #2178
- **[UI]**: Ana sayfa “3 Adım” giriş metni üç kartın genişliğindedir. Telefonda adım numarası görselin üstünde, küçük ve örtüşmeden durur. Ofis haritasında tek pine tıklamak yakınlaştırmaz; balon açık kalır. “Tümünü göster” masaüstünde yazılı ve her zaman görünür (TR/EN/DE). #2178
- **[UI]**: Ofis, danışman ve portföy aramalarındaki seçicilerde görünür etiket ve “Ülke seçiniz / İl seçiniz / İlçe seçiniz / Ofis seçiniz” gibi boş seçenek vardır. Danışman listesinin filtre kutusunda ofis seçici `ofis` sorgu parametresindedir, rozete sayılır ve Temizle ile silinir. Danışman sayfalama kontrolü ve sayfa durumu görünür. Ofis kartları danışman listesinin sonunda Türkçe A-Z durur ve katalog rozeti kartta görünür. #2178
- **[Bugfix]**: Danışman listesindeki ofis kartı `office-{id}` kimliği yüzünden görselsiz kalıyordu; görsel ofisin sayısal kimliğinden istenir. Şampiyon grubunda fotoğraf kaydı boşsa kurumsal seed’deki fotoğraflar basılır. #2178
- **[UI]**: Ofis ve danışman listelerinde tek arama kutusu yazıldıkça (yaklaşık 275 ms) `q`, `il`, `ilce` ve `page` adresine yazılır. Arama Türkçe harf ve büyük/küçük harf duyarsızdır; ad, ofis, il ve ilçe katalogda süzülür. İl/ilçe seçici sabit bir düğmeyle açılır: telefonda alt sayfa, masaüstünde açılır kutu. Sonuç yoksa arama temizlenir. #2178
- **[UI]**: “3 Adımda Gayrimenkul Uzmanı Olun” kart numaraları kart sırasından 01, 02 ve 03 olur. Görseller 780×540 dosyalarla değişti; damla biçimi ve kutu ölçüsü durur. #2178
- **[UI]**: Ofis haritasının altlığı `NEXT_PUBLIC_MAP_STYLE` ile seçilir. Boş veya `default` OpenStreetMap’tir. `satellite` ve dolu `NEXT_PUBLIC_MAP_SATELLITE_URL` uydu katmanını, `NEXT_PUBLIC_MAP_SATELLITE_ATTRIBUTION` ise alt yazıyı verir; adres boşsa harita OpenStreetMap’te kalır. Pinlerde beyaz çerçeve ve gölge, kümelerde beyaz 2px çerçeve ve gölge vardır. #2178
- **[UI]**: Ana sayfa Startkey Global haritası koordinatı olan her ofisi (İngiltere, Atina ve Kıbrıs dahil) yaklaşık 40px payla kadraja alır. Yükseklik masaüstünde 620px, 768px altında 420px. Pine tıklanınca yakınlaştırma 13 olur ve bilgi balonu durur. Yakın pinler kırmızı kümede toplanır; sol üstte yakınlaştırma altındaki “Tümünü göster” başlangıç kadrajına döner. `locationNeedsReview` cevapta kalır, kadrajdan ofis düşürmez. #2178
- **[Bugfix]**: Ana sayfa haritasında enlem 35.8–42.2 ve boylam 25.6–44.9 dışındaki ofisler `fitBounds` hesabına girmez; pinler haritada kalır. `locationNeedsReview` gelmese de aynı dışlama uygulanır. Ofis detay haritası kendi pinine odaklanmaya devam eder. #2178
- **[UI]**: Üstteki seminer sayısı, eğitim listesinin ilk bölümündeki yaklaşan kayıtların sayısıdır. Sabit sayı kalktı. #2178
- **[UI]**: Ana sayfadaki Startkey Global haritası sayfa genişliğindedir. Sınırlar, konumu incelenmesi gereken ofisler dışında kalan pinlere 20px payla oturur; bu pinler haritada durur. `location_needs_review` ana sayfa ofis listesinde `locationNeedsReview` olarak gelir. #2178
- **[Bugfix]**: İlan, ofis ve danışman görselleri dosya adı olarak kalınca tarayıcı adresi sayfa yoluna ekliyordu. Katalogda fotoğraf sayısı varsa adres `/api/v1/catalogue/media/...` olur; yalnızca dosya adı varsa `/media/...` olur. Ana sayfa içeriğindeki aynı dosya adları da tam yola çevrilir. #2178
- **[UI]**: Telefonda header logosu 130×53 px. Franchise başvurusu bölüm aralıkları, başlık ve paragraf boşlukları referansla aynı; Akademi metnindeki sohbet sınıfları yerleşimi büyütmez. Form alanları ve doğrulama aynı kalır. #2178

## [2026-10-25]

- **[UI]**: Ana sayfa kaydırma animasyonu haritayı da kapsar; telefonda paragraf 14px. Danışman ve franchise başvurusu telefonda daha sıkı aralık ve 55px alan yüksekliği kullanır. Ofis kartı 0.4s hover, iletişim haritası 500px, ofis detay haritası masaüstünde 500px ve telefonda konteyner genişliğindedir. Header geçişi 0.4s. #2178
- **[UI]**: Ana sayfada Startkey Global yuvası, Reonix kataloğundaki koordinatı olan ofisleri gösteren bir Leaflet haritasıdır. Sıra harita, ilanlar, franchise tanıtımıdır. Danışman listesi başlığı “Danışmanlarımız” ve kırıntı yolu referanstaki gibidir; kartlar üçlü çerçevelidir. Portföy filtresinde alan etiketleri ve sıralama seçici görünür. Masaüstü konteyner 1056px, telefonda duyuru bandı 15px/65px, logo %10 küçük ve gövde satır yüksekliği 1.5’tir. Telefon alanlarında bayraklı +90 seçici vardır. Yukarı çık düğmesi, kaydırmalı başlık ve kart/düğme geçişleri referans sürelerindedir; 404 footer haritası gizlenir. #2178
- **[Backend]**: Haber, duyuru, blog, eğitim ve şampiyon sayfaları artık yerel seed yerine Reonix portalından okunur. Reonix yanıt vermezse bu sayfalar boş kalır; yerel `cms_articles`, `cms_trainings` ve şampiyon tablolarına düşülmez. Eğitim başvurusu, formun yabancı anahtarı için yayındaki eğitimin gölge satırını tutar.

## [2026-10-24]

- **[UI]**: Telefon ve tablet menüsü referanstaki gibi soldan kayarak açılır. Kurumsal, Startkey ve Akademi alt menüleri ok ya da başlığa dokununca açılır; aynı anda tek alt menü açık kalır. Menüde logo, tam genişlik başvuru ve Portal düğmeleri, açık sayfanın vurgusu var; dil seçici menünün dışında tek kalır. Menü açıkken sayfa kaymaz; Escape ile kapanır, odak menü içinde kalır ve kapanınca hamburgere döner. Masaüstü alt menüleri klavye odağıyla da açılır.
- **[UI]**: Header logosu yüksek çözünürlüklü dosyaya (`/media/brand/startkey-logo.png`, 500×200) geçti.

- **[Bugfix]**: İngilizce ve Almanca eğitim detayları referans yolunda açılıyor (`/en/education-detail/…`, `/de/education-detail/…`). Eğitim kartındaki “Detay” düğmesi bu yola gider; görsel ve başlık referanstaki gibi Türkçe detayı açar. Eski `/en/egitim-detay/…` yolu çalışmaya devam eder.
- **[Content]**: Kurumsal, akademi ve footer içeriği canlı siteden yeniden alındı: yeni blog, duyuru, yönetim kadrosu ve eğitim kayıtları geldi. Eğitim listesi referanstaki 16 kaydı gösterir; eski eğitimlerin detay sayfası açık kalır. Ücretli eğitimlerde “Ödeme Bilgileri” bloğu form üstünde görünür.
- **[UI]**: Danışman başvuru sayfasının alt gövdesi tamamlandı: başvuru ve sunum düğmeleri, “İş Ortaklarımız” ve “Sosyal Sorumluluk İş Ortaklarımız” kaydırıcıları. Kurumsal sayfalardaki iş ortağı logoları referanstaki gibi kayar.
- **[UI]**: İç sayfalar referans yerleşimine yaklaştırıldı: header altındaki boşluk, CMS gövdelerindeki sütun aralığı, görsellerin boyutu, haber/duyuru/blog kart ve detayları, iletişim, şampiyonlar, eğitim ve başvuru formları, paylaş düğmeleri, liste ve paragraf aralıkları, telefonda yazı boyutları.
- **[SEO]**: Portföy listesi ve danışman formu başlıkları referansla aynı. Referans ile yerel adres farkları ve önerilen yönlendirmeler `docs/URL_MAP.md` içinde.

## [2026-10-15]

- **[UI]**: Alt sayfa kabukları referans yerleşime alındı. Liste sayfalama düğmeleri ofis listesiyle aynı yuvarlak biçimi kullanır. Portföy, blog, haber, duyuru, kadro, şampiyon, eğitim ve iletişim sayfalarının kart, ızgara ve filtre yerleşimi referans ölçülerine çekildi. Danışman başvurusunun tanıtım gövdesi üç dilde canlı sayfadan basılır.
- **[Portal]**: Franchise masasında ofis kullanıcıları listelenir. Ad, e-posta ve telefon düzenlenir; şifre portalda belirlenir. Başka bir ağa da kayıtlı hesap değiştirilemez.
- **[Backend]**: Ana sayfadaki öne çıkan portföy ve popüler şehir kaydırıcıları, portal bağlıyken Reonix’te yayındaki ilanlardan gelir. Kartta il, ilçe, oda ve alan görünür. Şehir kartı o ilin ilan listesini açar.
- **[Backend]**: Public danışman sayfasına yazılan yorum, Reonix süperadmin onaylamadan sitede görünmez. Onay ve ret `/admin/consultant-reviews` ekranındadır. Katalogdan gelen eski yorumlar yayında kalır.
- **[UI]**: Franchise masasının başına “Panel” geldi: ofis, danışman, portföy, kişi ve bu yıl kapanış özetleri; portföy kategori, durum ve satılık/kiralık dağılımı; kişi tipleri; son 12 ayın satılık ve kiralık portföy, kapanış, ortalama fiyat, kapanış hacmi ve hizmet bedeli grafikleri; ofis sıralaması. Veri Reonix’in yeni salt okunur `integrations/portal/desk/stats` ucundan gelir ve 10 dakika önbellekte tutulur.
- **[UI]**: Ofis “Özet” sayfası Reonix panelini izler. Broker, ofis yöneticisi ve manager için onay bekleyenler, düzeltme bekleyenler, bugünün nöbetçileri, beş gösterge, hızlı işlemler, finansal özet, aylık kapanış ve portföy büyüme grafikleri ile performans sıralaması gelir. Agent kendi portföy, randevu ve hizmet bedeli özetini görür.
- **[UI]**: `/portal` Apple tarzı cam tasarıma geçti. Masaüstünde yan menü, tablette ikon şeridi, telefonda yüzen alt sekme çubuğu ve “Diğer” sayfası var. Bildirimler üstte kısa süreli kart olarak çıkar, yüklenirken iskelet görünür. Kişi, portföy ve talep silme onay ister. Tüm şifre alanlarında göster/gizle düğmesi var. API çağrıları, yetkiler ve adresler değişmedi.
- **[UI]**: Reonix’ten gelen ofis listesi referans sayfa kabuğunu kullanır: “Anasayfa / Ofislerimiz” yolu, “Startkey Türkiye | Ofislerimiz” başlığı, “{n} Ofis Bulundu” sayısı ve kartta “Şehir / İlçe” konumu. Liste sayfası tohumlanmamış olsa da bu metinler TR/EN/DE için gelir; ofisler Türkçe alfabe sırasıyla, telefonlar “+90 (232) 812-1872” biçiminde gösterilir.
- **[UI]**: Ofis detay ve danışman detay sayfaları referans yerleşime alındı: iletişim bloğu, sekmeler, ekip grupları, boş ilan metni, harita ve yorum formu. Public danışman sayfası referans şablonu açar; Figma taslağı `?layout=draft` ile durur.
- **[UI]**: Sayfa başlığı şeridi referans breadcrumb ile eşitlendi: beyaz başlık, “Anasayfa / Ofislerimiz” yolu ve “/” ayracı.
- **[UI]**: Ofis kartı, arama çubuğu ve sayfalama referans stile getirildi: kartlar arası boşluk, tam genişlik logo, lacivert ofis adı, yuvarlak sosyal düğmeler, tek satır arama çubuğu ve yuvarlak sayfa düğmeleri.
- **[Backend]**: Public ofis ve danışman kataloğu Reonix’e bir kerelik yazılır. Ofis adı danışmanı düşer, aynı broker tek kişi olur, yayınlanan yorum Reonix kullanıcısında kalır ve public danışman sayfasında görünür.
- **[Bugfix]**: Ofis ve danışman fotoğraf boyutu canlı web derlemesinde tip hatası verdiği için düzeltildi.
- **[UI]**: Aynı kişi birden fazla ofisin broker’ı olabilir. İkinci ofise aynı e-posta ile eklenince yeni profil açılmaz. Portalda birden fazla ofisi olan hesap ofis değiştirir.
- **[UI]**: Ofis logosu listede 413×194, detayda 576×269 geniş bant; danışman fotoğrafı kare. Referanstaki kırpma oranı kullanılıyor.

## [2026-10-14]

- **[UI]**: Talep formunda diğer StartKey portföyleriyle eşleşme seçilir. Kullanıcı bu seçeneğin varsayılanını profilinden açıp kapatır.
- **[UI]**: Portal şifre sıfırlama bağlantısı StartKey adresine gider. Sosyal giriş eklenmedi.
- **[UI]**: Ana sayfadaki öne çıkan portföyler ile ofis ve danışman araması, portal bağlantısı varken Reonix katalogundan gelir.
- **[UI]**: Portal kapanışında iç ofis işbirliği, eşleşen talep ve gösterim sözleşmesi seçilebiliyor.
- **[UI]**: Portal kapanışı alıcı, hizmet bedeli, evrak ve onay adımını Reonix’e gönderir.
- **[UI]**: Portalda büyük dosya parça parça yüklenir. Sesli taslak, hizmet bedeli dilimi ve takvim rozeti kaydedilir.
- **[UI]**: Public ofis, danışman ve portföy kartları, kayıtta fotoğraf varsa onu StartKey üzerinden gösterir.
- **[UI]**: Portal portföyünde aktife alma, zorunlu özellikler, evrak ve EİDS alanları doldurulabiliyor.
- **[Backend]**: Portal bağlantısı varken ofis, portföy ve danışman sayfaları Reonix katalogundan okunur. İlan formu Reonix’te kişi ve talep açar. Eşleşme, rozet, hizmet bedeli, hakediş, abonelik ve kapanış formları portaldan yazılır.
- **[Bugfix]**: Ofis, portföy ve danışman listelerinde kayıt yokken sayfa 404 yerine boş liste uyarısı gösteriyor.

- **[Architecture]**: StartKey portalı Reonix’i göstermez. Broker, agent ve ofis yöneticisinin ofis işi Reonix’te kalır ve portal üzerinden, sunucudaki izin listeli vekille yönetilir. CMS ve genel iletişim formu StartKey veritabanında kalır.
- **[UI]**: `/portal` giriş, masa ve ofis ekranları sade cam görünüme alındı. Public site referans yerleşiminde kaldı.

- **[Infra]**: Canlı güncelleme `make deploy` ile sırayla çekilir: git pull, web imajı, web ve API ayağa kalkar. Volume silinmez, `docker compose down` çalışmaz.
- **[Security]**: İletişim, eğitim, franchise, danışman başvurusu, ilan iletişim ve danışman yorumu formları görünür reCAPTCHA kutusunu kaldırdı. Doğrulama, v3 anahtarları tanımlanınca görünmez skor ve forma özel action ile yapılır.

## [2026-10-11]

- **[Security]**: Ana sayfa bülten formu görünür reCAPTCHA v2 kutusunu kaldırdı. Doğrulama, v3 site ve secret anahtarı tanımlanınca görünmez reCAPTCHA v3 skoru ile yapılır.
- **[UI]**: Ana sayfadaki portföy, ofis ve danışman arama alanları ile bülten girişleri arasına boşluk kondu.
- **[UI]**: 1600px ve üstünde header container 1600px, arama container’ı 1520px. Referanstaki geniş satır. Diğer bölümler 1320px. Yazı, görsel ve buton ölçeği %80.
- **[UI]**: Sayfa container’ı referans genişliğine döndü (masaüstünde 1320px). Yazı, görsel ve buton ölçeği 768px ve üstünde %80 kaldı.

## [2026-10-10]

- **[UI]**: Şehir başlığı kartların üstünde ortalandı. İlan kartında kiralık/satılık solda kırmızı, tür sağda lacivert; fiyat lacivert.
- **[UI]**: SSS soruları kapalı açılıyor. Kapalıyken lacivert artı, açıkken kırmızı eksi görünüyor.
- **[UI]**: Şehir kaydırıcısının altındaki noktalar referanstaki halka ve iç daire oldu. Aktif nokta kırmızı halka.
- **[UI]**: Akademi video bandı ve bülten başlığı, adımlar başlığıyla aynı ortalanmış kolonda.
- **[UI]**: “3 Adımda Gayrimenkul Uzmanı Olun” başlığı ortalandı. “Franchise Konusunda Merak Edilenler” solda, görselin yanında ve aynı başlık ölçüsünde.
- **[UI]**: Hakkında fotoğrafı kolondan dar; alttaki fotoğraf köşeye biniyor, küp dönüyor ve yüzen şekil sağ üstte görünüyor. Bölümler soldan, sağdan veya aşağıdan kayarak geliyor.
- **[UI]**: Hakkında bölümlerinin zemini referanstaki gri (`#f9f9f9`). Fotoğraf ve metin yan yana; köşe şekli görünür. Beyaz kartların iç boşluğu 20px.
- **[UI]**: Anasayfa sayaçları ikon, kırmızı rakam, artı ve ayraçla referans sırasına alındı. İlanların altındaki bölümler (hakkında, ofis, adımlar, ilan bandı, video, şehirler, SSS, bülten) aynı yerleşim ve renklerle hizalandı.
- **[UI]**: Footer metni lacivert zeminde yeniden beyaz; oklar kırmızı. Butonlar referanstaki iki yarım renk geçişini kullanıyor. Hero görseli sayfa genişliğinde. Menüdeki artı işaret etiketin yanında; üzerine gelince yazı kırmızı oluyor, alt çizgi uzuyor ve artı 180 derece dönüyor.

## [2026-10-09]

- **[UI]**: Header, startkey.com.tr ölçülerinden Tailwind ile kuruldu. 768px ve üstünde `%80` (`--sk-scale: 0.8`). Logo, menü, dil adı ve butonlar tek satırda.
- **[UI]**: Header menüsü artık tek satırda ve aralıklı. Dil seçici bayrak ve dil adıyla butonların solunda. Arama sekmeleri altı çizili metin, alanlar gri kutu.
- **[Bugfix]**: Anasayfa 500’ü, API’nin eksik portföy/ofis seed dosyasında kapanmasından geliyordu. Dosya yoksa seed atlanır ve PHP ayağa kalkar. Docker diski dolu olduğu için Postgres de yazamıyordu; kullanılmayan build önbelleği temizlendi.
- **[UI]**: Header dil seçici sağ uca alındı ve yalnızca bayrak olarak gösteriliyor.
- **[Bugfix]**: Eğitim ve iki Almanca makale açıklamasındaki sohbet arayüzü işaretlemesi çıkarıldı. Metin yönü `text-left` ile kilitlenmiyor; aralıklar derlenmeyen `--sk-scale` sınıflarına bağlı değil. Sınıf dönüştürücü Bootstrap `text-start` / `text-end` sınıflarını artık fiziksel sola/sağa çevirmiyor.
- **[Frontend]**: Public sitenin Bootstrap ve Fela CSS’i kalktı. Görünüm Tailwind token’ları ve utility sınıflarıyla duruyor; menü, dil seçici, arama lookup’ları, carousel, lightbox ve sayaçlar React tarafında. Portal aynı kaldı.
- **[Frontend]**: Yerel Startkey Akademi kopyası (`/akademi`, WordPress anlık görüntüsü, asset’ler ve çekme script’leri) kaldırıldı. Yeni tasarım ayrıca yapılacak. Header’daki Çevrimiçi Eğitimler `startkeyakademi.net` adresini açar. Kurumsal Seminerler / Eğitimler duruyor.
- **[Frontend]**: Kurumsal site ve Portal masaüstü ve tablette (768px ve üstü) %20 küçültüldü. Tüm CSS uzunlukları ve görsel `width`/`height` ölçüleri `--sk-scale` (0.8) ile çarpılıyor; telefonlar referans ölçüsünde kalıyor. Tema, kütüphane ve portal CSS’i `scripts/scale-css.py` ile yeniden yazıldı.
- **[Frontend]**: Header masaüstünde daha geniş satır ve sıkı aralıkla düzenlendi: menü etiketleri ve “+” işareti alt satıra geçmiyor, butonlar taşmıyor, logo sıkışmıyor (tr/en/de, 992px ve üstü; 992–1199px arasında header yazısı biraz daha küçük).

## [2026-09-29]

- **[Frontend]**: Portal girişinden Google ve Office 365 butonları kaldırıldı.
- **[Security]**: Portal ofis ve danışman uçları, oturum çerezi yoksa controller’a girmeden 401 döner. Giriş ve çıkış uçları açık kalır.
- **[Bugfix]**: Header danışman başvuru yazısı tr/en/de içerikten gelir. Danışman formunda İngilizce ve Almanca captcha hatası ile “Office Assistant” etiketi düzeltildi.
- **[Backend]**: Franchise sistemleri Reonix portal ucuna JSON istek ve JSON cevap ile bağlanır. Anahtar franchise ortamında kalır; Reonix yalnızca o anahtarın hash’i ile ağı tanır.
- **[Backend]**: Startkey Portal, Reonix’e yalnızca sunucudan bağlanır. Ofis başvurusu, danışman başvurusu, ofis açma, broker ve agent ekleme ile paket eşlemesi bu kanaldan yapılır. Tarayıcıya karşı uç adresi ve token dönmez.
- **[Frontend]**: Portal girişi oturum açar. Admin ofis ve danışman başvurularını, owner broker ve agent eklemeyi görür. Header’a Danışman Başvuru eklendi.

## [2026-09-21]

- **[Bugfix]**: Akademi `/akademi/egitimler` (ve sayfa 2–3 + kategori arşivleri) soldaki Filtrele formunu WordPress REST iskeleti yerine gömülü kategori/eğitmen listesiyle gösteriyor; eksik kapanış `div` eğitim ızgarasını sol kolona gömmüyordu.
- **[Infra]**: API, `cms_listings` doluysa seed atlar; healthcheck `pgrep php-fpm`; nginx `service_started` bekler. Canlı `up` artık ağı silmez, tam seed yüzünden takılmaz.
- **[Infra]**: API healthcheck `start_period` 10 dakikaya çıktı; canlıda tam seed 2 dakikayı aşınca `unhealthy` olmuyor.
- **[Infra]**: NPM’in bağlı olduğu `startkey-network` overlay’de `external` oldu; `compose up/down` ağı silmeye çalışmaz.
- **[Frontend]**: Kurumsal ve Akademi `robots.txt`, `sitemap.xml` / `sitemap_index.xml`, `llms.txt` ve 404/500 hata sayfaları eklendi. Kurumsal 404 Fela `error-wrap` ile TR Akademi metnini kullanır; Akademi bilinmeyen yollar referanstaki `404-hata-2` belgesini HTTP 404 olarak döner.
- **[Frontend]**: Header/footer CRM yazısı Portal oldu; tıklanınca ReOS giriş ekranının yerel kopyası (`/portal`, tr/en/az/ru) açılıyor.
- **[Bugfix]**: Akademi eğitim detayında sağdaki Sepete Ekle kutusu referanstaki gibi kaydırınca sayfayla gidiyor (yapışmıyor). Sol kolon Elementor `%67` genişliğinde; tanıtım videosu daralmıyor.
- **[Bugfix]**: Akademi eğitim detayında “Sepete Ekle” kutusu sağ kolona oturdu; 23 eğitim sayfası referanstan yeniden çekildi ve iki kolonlu yerleşim Elementor animasyonu olmadan da duruyor.
- **[Frontend]**: Danışman detayı varsayılan olarak Figma taslağına yakın yeni şablonu açar (yıl istatistikleri, ortak sosyal ikonlar). Eski referans şablon `?layout=classic` ile durur. Üst bilgi (istatistik kartları, isim, iletişim çizgileri, sosyal ikonlar) web için sıkılaştırıldı; Hakkımda / Portföyler / Yorumlar orijinal markup’a alındı.

## [2026-09-19]

- **[Infra]**: Web imajı `public/media` içermez; klasör runtime’da bağlanır. Satıver/NPM yanı için `docker-compose.behind-npm.yml` host portu açmaz.
- **[Docs]**: Canlı kurulum kılavuzları eklendi: boş VPS (`SETUP.md`), Satıver/ResidenceHero yanına (`SETUP_COLOCATED.md`), görsel/veri/imaj yolu (`MEDIA.md`).
- **[Frontend]**: Akademi Eğitimler sol “Filtrele” formu (kategori/eğitmen) ve eğitim detayındaki “Yorumlar” puan özeti referanstan sayfaya gömüldü; filtre WordPress AJAX’ı yerine yerel `?term_id=` ve eğitmen sayfalarına gider.
- **[Frontend]**: Ana sayfa sayaçları (84 / 720 / 1082 / 35), seminer şeridi (6) ve öne çıkan ilanlar canlı siteden yenilendi; EN/DE carouseller TR’den ayrı set gösteriyor.
- **[Frontend]**: `/tr/sayfa/startkey`, `/en/page/startkey`, `/de/page/startkey` ve `/tr/sayfa/medyada-biz` statik sayfaları eklendi; EN haber “Media Us” ve EN/DE blog “General” kategorileri canlıdan alındı.
- **[Backend]**: Portföy seed’i 721 ilana çıktı (482977 Şirinyer kiralık); öne çıkan ilanlar dile göre `property_translations.is_featured` ile tutuluyor.
- **[Frontend]**: Akademi eksik public sayfaları eklendi: giriş/kayıt, eğitmenler ve profiller, eğitim kategorileri, blog yazıları, sepet/ödeme/kontrol paneli ve ders koruma ekranları.
- **[Backend]**: Portföy, ofis ve danışman seed’leri referans sitedeki tam public listelerle güncellendi (720 ilan, 84 ofis, 1082 danışman; tr/en/de).
- **[Frontend]**: Akademi Eğitimler arşivi (3 sayfa) ve 23 eğitim detayı `/akademi/egitimler/...` altında referans belgelerinden eklendi.
- **[Frontend]**: startkeyakademi.net/akademi sayfası yerel `/akademi/akademi` altına vizyon/misyon, sayaçlar, geri bildirimler ve ekip kartlarıyla eklendi.
- **[Bugfix]**: Akademi SSS sol sekme listesi (Genel, Ödeme, Geri Ödeme, Sipariş Verme, Destek) artık tıklanıyor ve hover alıyor; eksik Elementor nested-tabs JS’i eklendi.
- **[Frontend]**: Akademi footer sayfaları (SSS, İletişim, KVKK, Kullanım Koşulları, Gizlilik, Geri Ödeme, Çerez) `/akademi/...` altında referans belgelerinden eklendi; footer e-posta ikonları korundu.
- **[Bugfix]**: Danışman ve ofis listesinde arama sonrası seçili ofis/il filtresi artık ID yerine ofis veya şehir adını gösterir.
- **[Bugfix]**: Akademi anasayfası LiteSpeed UCSS yerine `LSCWP_CTRL=before_optm` belgesi ve Elementor inline CSS ile yeniden çekildi; ızgara, boşluk ve görseller referansla hizalandı.
- **[Frontend]**: Ofisler ve danışmanlar liste/detay şablonları üç dilde eklendi; kısa ofis slug’ları (`/1872`), id/slug yolları, filtreler ve ofis ekibi kartları referans markup ile çalışır.
- **[Backend]**: `cms_offices` / `cms_consultants` CRM şablon tabloları ve `/api/v1/consultants/{id}/comments` (captcha + dakikada 5 istek) eklendi.
- **[Frontend]**: startkeyakademi.net anasayfası yerel `/akademi` altına, kurumsal layout’tan ayrı WordPress markup ve lokal asset’lerle eklendi. Alt yollar `/akademi/...` olarak map edilir; Çevrimiçi Eğitimler artık bu adresi açar.

## [2026-09-17]

- **[Frontend]**: Portföylerimiz liste ve ilan detay sayfaları üç dilde paylaşılan dinamik şablonlarla eklendi; sol filtre, sıralama, galeri, danışman kartı ve ofis/danışman URL mimarisi referans markup ile çalışır.
- **[Backend]**: `cms_listings` CRM şablon tabloları, filtre/sıralama çözümlemesi ve `/api/v1/listings/{id}/inquiries` (captcha + dakikada 5 istek) eklendi; referanstan 68 ilanlık örneklem üç dilde seed edilir.
- **[Frontend]**: Footer’daki Franchise başvuru, KVKK ve Hizmet Sözleşmesi sayfaları üç dilde (KVKK yalnızca TR) referans markup ile eklendi; footer linkleri Portföy ve Ofis dışında çalışır.
- **[Backend]**: Franchise formu `cms_pages` payload’ı, KVKK/Hizmet Sözleşmesi CMS satırları ve `/api/v1/franchise/applications` (captcha + dakikada 5 istek) eklendi.

- **[Bugfix]**: Tamamlanan eğitim detayında referanstaki gibi ön başvuru formu gizlendi; form yalnızca devam eden seminerlerde duruyor.
- **[Bugfix]**: İletişim haritası Google embed adresindeki `&#39;` entity yüzünden boş kalıyordu; kesme işareti çözülerek harita yeniden yüklenebilir hale getirildi.
- **[Frontend]**: Akademi Seminerler/Eğitimler listesi (devam eden + tamamlanan), eğitim detayları ve İletişim sayfası üç dilde referans markup ile eklendi. Çevrimiçi Eğitimler harici `startkeyakademi.net` bağlantısı olarak kaldı.
- **[Backend]**: `cms_trainings` CMS tabloları, İletişim sayfa payload’ı, `/api/v1/corporate` çözümlemesi, iletişim mesajı ve eğitim ön başvuru endpoint’leri (captcha + dakikada 5 istek) eklendi; 100 eğitim üç dilde seed edildi.
- **[Bugfix]**: Blog sağ sütunu referanstaki 6 popüler yazıyı 85×85 kırpılmış görsellerle gösteriyor; sayfalama kartların yanında değil listenin altında.

- **[Bugfix]**: Şampiyonlarımız sayfasında “Startkey Türkiye” üst boşluğu ve Ağustos / II. Çeyrek ızgara yapısı referans HTML sırasına çekildi.
- **[Bugfix]**: Haber, duyuru ve blog listeleri artık referans sitedeki sayfa sırasını kullanıyor; `external_id` sıralaması kaldırıldı (ör. 38. Sayı ilk sayfada, Melis duyurusu son sayfada).
- **[Frontend]**: Kurumsal menüsünün tüm sayfaları paylaşılan dinamik şablonlarla eklendi (Hakkımızda, Vizyon ve Misyon, Yönetim kartları, Medyada Biz, Duyurular, Blog, Şampiyonlarımız); liste ve detay içerikleri Superadmin’in yazacağı aynı CMS satırlarından render edilir.
- **[Backend]**: Haber, duyuru, blog, yönetim ve şampiyon içerikleri için CMS tabloları, seed ve `/api/v1/corporate` çözümleyici eklendi; referanstan çekilen 21 haber, 73 duyuru, 41 blog, 13 yönetici ve 2 şampiyon grubu üç dilde yüklendi.
- **[Bugfix]**: Dil menüsü iç sayfalarda eşdeğer Kurumsal URL’ye geçer; ana sayfa davranışı korunur.

- **[Bugfix]**: Dil menüsü yönlendirmesi `0.0.0.0:3000` yerine ziyaretçinin açık olduğu origin’de kalacak şekilde düzeltildi.
- **[Docs]**: Faz 1 dersleri, doğrulama checklist’i ve script kullanımını içeren sayfa yeniden oluşturma playbook’u eklendi (`docs/PAGE_RECREATION_PLAYBOOK.md`).
- **[Frontend]**: StartKey.com.tr ana sayfası Türkçe, İngilizce ve Almanca olarak referans siteden alınan içerik, asset ve tema çalışma zamanı ile yeniden oluşturuldu.
- **[Backend]**: Ana sayfa istatistik, öne çıkan portföy, popüler şehir ve arama formu lookup verilerini sunan Laravel API eklendi.
- **[Backend]**: Bülten kayıt endpoint'i doğrulama, idempotent e-posta ve dakikada 5 istek sınırı ile eklendi.
- **[Infrastructure]**: PostgreSQL, Redis, Laravel API, nginx ve Next.js yığını `./start.sh` ile tek komutta ayağa kalkacak şekilde Docker'a alındı.
- **[Security]**: Bülten formu için reCAPTCHA v2 doğrulaması ve yetkisiz locale / bilinmeyen lookup reddi eklendi.
