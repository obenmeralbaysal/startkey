import assert from "node:assert/strict";
import test from "node:test";

import {
  CITY_PLACEHOLDER,
  popularCityCards,
  portfolioCityHref,
  resolvePopularCity,
  staticPopularCities,
} from "./popular-cities.ts";

test("static fallback is the nine reference cities in order", () => {
  const cards = staticPopularCities("tr");
  assert.deepEqual(
    cards.map((city) => city.cityCode),
    ["35", "45", "10", "34", "48", "7", "6", "41", "20"],
  );
  assert.deepEqual(
    cards.map((city) => city.name),
    ["İzmir", "Manisa", "Balıkesir", "İstanbul", "Muğla", "Antalya", "Ankara", "Kocaeli", "Denizli"],
  );
  assert.equal(cards[5].urlPath, "/tr/portfoy?FilterDTO.CityId=7");
  assert.equal(cards[6].image, "/img/cities/ankara.webp");
  assert.equal(cards[6].urlPath, "/tr/portfoy?FilterDTO.CityId=6");
});

test("known plates fill a missing image and drop a leading zero from the city link", () => {
  const card = resolvePopularCity("en", {
    cityCode: "06",
    name: "Ankara",
    image: "",
    urlPath: "/en/portfoy?FilterDTO.CityId=06",
  });
  assert.equal(card.cityCode, "6");
  assert.equal(card.image, "/img/cities/ankara.webp");
  assert.equal(card.urlPath, portfolioCityHref("en", 6));
});

test("a local API image is kept and an unknown plate uses the placeholder", () => {
  const kept = resolvePopularCity("tr", {
    cityCode: "35",
    name: "İzmir",
    image: "/media/micrositecontent/izmir.png",
    urlPath: "/tr/portfoy?FilterDTO.CityId=35",
  });
  assert.equal(kept.image, "/media/micrositecontent/izmir.png");
  assert.equal(kept.urlPath, "/tr/portfoy?FilterDTO.CityId=35");

  const unknown = resolvePopularCity("de", {
    cityCode: "99",
    name: "Diğer",
    image: "https://example.test/city.png",
    urlPath: "/de/immobilien?city=99",
  });
  assert.equal(unknown.image, CITY_PLACEHOLDER);
  assert.equal(unknown.urlPath, "/de/portfoy?FilterDTO.CityId=99");
});

test("an empty API list falls back to the static cities", () => {
  assert.equal(popularCityCards("tr", []).length, 9);
  assert.equal(popularCityCards("tr", null).length, 9);
  assert.equal(popularCityCards("tr", [{ cityCode: "34", name: "İstanbul", image: "", urlPath: "" }]).length, 1);
});
