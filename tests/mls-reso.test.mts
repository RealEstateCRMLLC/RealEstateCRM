import test from "node:test";
import assert from "node:assert/strict";

import { normalizeResoListing } from "../src/lib/reso-normalize.ts";
import { commissionForListing, buyerConcessionForListing, clampCommissionBps, DEFAULT_COMMISSION_BPS } from "../src/lib/commission.ts";

test("normalizeResoListing maps RESO fields to Listing", () => {
  const n = normalizeResoListing({
    ListingId: "MLS-1", StandardStatus: "Active", ListPrice: 425000,
    StreetNumber: "123", StreetName: "Elm", StreetSuffix: "St",
    City: "Sterling Heights", StateOrProvince: "MI", PostalCode: "48313",
    BedroomsTotal: 4, BathroomsTotalDecimal: 2.5, LivingArea: 2400,
    YearBuilt: 1998, PropertyType: "Residential", PublicRemarks: "Nice",
    ListAgentKey: "AGENT-9", ListingContractDate: "2026-01-15",
    Media: [{ MediaURL: "https://x/1.jpg" }],
  });
  assert.equal(n.mlsNumber, "MLS-1");
  assert.equal(n.status, "ACTIVE");
  assert.equal(n.address, "123 Elm St");
  assert.equal(n.listPrice, 425000);
  assert.equal(n.bedrooms, 4);
  assert.equal(n.bathrooms, 2.5);
  assert.equal(n.listAgentMlsId, "AGENT-9");
  assert.ok(n.photos?.includes("https://x/1.jpg"));
});

test("normalizeResoListing maps Closed to SOLD with ClosePrice", () => {
  const n = normalizeResoListing({ ListingKey: "K2", StandardStatus: "Closed", ClosePrice: 395000, CloseDate: "2026-02-01" });
  assert.equal(n.status, "SOLD");
  assert.equal(n.soldPrice, 395000);
});

test("normalizeResoListing rejects missing listing id", () => {
  assert.throws(() => normalizeResoListing({ ListPrice: 1 }), /Missing ListingId/);
});

test("normalizeResoListing status map covers contract/cancel variants and uppercases unknowns", () => {
  const base = { ListingId: "S1" };
  assert.equal(normalizeResoListing({ ...base, StandardStatus: "Active Under Contract" }).status, "PENDING");
  assert.equal(normalizeResoListing({ ...base, StandardStatus: "Canceled" }).status, "WITHDRAWN");
  assert.equal(normalizeResoListing({ ...base, StandardStatus: "Cancelled" }).status, "WITHDRAWN");
  assert.equal(normalizeResoListing({ ...base, Status: "Pending" }).status, "PENDING"); // falls back to .Status
  assert.equal(normalizeResoListing({ ...base, StandardStatus: "Coming Soon" }).status, "COMING SOON"); // unknown -> uppercased raw
  assert.equal(normalizeResoListing({ ...base }).status, "ACTIVE"); // default
});

test("normalizeResoListing handles messy numerics, dates, and address parts", () => {
  const n = normalizeResoListing({
    ListingId: "M2", ListPrice: "425000", LivingArea: 2400.6, BedroomsTotal: "",
    BathroomsFull: 2, LotSizeAcres: "0.25", YearBuilt: "1998",
    StreetNumber: "9", StreetName: "Oak", StreetSuffix: "Ave", UnitNumber: "4B",
    CloseDate: "not-a-date", ListingContractDate: "2026-03-01",
    PropertyType: "Single Family", Photos: ["https://x/a.jpg"],
  });
  assert.equal(n.listPrice, 425000); // numeric string coerced
  assert.equal(n.squareFeet, 2401); // ints rounded
  assert.equal(n.bedrooms, null); // empty string -> null, not 0
  assert.equal(n.bathrooms, 2); // BathroomsFull fallback
  assert.equal(n.address, "9 Oak Ave #4B"); // unit appended
  assert.equal(n.soldDate, null); // invalid date -> null
  assert.ok(n.listDate instanceof Date);
  assert.equal(n.propertyType, "SINGLE_FAMILY");
  assert.ok(n.photos?.includes("https://x/a.jpg")); // Photos[] fallback when no Media
});

test("normalizeResoListing prefers UnparsedAddress and defaults the rest", () => {
  const n = normalizeResoListing({ ListingId: "M3", UnparsedAddress: "1 Main St, Troy, MI 48084", StandardStatus: "Expired" });
  assert.equal(n.address, "1 Main St, Troy, MI 48084");
  assert.equal(n.status, "EXPIRED");
  assert.equal(n.listPrice, null);
  assert.equal(n.city, null);
  const bare = normalizeResoListing({ ListingId: "M4" });
  assert.equal(bare.address, "Unknown Address");
  assert.equal(bare.photos, null);
});

test("commission defaults to 3% and honors per-listing override", () => {
  assert.equal(DEFAULT_COMMISSION_BPS, 300);
  assert.equal(commissionForListing({ listPrice: 400000, soldPrice: null, commissionBps: null }), 12000);
  assert.equal(commissionForListing({ listPrice: 400000, soldPrice: null, commissionBps: 250 }), 10000);
  assert.equal(commissionForListing({ listPrice: 400000, soldPrice: 410000, commissionBps: 300 }), 12300);
});

test("buyer concession is separate and bps are clamped", () => {
  assert.equal(buyerConcessionForListing({ listPrice: 400000, buyerConcessionBps: 100 }), 4000);
  assert.equal(clampCommissionBps(99999), 1000);
  assert.equal(clampCommissionBps(-5), 0);
  assert.equal(clampCommissionBps("nope"), 300);
});
