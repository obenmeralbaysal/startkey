# REOS paket sözleşmesi (P1–P15)

Üç geliştirici paralel çalışır. Her paket yalnız kendi dosyalarına ve ilgili kayıt listesinin **sonuna bir satır** (sonda virgül) ekler. `main` her birleşmeden sonra yeniden alınır. Aynı satırı iki paket değiştirmez.

## Genel Merkez bölümü

1. `web/src/lib/desk-registry.ts` içinde `DESK_SECTION_DEFS` sonuna bir nesne.
   - `sub`: `"none"` (`/portal/desk/<section>`, fazla parça `null`), `"office-id"`, `"office-id-tab"` veya `"id-or-tab"` (sayısal id veya `pathTabs` adı; varsayılan adres bölüm köküdür, ilk sekme değildir).
2. `web/src/components/portal/desk/screens.tsx` içinde `DESK_SCREENS` sonuna bir satır.
3. Ekranın kendi dosyaları: `web/src/components/portal/desk/<paket>/`.

`parseDeskParts` ve `desk-shell` menüsü tanımdan türer. Onları ayrıca düzenlemeyin.

## Genel Merkez ofis sekmesi

1. `web/src/lib/desk-registry.ts` içinde `OFFICE_TAB_DEFS` sonuna `{ id, label }`.
2. `web/src/components/portal/desk/office/tabs.tsx` içinde `OFFICE_TAB_SCREENS` sonuna bir satır.
3. Sekmenin kendi dosyası: `web/src/components/portal/desk/office/<Tab>.tsx`.

## Ofis portalı bölümü

1. `web/src/components/portal/office/screens/registry.tsx` içinde `OFFICE_SCREENS` sonuna bir satır: `"<url-parçası>": Component`.
2. Ekranın kendi dosyası: `web/src/components/portal/office/screens/<paket>.tsx`.

Ofis menüsü `web/src/lib/portal-ux.ts` içindeki `officeMenu` ile role göre kurulur. `OFFICE_MENU_ENTRIES` boştur ve menüye bağlı değildir. Yeni bir menü satırı, ilgili rol kontrolünün yanına `officeMenu` içinde eklenir.

## StartKey API

`api/routes/portal/<paket>.php` dosyasına `Route::...` satırları. `api/routes/api.php` bir daha düzenlenmez. Rotalar `v1` öneki ve portal oturumunu miras alır. Dosyalar ada göre sıralı yüklenir, `portal/office/{path}` yakalayıcısından önce.

## Listeler

`@/components/portal/common`: `ExportButton`, `FilterBar`, `EmptyState`, `ErrorNote`.

`FilterBar` / `usePersistentFilters(anahtar, varsayılanlar)`: filtre URL'de ve `localStorage` içinde (`sk:filters:<anahtar>`) kalır; açılışta URL kazanır.

Sunucu Excel dosya adı: `<rapor>-<yyyymmdd>.xlsx`. İstemci dışa aktarma aynı adı kullanır. Kayıt yoksa boş dosya inmez.

## Görünüm

StartKey belirteçleri (`web/src/app/portal/portal.css`): `--accent`, `--r`, `--r-sm`, `--tap` (44px), `--material*`, gölgeler, `--ux-navy`, `--ux-red`. Yeni renk yok. Sınıflar: `glass-card`, `glass-fields`, `glass-muted`, `glass-notice`, `glass-empty`, `ux-table` ve `office/ui.tsx`.

Türkçe REOS terimleri: «Excel'e Aktar», «Filtrele», «Temizle», «Yeni …».

390px genişlikte yatay taşma yok. Dokunma alanı en az `var(--tap)`.

Ortak bileşen stilleri `web/src/app/portal/portal-common.css` içindedir. `portal.css` dosyasına ekleme yapılmaz.

## Portföy bölgesi

`web/src/components/portal/office/work.tsx` içinde `startDictation` … `primaryLabel` (#24 / #26 / #27 inene kadar) donuktur. O blok ve `OfficeWork` if zinciri aynı kalır. İzleyen iş bu bölgeyi `office/screens/portfolios.tsx` dosyasına taşır.

## Kontrol listesi (her paket PR'ı)

- Yalnız kendi dosyaları + kayıt listelerine birer satır.
- `npx tsc --noEmit`, `node --test 'src/**/*.test.ts'`, `npx eslint`, `npm run build` geçer.
- UX Designer gözden geçirir; TM testi PASS olmadan birleşme yok.
