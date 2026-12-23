export type DirectoryFilterMode = "office" | "consultant";

export type DirectoryFilterLabels = {
  heading: string;
  name: string;
  firstName: string;
  lastName: string;
  country: string;
  city: string;
  district: string;
  office: string;
  choose: string;
  submit: string;
};

export function directoryFilterLabels(locale: string, mode: DirectoryFilterMode): DirectoryFilterLabels {
  if (locale === "en") {
    return { heading: mode === "office" ? "Search Office :" : "Search Consultant :", name: "Office Name", firstName: "First Name", lastName: "Last Name", country: "Country", city: "City", district: "District", office: "Office", choose: "Choose", submit: "Search" };
  }
  if (locale === "de") {
    return { heading: mode === "office" ? "Büro suchen :" : "Berater suchen :", name: "Büroname", firstName: "Vorname", lastName: "Nachname", country: "Land", city: "Stadt", district: "Bezirk", office: "Büro", choose: "Wählen", submit: "Suchen" };
  }
  return { heading: mode === "office" ? "Ofis Ara :" : "Danışman Ara :", name: "Ofis Adı", firstName: "Ad", lastName: "Soyad", country: "Ülke", city: "İl", district: "İlçe", office: "Ofis", choose: "Seçiniz", submit: "Ara" };
}
