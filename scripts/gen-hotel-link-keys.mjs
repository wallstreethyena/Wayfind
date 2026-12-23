#!/usr/bin/env node
// Rebuilds the KEYS string in lib/hotelBookingLinkKeys.js from
// lib/hotelBookingLinksData.js. Run it after editing that list.
import fs from "node:fs";
import { HOTEL_BOOKING_LINKS } from "../lib/hotelBookingLinksData.js";
import { hotelLinkKey } from "../lib/hotelBookingLinkKeys.js";
const file = new URL("../lib/hotelBookingLinkKeys.js", import.meta.url);
const keys = HOTEL_BOOKING_LINKS.map((r) => hotelLinkKey(r.placeId)).join("");
fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/const KEYS = "[^"]*";/, `const KEYS = "${keys}";`));
console.log(`gen-hotel-link-keys: ${HOTEL_BOOKING_LINKS.length} hotels`);
