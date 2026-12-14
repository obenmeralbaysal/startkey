export const CITY_PLACEHOLDER = "/img/catalogue-mark.svg";

export type PopularCityCard = {
  cityCode: string;
  image: string;
  name: string;
  urlPath: string;
};

/** Plate order matches the public city row. Names are the reference labels. */
export const POPULAR_CITY_FALLBACK: readonly { plate: number; slug: string; name: string }[] = [
  { plate: 35, slug: "izmir", name: "İzmir" },
  { plate: 45, slug: "manisa", name: "Manisa" },
  { plate: 10, slug: "balikesir", name: "Balıkesir" },
  { plate: 34, slug: "istanbul", name: "İstanbul" },
  { plate: 48, slug: "mugla", name: "Muğla" },
  { plate: 7, slug: "antalya", name: "Antalya" },
  { plate: 6, slug: "ankara", name: "Ankara" },
  { plate: 41, slug: "kocaeli", name: "Kocaeli" },
  { plate: 20, slug: "denizli", name: "Denizli" },
];

const BY_PLATE = new Map(POPULAR_CITY_FALLBACK.map((city) => [city.plate, city]));

/** Plate code without a leading zero. Non-numeric codes are unknown. */
export function normalizePlate(value: string): number | null {
  const trimmed = value.trim().replace(/^0+(?=\d)/, "");
  if (!/^\d+$/.test(trimmed)) return null;
  const plate = Number(trimmed);
  return plate > 0 ? plate : null;
}

export function cityImageForPlate(plate: number | null): string {
  if (plate === null) return CITY_PLACEHOLDER;
  const known = BY_PLATE.get(plate);
  return known ? `/img/cities/${known.slug}.webp` : CITY_PLACEHOLDER;
}

export function portfolioCityHref(locale: string, plate: number): string {
  return `/${locale}/portfoy?FilterDTO.CityId=${plate}`;
}

function localApiImage(image: string): string | null {
  const value = image.trim();
  if (value === "" || value.startsWith("http:") || value.startsWith("https:")) return null;
  if (value.includes("catalogue-mark")) return null;
  return value.startsWith("/") ? value : null;
}

export function staticPopularCities(locale: string): PopularCityCard[] {
  return POPULAR_CITY_FALLBACK.map((city) => ({
    cityCode: String(city.plate),
    name: city.name,
    image: `/img/cities/${city.slug}.webp`,
    urlPath: portfolioCityHref(locale, city.plate),
  }));
}

export function resolvePopularCity(locale: string, city: PopularCityCard): PopularCityCard {
  const plate = normalizePlate(city.cityCode);
  const known = plate === null ? undefined : BY_PLATE.get(plate);
  const stored = localApiImage(city.image);
  const image = stored ?? cityImageForPlate(plate);
  const urlPath = plate !== null && city.urlPath === portfolioCityHref(locale, plate)
    ? city.urlPath
    : plate !== null
      ? portfolioCityHref(locale, plate)
      : city.urlPath;
  return {
    cityCode: plate === null ? city.cityCode : String(plate),
    name: city.name || known?.name || "",
    image,
    urlPath,
  };
}

/** Empty catalogue lists use the nine reference cities so the row is never blank. */
export function popularCityCards(locale: string, cities: readonly PopularCityCard[] | null | undefined): PopularCityCard[] {
  if (!cities || cities.length === 0) return staticPopularCities(locale);
  return cities.map((city) => resolvePopularCity(locale, city));
}
