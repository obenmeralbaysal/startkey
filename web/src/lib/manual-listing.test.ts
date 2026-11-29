import assert from "node:assert/strict";
import test from "node:test";

import {
  contactCreateBody,
  contactOptions,
  filterContacts,
  flattenCategories,
  listingPrice,
  manualDraftBody,
  manualDraftIssues,
  preferCategoryTree,
  recordId,
  searchCategories,
} from "./manual-listing.ts";

const tree = {
  data: [
    {
      id: 1,
      name: "Konut",
      children: [
        { id: 2, name: "Daire", children: [{ id: 3, name: "3+1" }] },
      ],
    },
  ],
};

test("a category tree flattens every level and a flat list does not count as a tree", () => {
  assert.equal(preferCategoryTree(tree), true);
  assert.deepEqual(flattenCategories(tree).map((item) => item.label), ["Konut", "Daire", "3+1"]);
  assert.deepEqual(flattenCategories(tree).map((item) => item.depth), [0, 1, 2]);
  assert.equal(preferCategoryTree({ data: [{ id: 1, name: "Konut" }] }), false);
  assert.deepEqual(searchCategories(flattenCategories(tree), "dai").map((item) => item.id), ["2"]);
  assert.equal(searchCategories(flattenCategories(tree), "yok").length, 0);
  assert.equal(searchCategories(flattenCategories(tree), "  ").length, 3);
  assert.equal(flattenCategories({ data: [] }).length, 0);
});

test("contacts match name or phone digits", () => {
  const options = contactOptions({
    data: [
      { id: 4, first_name: "Ayşe", last_name: "Yılmaz", phone: "0555 111 22 33" },
      { id: 5, first_name: "Ali", last_name: "Demir", phone: "0532 000 00 00" },
    ],
  });
  assert.equal(filterContacts(options, "").length, 2);
  assert.equal(filterContacts(options, "ayşe")[0]?.id, "4");
  assert.equal(filterContacts(options, "555111")[0]?.id, "4");
  assert.equal(filterContacts(options, "yok").length, 0);
});

test("a new contact needs name and phone and keeps an empty email null", () => {
  assert.equal(contactCreateBody({ firstName: " ", lastName: "Yılmaz", phone: "555", email: "" }), null);
  assert.equal(contactCreateBody({ firstName: "Ayşe", lastName: "Yılmaz", phone: "555", email: "not-an-email" }), null);
  assert.deepEqual(contactCreateBody({ firstName: " Ayşe ", lastName: "Yılmaz", phone: "555", email: "" }), {
    first_name: "Ayşe",
    last_name: "Yılmaz",
    phone: "555",
    email: null,
  });
});

test("empty price is not sent as zero", () => {
  assert.equal(listingPrice(""), null);
  assert.equal(listingPrice("   "), null);
  assert.equal(listingPrice("0"), null);
  assert.equal(listingPrice("0.0"), null);
  assert.equal(listingPrice("1500000"), 1500000);
  const empty = {
    contactId: "1",
    categoryId: "2",
    type: "sale",
    price: "",
    cityId: "3",
    districtId: "4",
    neighborhoodId: "5",
  };
  assert.equal(manualDraftBody(empty), null);
  assert.deepEqual(manualDraftIssues(empty), ["price"]);
  assert.equal(manualDraftBody({ ...empty, price: "0" }), null);
  assert.deepEqual(manualDraftBody({ ...empty, price: "250000", title: "  " }), {
    contact_id: 1,
    category_id: 2,
    city_id: 3,
    district_id: 4,
    neighborhood_id: 5,
    price: 250000,
    type: "sale",
    title: null,
  });
  assert.equal(manualDraftBody({ ...empty, price: "10", type: "lease" }), null);
  assert.equal(recordId({ data: { id: 9 } }), "9");
  assert.equal(recordId({ id: "12" }), "12");
  assert.equal(recordId({}), "");
});
