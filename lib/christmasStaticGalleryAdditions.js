// lib/christmasStaticGalleryAdditions.js: Christmas event photos added after
// the main CHRISTMAS_STATIC_GALLERY in lib/christmasPlacePhotos.js. Kept in its
// own file so later photo batches never collide with edits to the big map.
// christmasStaticPhotos() appends these after the event's existing photos (the
// existing cover stays first); an event with no existing photos takes this
// list as is, cover first. Same strip shape as CHRISTMAS_STATIC_GALLERY.
//
// batch 2026-11z: Boat Parades & Coastal Traditions shelf (Venice, Marco
// Island, Tampa Riverwalk, Madeira Beach, King Fisher canal cruise, Yacht
// StarShip). Every file is 1280x853 JPEG, checked by eye, no overlays.
//
// batch 2026-11z-b: Christmas cards that showed the drawn tile (Sanford
// parade, Celebration of Lights, Christmas Club at The Oasis, Ballet Pensacola
// Nutcracker, Space Coast Holiday Food Fest and more). Two listings that are
// the same event under two ids (Surfing Santas, Fort Myers Holiday House)
// carry the same photos under both ids.
//
// batch 2026-12a: Christmas cards that showed only a Google venue shot or had
// fewer than 7 photos, in shelf order (lights, towns and markets, theme parks,
// boat parades, shows and outings, seasonal food). Photos come from each
// organizer's own official website. Listings that are one event under two ids
// (Punta Gorda Light Up the Night, Stuart Christmas on Main) carry the same
// photos under both ids. Every file is 1280x853 JPEG, checked by eye, no
// overlays, logos or text.
//
// batch 2026-12b: Wikimedia Commons photos (CC licensed, credited) for
// Christmas cards that still showed only a Google venue shot or fewer than 7
// photos: Edison and Ford Holiday Nights, ZooTampa Christmas in the Wild, St.
// Johns Town Center Holiday Spectacular and the City of Orlando tree at Lake
// Eola. Edison and Ford keeps its current cover first (the same Commons photo,
// now hosted and credited).
//
// batch 2026-12c: Christmas cards that still showed the drawn tile, with
// photos from each organizer's own website, the city or chamber event page,
// or the official tourism board (Amelia Island CVB, Destination Panama City).
// Winter Garden photos are matched to the city page of the event they show.
// Listings that are one event under two ids (Christmas Reflections in DeFuniak
// Springs; the St. Lucie County boat parade, Marco Island street parade and
// Fernandina downtown lighting, which already carry a photo under their other
// id) share photos. Every file is 1280x853 JPEG, checked by eye, no overlays,
// logos or added text.
//
// batch 2026-12d: Christmas cards that still showed the drawn tile or fewer
// than 7 photos, with photos found through Openverse (Flickr, CC licensed and
// credited to each photographer): Holiday Lights in the Gardens and Holiday
// Lights in Largo Central Park, Candlelight Processional at EPCOT, Disney
// Springs, the Grand Floridian gingerbread displays, Universal Holidays and
// its holiday parade, Jacksonville ZooLights, Holidays at Bok Tower Gardens
// (Pinewood Estate) and St. Augustine Light Up Night. Every photo shows the
// event itself in season. Every file is 1280x853 JPEG, checked by eye, no
// overlays, logos or added text.
//
// batch 2026-12e: Wonderland Circus by Nik Wallenda (Mall at UTC, Sarasota)
// showed "Photo unavailable" because its only image was the venue photo route,
// which has no stored photo for the mall. Three photos from the show's own
// site (wonderlandcircus.com): the high wire act, the big top at UTC at night
// and the Wallenda troupe on the wire. Stock and AI images on that site were
// skipped. Every file is 1280x853 JPEG, checked by eye, no added text.
//
// batch 2026-11-16-nopic: Christmas cards that still showed the drawn tile or
// initials in the itinerary, led by the Misfit Bar Christmas pop up at Wink
// Wink in Sarasota (five photos from the bar's own Misfit page: the
// nutcracker cocktail spread, the cookie and train setup, the ornament wall,
// a holiday cocktail and the gift wrap wall). Also the Armature Works tree
// lighting, Coconut Point, Surfing Santas, the Vero Beach tree lighting, the
// Ritz Carlton Amelia Island gingerbread, Dorothy B. Oven Park lights, the
// Seaside parade and the Pensacola Saenger (organizer, venue or tourism board
// websites), plus Wikimedia Commons photos (CC licensed, credited) of the
// Dade City courthouse decorated for Christmas, the North Port Christmas
// parade, and the exact downtown or venue for Arcadia, Lake Wales, Captiva,
// the Sarasota bayfront at Marina Jack and the St. Petersburg Coliseum.
// Every file is 1280x853 JPEG, checked by eye, no overlays, logos or added
// text.

//
// batch 2026-11-16-nopic2: holiday cards with no photo at all (Stetson Mansion
// Christmas, Season of Glow, Lights in Bloom at Selby, Camellia Christmas at
// Maclay Gardens, Dickens on Centre, Light Up BSP, Lincoln Road and Boca Raton
// tree lightings and more). Wikimedia Commons photos (CC licensed or public
// domain, credited) of the exact venue or street each event uses; none claims
// to show the 2026 event. Flickr sourced Commons files were skipped. Every file
// is 1280x853 JPEG, checked by eye, no overlays, logos or added text.
//
// batch 2026-11-23-allcards: Christmas cards that still showed the drawn
// Christmas Event, Pop Up Bar, Parade or Boat parade tile (owner, 23 Nov 2026:
// every card gets a real photo). Ergle Christmas Tree Farm, the Miracle and
// Sippin' Santa pop ups (Strandhill Public, Forgotten Tonic, Sauvage, The
// Courtesy, Outriggers, The Daytrader), LEGOLAND Holidays, Regatta Grove and
// more. Photos are either freely licensed (Wikimedia Commons or Flickr, CC
// licensed, credited) or the venue's or organizer's own website photo,
// credited "Photo: <Venue>" under the owner's 23 Nov 2026 permission. Many
// reuse files already on main from earlier place batches. Every file is
// 1280x853 JPEG, checked by eye, no overlays, logos or added text.
// batch 2026-12-nyeguide: the Florida New Year's Eve guide event pages
// (/guides/florida-new-years-eve-2026) that showed no photo. Each page leads
// with the event itself where a real photo exists (the Key West Red Shoe Drop,
// the Brooksville Tangerine Drop, the Fernandina Shrimp Drop, NYE on the St.
// Pete Pier, the Fort Myers River District ball, the Jacksonville riverfront
// fireworks), then the exact venue. Organizer, city, tourism board and local
// press photos are credited "Photo: <Source>" under the owner's Dec 4 2026
// direction; Wikimedia Commons photos keep their CC licence and author.
// Pages already showing a photo on /new-years-in-florida reuse that same file.
// Every new file is a 1280x853 JPEG (or native size when the source is
// narrower), checked by eye, no overlays, logos or added text.
//
// batch christmas-2026-12-05-topics (part 1, Tampa Bay and Sarasota/Bradenton): Christmas
// topic and region page cards that had no photo. Organizer or venue website photos
// (owner directed Dec 4 2026) and Wikimedia Commons photos (CC licensed, credited).
// Venue shots are marked context venue. Every file checked by eye, no overlays.

export const CHRISTMAS_STATIC_GALLERY_ADDITIONS = Object.freeze({
  "venice-christmas-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-11z/venice-christmas-boat-parade-2026/ev_7424114f9426c886.jpg",
      "credit": "Venice Christmas Boat Parade official website",
      "href": "https://static.wixstatic.com/media/7cb9dc_d267f04d30a942d08e3906d0a4203d9a~mv2.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z/venice-christmas-boat-parade-2026/ev_270f4f623b2145a4.jpg",
      "credit": "Venice Christmas Boat Parade official website",
      "href": "https://static.wixstatic.com/media/ed9346_aab1cf83d21a4ff3b4e5ae5d8f29f3c2~mv2.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z/venice-christmas-boat-parade-2026/ev_81f4d93886400cad.jpg",
      "credit": "Venice Christmas Boat Parade official website",
      "href": "https://static.wixstatic.com/media/ed9346_983efd0085a945e3ac85a6a8adce0aadf000.jpg"
    }
  ],
  "marco-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-11z/marco-boat-parade-2026/ev_8ddca9fe0808fc03.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/wp-content/uploads/photo-gallery/Boatparade25/IMG_6077_easyHDR.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z/marco-boat-parade-2026/ev_daee7c18282c5105.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/wp-content/uploads/photo-gallery/Boatparade25/2025_C.I.S._Boat_Parade_41.jpg?bwg=1767020051"
    },
    {
      "src": "/place-photos/batch-2026-11z/marco-boat-parade-2026/ev_de3592dbd14a87cd.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/wp-content/uploads/photo-gallery/Boatparade25/IMG_6048_easyHDR-default.jpg?bwg=1767020052"
    },
    {
      "src": "/place-photos/batch-2026-11z/marco-boat-parade-2026/ev_ec6867e1177d45c3.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/wp-content/uploads/photo-gallery/Boatparade25/IMG_6062_easyHDR-default.jpg?bwg=1767020052"
    },
    {
      "src": "/place-photos/batch-2026-11z/marco-boat-parade-2026/ev_3b8d35216dab2b85.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/wp-content/uploads/photo-gallery/Boatparade25/IMG_6082_easyHDR.jpg?bwg=1767020052"
    },
    {
      "src": "/place-photos/batch-2026-11z/marco-boat-parade-2026/ev_3c47fe2e0825092e.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/wp-content/uploads/photo-gallery/Boatparade25/2025_C.I.S._Boat_Parade_30.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z/marco-boat-parade-2026/ev_5f04f1c061cac63d.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/wp-content/uploads/photo-gallery/Boatparade25/IMG_6065_easyHDR-default.jpg?bwg=1767020051"
    }
  ],
  "tampa-riverwalk-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-11z/tampa-riverwalk-boat-parade-2026/ev_a038008e2052ee25.jpg",
      "credit": "Tampa Riverwalk official website",
      "href": "https://cdn.firespring.com/images/2c628339-e5c2-4f86-b461-b34019ac82b6.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z/tampa-riverwalk-boat-parade-2026/ev_f4c0822f2af75eb4.jpg",
      "credit": "Tampa Riverwalk official website",
      "href": "https://cdn.firespring.com/images/b1c14908-7b31-407c-8921-4b80c43e6851.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z/tampa-riverwalk-boat-parade-2026/ev_192996d8183a7871.jpg",
      "credit": "Tampa Riverwalk official website",
      "href": "https://cdn.firespring.com/images/3407083f-fa7c-4224-a993-be3012368337.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z/tampa-riverwalk-boat-parade-2026/ev_fe3829d0e25bfff7.jpg",
      "credit": "Tampa Riverwalk official website",
      "href": "https://cdn.firespring.com/images/7403c3b9-2a72-48d7-bab8-121993b63679.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z/tampa-riverwalk-boat-parade-2026/ev_693a06a9e6294851.jpg",
      "credit": "Tampa Riverwalk official website",
      "href": "https://cdn.firespring.com/images/ad9020d2-2b7b-4ec4-9bb3-9bd6c376158d.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z/tampa-riverwalk-boat-parade-2026/ev_b9287689b1059f9d.jpg",
      "credit": "Tampa Riverwalk official website",
      "href": "https://cdn.firespring.com/images/4e804e6d-bc85-48b7-b0c8-cfe494a9e990.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z/tampa-riverwalk-boat-parade-2026/ev_c20ff0b2d4647a45.jpg",
      "credit": "Tampa Riverwalk official website",
      "href": "https://cdn.firespring.com/images/a169696c-4f7a-4775-87e0-10999db973b1.jpg"
    }
  ],
  "madeira-beach-festival-of-lights-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-11z/madeira-beach-festival-of-lights-boat-parade-2026/ev_3913cff5cfc10052.jpg",
      "credit": "Richard Mc Neil, CC BY 3.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Parade_d%27embarcations_illumin%C3%A9es_%C3%A0_Madeira_Beach,florida,_USA._Parade_of_lighted_boats_in_Madeira_Beach_-_panoramio.jpg"
    }
  ],
  "king-fisher-christmas-light-canal-cruise-2026": [
    {
      "src": "/place-photos/batch-2026-11z/king-fisher-christmas-light-canal-cruise-2026/ev_c3bcc49efc3d92cc.jpg",
      "credit": "King Fisher Fleet official website",
      "href": "https://kingfisherfleet.com/wp-content/uploads/sites/7547/2024/09/Sunset-Cruise-Christmas-Light-Canal-Cruise-Combo-Aboard-the-Miss-Elissa-image-5.jpg"
    }
  ],
  "yacht-starship-tampa-boat-parade-dinner-cruise-2026": [
    {
      "src": "/place-photos/batch-2026-11z/yacht-starship-tampa-boat-parade-dinner-cruise-2026/ev_8b703b2dabfe44f6.jpg",
      "credit": "Yacht StarShip official website",
      "href": "https://yachtstarship.com/wp-content/uploads/2025/06/Still-1-e1784138768128.jpg"
    }
  ],
  "sanford-holiday-parade-of-lights-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/sanford-holiday-parade-of-lights-2026/ev_d94953623abd37f3.jpg",
      "credit": "City of Sanford official website",
      "href": "https://sanfordfl.gov/wp-content/uploads/2025/10/IMG_4200-scaled.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/sanford-holiday-parade-of-lights-2026/ev_1c3ee84ccb454e4f.jpg",
      "credit": "City of Sanford official website",
      "href": "https://sanfordfl.gov/wp-content/uploads/2025/10/IMG_4146-scaled.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/sanford-holiday-parade-of-lights-2026/ev_85a96ff106834010.jpg",
      "credit": "City of Sanford official website",
      "href": "https://sanfordfl.gov/wp-content/uploads/2025/10/Photo-Dec-14-2024-7-20-40-AM.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/sanford-holiday-parade-of-lights-2026/ev_e1a8a1b14cac1af3.jpg",
      "credit": "City of Sanford official website",
      "href": "https://sanfordfl.gov/wp-content/uploads/2025/10/Photo-Dec-14-2024-6-40-06-AM.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/sanford-holiday-parade-of-lights-2026/ev_c778aa8094a146c0.jpg",
      "credit": "City of Sanford official website",
      "href": "https://sanfordfl.gov/wp-content/uploads/2025/10/IMG_4164-scaled.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/sanford-holiday-parade-of-lights-2026/ev_a87b2d2ae06a03a7.jpg",
      "credit": "City of Sanford official website",
      "href": "https://sanfordfl.gov/wp-content/uploads/2025/10/Photo-Dec-14-2024-6-51-54-AM.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/sanford-holiday-parade-of-lights-2026/ev_d1526d45eda4c884.jpg",
      "credit": "City of Sanford official website",
      "href": "https://sanfordfl.gov/wp-content/uploads/2025/10/IMG_4324-scaled.jpg"
    }
  ],
  "christmas-club-oasis-naples-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/christmas-club-oasis-naples-2026/ev_aaf620a398303794.jpg",
      "credit": "The Oasis Naples official website",
      "href": "https://theoasisnaples.com/wp-content/uploads/2023/11/IMG_4055-2048x1536.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/christmas-club-oasis-naples-2026/ev_7da58839485a8556.jpg",
      "credit": "The Oasis Naples official website",
      "href": "https://theoasisnaples.com/wp-content/uploads/2023/11/IMG_4012-2048x1251.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/christmas-club-oasis-naples-2026/ev_33b6658bdfee9406.jpg",
      "credit": "The Oasis Naples official website",
      "href": "https://theoasisnaples.com/wp-content/uploads/2023/11/IMG_4029-1600x1200.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/christmas-club-oasis-naples-2026/ev_4d5c48a78b2bce77.jpg",
      "credit": "The Oasis Naples official website",
      "href": "https://theoasisnaples.com/wp-content/uploads/2023/11/IMG_4019-1600x1200.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/christmas-club-oasis-naples-2026/ev_48fd86281562f80f.jpg",
      "credit": "The Oasis Naples official website",
      "href": "https://theoasisnaples.com/wp-content/uploads/2023/11/IMG_4060-2048x1536.jpg"
    }
  ],
  "ballet-pensacola-nutcracker-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/ballet-pensacola-nutcracker-2026/ev_bcfc778e89538e40.jpg",
      "credit": "Ballet Pensacola official website",
      "href": "https://images.squarespace-cdn.com/content/v1/688a53675cf40257b9a1b725/587768e7-deb6-418e-a02b-e29ba4aa5b56/EM1_4850.jpg?format=2500w"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/ballet-pensacola-nutcracker-2026/ev_3a923a0d1e193990.jpg",
      "credit": "Ballet Pensacola official website",
      "href": "https://images.squarespace-cdn.com/content/v1/688a53675cf40257b9a1b725/513b49b4-5bfc-436e-b5f6-ce85e6715a8b/EM2_6271.jpg?format=2500w"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/ballet-pensacola-nutcracker-2026/ev_4f7bc874fffd31e9.jpg",
      "credit": "Ballet Pensacola official website",
      "href": "https://images.squarespace-cdn.com/content/v1/688a53675cf40257b9a1b725/6b29bd28-205b-4686-aaee-2e62307cf0f5/EM2_6790.jpg?format=2500w"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/ballet-pensacola-nutcracker-2026/ev_bfc9c3c9c6c5eba5.jpg",
      "credit": "Ballet Pensacola official website",
      "href": "https://images.squarespace-cdn.com/content/v1/688a53675cf40257b9a1b725/8b9bb038-d353-4fe3-9ee9-8af170025ae3/Our+Calendar.jpeg?format=1000w"
    }
  ],
  "brooksville-christmas-on-main-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/brooksville-christmas-on-main-2026/ev_828b3a670c1afc16.jpg",
      "credit": "We Love BVL official website",
      "href": "https://images.squarespace-cdn.com/content/v1/609971c1784f7e5561cc49e0/f862d68f-9158-44e4-a068-e60ff95eaf57/2014-12-24+BvilleChrsEve+%2824%29.jpg?format=2500w"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/brooksville-christmas-on-main-2026/ev_adf1954a2c9a9adc.jpg",
      "credit": "We Love BVL official website",
      "href": "https://images.squarespace-cdn.com/content/v1/609971c1784f7e5561cc49e0/90641999-0a90-4494-a31f-42e9cc22f491/CW8F9643.jpg?format=1500w"
    }
  ],
  "christmas-island-style-street-parade-marco-island-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/christmas-island-style-street-parade-marco-island-2026/ev_aabdefd130322169.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/wp-content/uploads/2026/04/IMG_0168.jpeg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/christmas-island-style-street-parade-marco-island-2026/ev_daf9cef602e0e709.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/wp-content/uploads/2026/04/IMG_0169.jpeg"
    }
  ],
  "fort-myers-holiday-house-stroll-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/fort-myers-holiday-house-stroll-2026/ev_0cd4329403e5b39a.jpg",
      "credit": "Fort Myers Woman's Community Club official website",
      "href": "https://static.wixstatic.com/media/0b7e1b_7f19a75684ae45348097c37c5fd7b2f0~mv2.jpg"
    }
  ],
  "hidden-cypress-farm-christmas-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/hidden-cypress-farm-christmas-2026/ev_c33e613722fcffdc.jpg",
      "credit": "Hidden Cypress Farm official website",
      "href": "https://static.wixstatic.com/media/37f7d5_b2b1709212654f5d821fa25aae3ca248~mv2.png"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/hidden-cypress-farm-christmas-2026/ev_32ff4b179d9b401d.jpg",
      "credit": "Hidden Cypress Farm official website",
      "href": "https://static.wixstatic.com/media/37f7d5_23bb2c3095944379b807189a91f6b9a5f000.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/hidden-cypress-farm-christmas-2026/ev_3f622fcfc85583d8.jpg",
      "credit": "Hidden Cypress Farm official website",
      "href": "https://static.wixstatic.com/media/37f7d5_71a5bf6aa2dc4a379f48e321c50c640d~mv2.png"
    }
  ],
  "old-citrus-estate-whoville-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/old-citrus-estate-whoville-2026/ev_a13d13050780cbbd.jpg",
      "credit": "The Old Citrus Estate official website",
      "href": "https://static.wixstatic.com/media/3a2579_fc1949a0495648c8b0f86bb09280e2fc~mv2.png"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/old-citrus-estate-whoville-2026/ev_98cf10315025a61c.jpg",
      "credit": "The Old Citrus Estate official website",
      "href": "https://static.wixstatic.com/media/3a2579_9cae55575b3a4eaf82e5fc6b11754970~mv2.png"
    }
  ],
  "ritz-amelia-santa-gingerbread-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/ritz-amelia-santa-gingerbread-2026/ev_83c4efb2ca3ede4c.jpg",
      "credit": "The Ritz Carlton Amelia Island official website",
      "href": "https://cache.marriott.com/is/image/marriotts7prod/rz-jaxam-ritz-carlton-christmas-tr-16911:Wide-Hor?wid=992&fit=constrain"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/ritz-amelia-santa-gingerbread-2026/ev_ab3c907abcb7ff44.jpg",
      "credit": "The Ritz Carlton Amelia Island official website",
      "href": "https://cache.marriott.com/is/image/marriotts7prod/rz-jaxam-breakfast-with-santa-30656:Classic-Hor?wid=1200&fit=constrain"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/ritz-amelia-santa-gingerbread-2026/ev_aad3cb63b615bc60.jpg",
      "credit": "The Ritz Carlton Amelia Island official website",
      "href": "https://cache.marriott.com/is/image/marriotts7prod/rz-jaxam-santa-s-magical-dinner-33092:Classic-Hor?wid=1200&fit=constrain"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/ritz-amelia-santa-gingerbread-2026/ev_462d416a64a7787e.jpg",
      "credit": "The Ritz Carlton Amelia Island official website",
      "href": "https://cache.marriott.com/is/image/marriotts7prod/rz-jaxam-kid-decorates-gingerbread-10233:Classic-Hor?wid=1200&fit=constrain"
    }
  ],
  "seaside-photos-with-santa-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/seaside-photos-with-santa-2026/ev_ae07b610585fbeaa.jpg",
      "credit": "Seaside official website",
      "href": "https://cdn.seasidefl.com/wp-content/uploads/2025/04/20151810/537658412_1205184204969881_3467180840813954609_n.jpg"
    }
  ],
  "space-coast-holiday-food-fest-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/space-coast-holiday-food-fest-2026/ev_f788f391d4dcd5fc.jpg",
      "credit": "Space Coast Holiday Food Fest organizer on Eventbrite",
      "href": "https://www.eventbrite.com/_next/image?url=https%3A%2F%2Fimg.evbuc.com%2Fhttps%253A%252F%252Fcdn.evbuc.com%252Fimages%252F705715089%252F347053741771%252F1%252Foriginal.20240226-201929%3Fw%3D1880%26auto%3Dformat%252Ccompress%26q%3D75%26sharp%3D10%26s%3D69f3a75e2812a0cfd811bbc1eec90260&w=1880&q=75"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/space-coast-holiday-food-fest-2026/ev_082b7c24a788bf97.jpg",
      "credit": "Space Coast Holiday Food Fest organizer on Eventbrite",
      "href": "https://www.eventbrite.com/e/3rd-annual-space-coast-holiday-food-fest-craft-fair-2026-tickets-1992595270092"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/space-coast-holiday-food-fest-2026/ev_1260a63a09882b00.jpg",
      "credit": "Space Coast Holiday Food Fest organizer on Eventbrite",
      "href": "https://www.eventbrite.com/e/3rd-annual-space-coast-holiday-food-fest-craft-fair-2026-tickets-1992595270092"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/space-coast-holiday-food-fest-2026/ev_28afc5f105a632d6.jpg",
      "credit": "Space Coast Holiday Food Fest organizer on Eventbrite",
      "href": "https://www.eventbrite.com/e/3rd-annual-space-coast-holiday-food-fest-craft-fair-2026-tickets-1992595270092"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/space-coast-holiday-food-fest-2026/ev_96057e29178b8221.jpg",
      "credit": "Space Coast Holiday Food Fest organizer on Eventbrite",
      "href": "https://www.eventbrite.com/_next/image?url=https%3A%2F%2Fimg.evbuc.com%2Fhttps%253A%252F%252Fcdn.evbuc.com%252Fimages%252F1093192383%252F347053741771%252F1%252Foriginal.20250811-195757%3Fw%3D1880%26auto%3Dformat%252Ccompress%26q%3D75%26sharp%3D10%26s%3D591b23bc86ff76f21e80f795883607d8&w=1080&q=75"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/space-coast-holiday-food-fest-2026/ev_ed9c504801199b70.jpg",
      "credit": "Space Coast Holiday Food Fest organizer on Eventbrite",
      "href": "https://www.eventbrite.com/e/3rd-annual-space-coast-holiday-food-fest-craft-fair-2026-tickets-1992595270092"
    },
    {
      "src": "/place-photos/batch-2026-11z-b/space-coast-holiday-food-fest-2026/ev_d101749b64dc5757.jpg",
      "credit": "Space Coast Holiday Food Fest organizer on Eventbrite",
      "href": "https://www.eventbrite.com/e/3rd-annual-space-coast-holiday-food-fest-craft-fair-2026-tickets-1992595270092"
    }
  ],
  "tarpon-springs-sponge-docks-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/tarpon-springs-sponge-docks-tree-lighting-2026/ev_fde424cdb22f4954.jpg",
      "credit": "Explore Tarpon Springs official website",
      "href": "https://exploretarponsprings.com/wp-content/uploads/2023/02/5a26d260dfe7d.image_-1200x900.jpg"
    }
  ],
  "fernandina-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/fernandina-tree-lighting-2026/ev_4c9f2085a31de4e8.jpg",
      "credit": "Amelia Island Convention and Visitors Bureau official website",
      "href": "https://www.ameliaisland.com/wp-content/uploads/Amelia-Holidays-Downtown-Tree-Lighting.jpg"
    }
  ],
  "omni-amelia-holiday-lights-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/omni-amelia-holiday-lights-2026/ev_97659f2947bae90b.jpg",
      "credit": "Amelia Island Convention and Visitors Bureau official website",
      "href": "https://www.ameliaisland.com/wp-content/uploads/2024-Amelia-Omni-Tree-Lighting-Holiday-Lights-Celebration.jpg"
    }
  ],
  "holiday-house-and-stroll-fort-myers-2026": [
    {
      "src": "/place-photos/batch-2026-11z-b/fort-myers-holiday-house-stroll-2026/ev_0cd4329403e5b39a.jpg",
      "credit": "Fort Myers Woman's Community Club official website",
      "href": "https://static.wixstatic.com/media/0b7e1b_7f19a75684ae45348097c37c5fd7b2f0~mv2.jpg"
    }
  ],
  "utc-holidays-2026": [
    {
      "src": "/place-photos/batch-2026-12a/utc-holidays-2026/ev_e749cb881d1ade88.jpg",
      "credit": "UTC Sarasota official website",
      "href": "https://utc.imgix.net/uploads/family-friendly-5-1.jpg?auto=format&q=35&h=1&ar=680%3A436&fit=crop&w=884"
    }
  ],
  "naples-night-lights-2026": [
    {
      "src": "/place-photos/batch-2026-12a/naples-night-lights-2026/ev_ce45c258a21d9de7.jpg",
      "credit": "Naples Botanical Garden official website",
      "href": "https://www.naplesgarden.org/wp-content/uploads/2026/09/JNL-12_13_24_014-1024x673.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/naples-night-lights-2026/ev_2a580e9617a00c2b.jpg",
      "credit": "Naples Botanical Garden official website",
      "href": "https://www.naplesgarden.org/wp-content/uploads/2024/07/JNL_12_26_25_010-1-2048x1169.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/naples-night-lights-2026/ev_8eaa3e73344060c9.jpg",
      "credit": "Naples Botanical Garden official website",
      "href": "https://www.naplesgarden.org/wp-content/uploads/2026/09/JNL_12_26_25_013-scaled.jpg"
    }
  ],
  "dazzling-nights-leu-2026": [
    {
      "src": "/place-photos/batch-2026-12a/dazzling-nights-leu-2026/ev_a07a8f0e931d200b.jpg",
      "credit": "Dazzling Nights official website",
      "href": "https://images.squarespace-cdn.com/content/v1/5f4d37bcf6740c688b1ce110/95b31b19-2ffd-444c-aa24-b5132a65c9c7/DN26-web-poinsettia2.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/dazzling-nights-leu-2026/ev_fdfd43b19b172892.jpg",
      "credit": "Dazzling Nights official website",
      "href": "https://images.squarespace-cdn.com/content/v1/5f4d37bcf6740c688b1ce110/a027696e-9fde-4e3f-99f0-f2354739d6c7/under-the-mistletoe.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/dazzling-nights-leu-2026/ev_8e2c9530a66b20ee.jpg",
      "credit": "Dazzling Nights official website",
      "href": "https://images.squarespace-cdn.com/content/v1/5f4d37bcf6740c688b1ce110/3f4ec06f-2195-457f-be62-cc2987429ad0/DN26-web-polar.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/dazzling-nights-leu-2026/ev_4d183ff0b378d7ac.jpg",
      "credit": "Dazzling Nights official website",
      "href": "https://images.squarespace-cdn.com/content/v1/5f4d37bcf6740c688b1ce110/f6575311-a19f-4ccb-886a-513eb41c3e42/DN26-web-sparkling.jpg?format=1500w"
    },
    {
      "src": "/place-photos/batch-2026-12a/dazzling-nights-leu-2026/ev_84336547849b9840.jpg",
      "credit": "Dazzling Nights official website",
      "href": "https://images.squarespace-cdn.com/content/v1/5f4d37bcf6740c688b1ce110/7f1021e7-e3e8-447e-9308-944566f52c99/20241125-_DSC4500-Enhanced-NR.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/dazzling-nights-leu-2026/ev_994970a05fa5ac8d.jpg",
      "credit": "Dazzling Nights official website",
      "href": "https://images.squarespace-cdn.com/content/v1/5f4d37bcf6740c688b1ce110/f323315f-4581-4ccf-9b48-f0d5c2b0c692/twinkle-market.jpg?format=1500w"
    }
  ],
  "wec-winter-wonderland-2026": [
    {
      "src": "/place-photos/batch-2026-12a/wec-winter-wonderland-2026/ev_517c3dee3f0b11ef.jpg",
      "credit": "World Equestrian Center official website",
      "href": "https://worldequestriancenter.com/wp-content/uploads/2026/07/2025-Winter-Wonderland-19877-1-818x545.jpg"
    }
  ],
  "magic-of-lights-daytona-2026": [
    {
      "src": "/place-photos/batch-2026-12a/magic-of-lights-daytona-2026/ev_3350669f99b45621.jpg",
      "credit": "Magic of Lights official website",
      "href": "https://magicoflights.com/wp-content/uploads/2024/08/MOL10.webp"
    }
  ],
  "mckee-jungle-lights-2026": [
    {
      "src": "/place-photos/batch-2026-12a/mckee-jungle-lights-2026/ev_669a73df0e51c95b.jpg",
      "credit": "McKee Botanical Garden official website",
      "href": "https://mckeegarden.org/wp-content/uploads/2025/10/McKee-Jungle-Lights-3-1024x682.webp"
    }
  ],
  "lighthouse-illuminations-2026": [
    {
      "src": "/place-photos/batch-2026-12a/lighthouse-illuminations-2026/ev_10ae0ea648d4f12c.jpg",
      "credit": "Visit St. Augustine official website",
      "href": "https://www.visitstaugustine.com/sites/default/files/styles/hero_tablet/public/2025-11/lighthouse-keepers-house-holiday-25x15-WEB.jpg?itok=fgf9GpTW"
    }
  ],
  "nightgarden-fairchild-2026": [
    {
      "src": "/place-photos/batch-2026-12a/nightgarden-fairchild-2026/ev_e5c1b6293305b82f.jpg",
      "credit": "NightGarden official website",
      "href": "https://thenightgarden.co/assets/img/experience/experience-01-2026.e837c7c9.webp"
    },
    {
      "src": "/place-photos/batch-2026-12a/nightgarden-fairchild-2026/ev_ac7576c92dea33a6.jpg",
      "credit": "NightGarden official website",
      "href": "https://thenightgarden.co/assets/img/gallery/gallery-01.aff31a20.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/nightgarden-fairchild-2026/ev_16a723e1f03cfc29.jpg",
      "credit": "NightGarden official website",
      "href": "https://thenightgarden.co/assets/img/gallery/gallery-02.4a1b4343.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/nightgarden-fairchild-2026/ev_bf677a3d0f499c6f.jpg",
      "credit": "NightGarden official website",
      "href": "https://thenightgarden.co/assets/img/gallery/gallery-06.7136a01b.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/nightgarden-fairchild-2026/ev_ea579dbd9f3d737a.jpg",
      "credit": "NightGarden official website",
      "href": "https://thenightgarden.co/assets/img/experience/experience-03-2026.c4cc0b7c.webp"
    },
    {
      "src": "/place-photos/batch-2026-12a/nightgarden-fairchild-2026/ev_e841c8dc30b73e32.jpg",
      "credit": "NightGarden official website",
      "href": "https://thenightgarden.co/assets/img/gallery/gallery-03.daafa118.jpg"
    }
  ],
  "zoo-lights-miami-2026": [
    {
      "src": "/place-photos/batch-2026-12a/zoo-lights-miami-2026/ev_543eaad279f554a5.jpg",
      "credit": "Zoo Miami official website",
      "href": "https://www.zoomiami.org/assets/2891/img_9908.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/zoo-lights-miami-2026/ev_938248ddc4332124.jpg",
      "credit": "Zoo Miami official website",
      "href": "https://www.zoomiami.org/assets/2891/img_0115.jpg?w=1440"
    },
    {
      "src": "/place-photos/batch-2026-12a/zoo-lights-miami-2026/ev_44e02755036aa7bb.jpg",
      "credit": "Zoo Miami official website",
      "href": "https://www.zoomiami.org/assets/2891/img_0435.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/zoo-lights-miami-2026/ev_5caa9e9c28a0b251.jpg",
      "credit": "Zoo Miami official website",
      "href": "https://www.zoomiami.org/assets/2891/dsc_0880.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/zoo-lights-miami-2026/ev_f7f7979625fe6374.jpg",
      "credit": "Zoo Miami official website",
      "href": "https://www.zoomiami.org/assets/2891/dsc_0919.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/zoo-lights-miami-2026/ev_f2ff62a88f0fa503.jpg",
      "credit": "Zoo Miami official website",
      "href": "https://www.zoomiami.org/assets/2891/dsc_0798-2025121101400095.jpg"
    }
  ],
  "zoo-lights-at-palm-beach-zoo-2026": [
    {
      "src": "/place-photos/batch-2026-12a/zoo-lights-at-palm-beach-zoo-2026/ev_aab34e3759ae9ca8.jpg",
      "credit": "Palm Beach Zoo official website",
      "href": "https://www.palmbeachzoo.org/assets/2589/36ab37c2-a2cd-44f6-988c-98b5ef0ccf4a.webp"
    },
    {
      "src": "/place-photos/batch-2026-12a/zoo-lights-at-palm-beach-zoo-2026/ev_31538c95fa02a854.jpg",
      "credit": "Palm Beach Zoo official website",
      "href": "https://www.palmbeachzoo.org/assets/2589/6d7c828a-20eb-44e3-93f5-d3883ecd5364.webp"
    }
  ],
  "deck-the-chairs-2026": [
    {
      "src": "/place-photos/batch-2026-12a/deck-the-chairs-2026/ev_30115116a20f6769.jpg",
      "credit": "Deck the Chairs official website",
      "href": "https://static.wixstatic.com/media/f9b5cb_14b13bb685a04217a05dc747765e750a~mv2.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/deck-the-chairs-2026/ev_85830030699cd662.jpg",
      "credit": "Deck the Chairs official website",
      "href": "https://static.wixstatic.com/media/f9b5cb_fbf7c0066e834def9f18da508666cad2~mv2.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/deck-the-chairs-2026/ev_f936539efe1c6e0a.jpg",
      "credit": "Deck the Chairs official website",
      "href": "https://static.wixstatic.com/media/f9b5cb_4ae0084544ad49e7b18f4b1b5cc23a0df000.jpg"
    }
  ],
  "old-town-trolley-nol-2026": [
    {
      "src": "/place-photos/batch-2026-12a/old-town-trolley-nol-2026/ev_0e97c9b6246f9209.jpg",
      "credit": "Visit St. Augustine official website",
      "href": "https://www.visitstaugustine.com/sites/default/files/styles/meta_16x9/public/2025-10/OTT1_NOLApp%20copy%202-25x15-WEB.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/old-town-trolley-nol-2026/ev_5471965a2974dfb9.jpg",
      "credit": "Visit St. Augustine official website",
      "href": "https://www.visitstaugustine.com/sites/default/files/styles/xxl/public/ott-nol-flagler-college-hirdj-web.jpg?itok=XY-e8JS9"
    }
  ],
  "meadows-farmers-holiday-market-2026": [
    {
      "src": "/place-photos/batch-2026-12a/meadows-farmers-holiday-market-2026/ev_f91fdf41590c826f.jpg",
      "credit": "Holiday market organizer on Eventbrite",
      "href": "https://www.eventbrite.com/e/season-6-holiday-market-kick-off-with-santa-tickets-2002178125671"
    },
    {
      "src": "/place-photos/batch-2026-12a/meadows-farmers-holiday-market-2026/ev_b397612d7aa3a84f.jpg",
      "credit": "Holiday market organizer on Eventbrite",
      "href": "https://www.eventbrite.com/e/season-6-holiday-market-kick-off-with-santa-tickets-2002178125671"
    }
  ],
  "light-up-the-night-punta-gorda-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-12a/light-up-the-night-punta-gorda-tree-lighting-2026/ev_928026ab37e65664.jpg",
      "credit": "Light Up the Night Punta Gorda official website",
      "href": "https://irp.cdn-website.com/1ec4be51/dms3rep/multi/opt/656cd2f087b67.image-1920w.png"
    }
  ],
  "punta-gorda-light-up-the-night-2026": [
    {
      "src": "/place-photos/batch-2026-12a/punta-gorda-light-up-the-night-2026/ev_928026ab37e65664.jpg",
      "credit": "Light Up the Night Punta Gorda official website",
      "href": "https://irp.cdn-website.com/1ec4be51/dms3rep/multi/opt/656cd2f087b67.image-1920w.png"
    }
  ],
  "winter-village-tampa-2026": [
    {
      "src": "/place-photos/batch-2026-12a/winter-village-tampa-2026/ev_7648cfe1d25ab2d7.jpg",
      "credit": "Winter Village Tampa official website",
      "href": "https://wintervillagetampa.com/assets/images/container16.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/winter-village-tampa-2026/ev_5bddbf12adbadcd7.jpg",
      "credit": "Winter Village Tampa official website",
      "href": "https://wintervillagetampa.com/assets/images/image05.jpg?v=fd3df04f"
    }
  ],
  "city-of-orlando-tree-lighting-celebration-2026": [
    {
      "src": "/place-photos/batch-2026-12a/city-of-orlando-tree-lighting-celebration-2026/ev_1d5c6dd3f008e347.jpg",
      "credit": "City of Orlando official website",
      "href": "https://www.orlando.gov/files/sharedassets/public/v/2/event-images/christmas-tree.jpg?dimension=pageimagefullwidth&w=992"
    },
    {
      "src": "/place-photos/batch-2026-12b/city-of-orlando-tree-lighting-celebration-2026/ev_6bf4a04fd8b41c82.jpg",
      "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:Christmas_tree_in_Lake_Eola_park.jpg"
    }
  ],
  "winter-on-the-avenue-2026": [
    {
      "src": "/place-photos/batch-2026-12a/winter-on-the-avenue-2026/ev_1c6fc8bafc9af04c.jpg",
      "credit": "City of Winter Park official website",
      "href": "https://edge.growthzonecms.com/sites/574/2024/06/WOTA-tree.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/winter-on-the-avenue-2026/ev_8d96e98fcb0d1775.jpg",
      "credit": "City of Winter Park official website",
      "href": "https://edge.growthzonecms.com/sites/574/2024/06/WOTA-Bubble-Bus.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/winter-on-the-avenue-2026/ev_65f627271011f45c.jpg",
      "credit": "City of Winter Park official website",
      "href": "https://edge.growthzonecms.com/sites/574/2024/06/WOTA-Santa-kids-carolers-1024x683.jpg"
    }
  ],
  "palm-coast-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-12a/palm-coast-tree-lighting-2026/ev_5b29c1df88f84d19.jpg",
      "credit": "City of Palm Coast official website",
      "href": "https://copc-strapi-production.s3.amazonaws.com/DSC_0186_1299490f3f.JPG"
    },
    {
      "src": "/place-photos/batch-2026-12a/palm-coast-tree-lighting-2026/ev_4e5a332c285f4f3f.jpg",
      "credit": "City of Palm Coast official website",
      "href": "https://copc-strapi-production.s3.amazonaws.com/DSC_0130_b9a45ad735.JPG"
    },
    {
      "src": "/place-photos/batch-2026-12a/palm-coast-tree-lighting-2026/ev_8b0d84e5d44bcb25.jpg",
      "credit": "City of Palm Coast official website",
      "href": "https://copc-strapi-production.s3.amazonaws.com/DSC_0175_aa09ef1566.JPG"
    }
  ],
  "christmas-on-las-olas-2026": [
    {
      "src": "/place-photos/batch-2026-12a/christmas-on-las-olas-2026/ev_a1ff022b93cec516.jpg",
      "credit": "Las Olas Boulevard official website",
      "href": "https://static.wixstatic.com/media/7b78b3_6a41b40a9cbf49c18413816e7e5fe97f~mv2.png"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-on-las-olas-2026/ev_d07a99176be72f0d.jpg",
      "credit": "Las Olas Boulevard official website",
      "href": "https://static.wixstatic.com/media/7b78b3_bdb14d9226af4b09b7555b604cacc725~mv2.jpg"
    }
  ],
  "stuart-christmas-on-main-2026": [
    {
      "src": "/place-photos/batch-2026-12a/stuart-christmas-on-main-2026/ev_817323c41e85844e.jpg",
      "credit": "Stuart Main Street official website",
      "href": "https://stuartmainstreet.org/wp-content/uploads/2024/10/mainstreet-59-1-1500x1000.jpg"
    }
  ],
  "colonial-quarter-christmas-market-2026": [
    {
      "src": "/place-photos/batch-2026-12a/colonial-quarter-christmas-market-2026/ev_ad19bac0d3269004.jpg",
      "credit": "Visit St. Augustine official website",
      "href": "https://www.visitstaugustine.com/sites/default/files/styles/hero_desktop/public/2024-11/colonial-quarter-holiday-market-open-area-25x15-WEB.jpg?itok=2B3IoKdf"
    },
    {
      "src": "/place-photos/batch-2026-12a/colonial-quarter-christmas-market-2026/ev_b676509dcfe1f825.jpg",
      "credit": "Visit St. Augustine official website",
      "href": "https://www.visitstaugustine.com/sites/default/files/styles/xxl/public/2024-12/colonial-night-market-m-marcarelli-path2-25x15-WEB.jpg?itok=h3KfaKMg"
    }
  ],
  "merry-main-street-defuniak-2026": [
    {
      "src": "/place-photos/batch-2026-12a/merry-main-street-defuniak-2026/ev_3dfb5e476cfa268c.jpg",
      "credit": "Main Street DeFuniak Springs official website",
      "href": "https://mainstreetdfs.org/wp-content/uploads/2021/10/879A9980-1024x723.jpg"
    }
  ],
  "christmas-town-2026": [
    {
      "src": "/place-photos/batch-2026-12a/christmas-town-2026/ev_1ccd2c08fbd0436f.jpg",
      "credit": "Busch Gardens Tampa Bay official website",
      "href": "https://buschgardens.com/tampa/-/media/commercial/busch-gardens-tampa-bay/images/events/core-events/christmas-town/2024/media-module/750x422_bgt_event_ct_meet_santa.jpg?h=844&w=1500&la=en&hash=87F20D071D6754F3F5418AC690CEB7F2"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-town-2026/ev_5205576d901675ff.jpg",
      "credit": "Busch Gardens Tampa Bay official website",
      "href": "https://buschgardens.com/tampa/-/media/commercial/busch-gardens-tampa-bay/images/events/core-events/christmas-town/2024/media-module/750x422_bgt_event_ct_train_04.jpg?h=844&w=1500&la=en&hash=76849F16DBF55A5AE90C5C7CEF90D4ED"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-town-2026/ev_455c72265ffb20da.jpg",
      "credit": "Busch Gardens Tampa Bay official website",
      "href": "https://buschgardens.com/tampa/-/media/commercial/busch-gardens-tampa-bay/images/events/core-events/christmas-town/2024/s-curve/714x458_bgt_event_ct_holly_jolly_express.jpg?h=916&w=1428&la=en&hash=3BEF4595C74959922E0C90D495926798"
    }
  ],
  "epcot-festival-holidays-2026": [
    {
      "src": "/place-photos/batch-2026-12a/epcot-festival-holidays-2026/ev_bd3d40f625629ac6.jpg",
      "credit": "Walt Disney World official website",
      "href": "https://cdn1.parksmedia.wdprapps.disney.com/resize/mwImage/1/1349/464/75/vision-dam/digital/parks-platform/parks-global-assets/disney-world/events/festival-of-the-holidays/experience/1212ZN_3324AFN_JB_R2-16x9.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/epcot-festival-holidays-2026/ev_2e32b0eaa3cf6662.jpg",
      "credit": "Walt Disney World official website",
      "href": "https://cdn1.parksmedia.wdprapps.disney.com/resize/mwImage/1/1300/544/75/vision-dam/digital/parks-platform/parks-global-assets/disney-world/events/festival-of-the-holidays/cookie-stroll/1215ZP_4639MS_JRoh_R2-1-16x9.jpg?2025-08-29T18:48:54+00:00"
    },
    {
      "src": "/place-photos/batch-2026-12a/epcot-festival-holidays-2026/ev_9c00fb91c66f7c55.jpg",
      "credit": "Walt Disney World official website",
      "href": "https://cdn1.parksmedia.wdprapps.disney.com/resize/mwImage/1/1349/464/75/vision-dam/digital/parks-platform/parks-global-assets/disney-world/events/festival-of-the-holidays/shopping/1215ZP_4837MS_JRoh-16x9.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/epcot-festival-holidays-2026/ev_5afb946fd5ad582e.jpg",
      "credit": "Walt Disney World official website",
      "href": "https://cdn1.parksmedia.wdprapps.disney.com/resize/mwImage/1/1349/464/75/vision-dam/digital/parks-platform/parks-global-assets/disney-world/events/festival-of-the-holidays/entertainment/Joyful-v2-16x9.jpg"
    }
  ],
  "seaworld-orlando-christmas-2026": [
    {
      "src": "/place-photos/batch-2026-12a/seaworld-orlando-christmas-2026/ev_ef34fc1f0a83a879.jpg",
      "credit": "SeaWorld Orlando official website",
      "href": "https://seaworld.com/orlando/-/media/migrated-media/seaworld-orlando/images/events/christmas-celebration/2023/1800x900-swo-events-2023-christmas-sot.jpg?h=900&w=1800&la=en&hash=7080D18ABD07DD8E4ECAE92C88594076"
    },
    {
      "src": "/place-photos/batch-2026-12a/seaworld-orlando-christmas-2026/ev_124e34b90b2d13fd.jpg",
      "credit": "SeaWorld Orlando official website",
      "href": "https://seaworld.com/orlando/-/media/migrated-media/seaworld-orlando/images/events/christmas-celebration/380x237/380x237fireworks.jpg?h=1152&w=2048&la=en&hash=73E72C161ACA1A80E0D9C9FA9B05BC61"
    }
  ],
  "ripleys-christmas-park-hialeah-2026": [
    {
      "src": "/place-photos/batch-2026-12a/ripleys-christmas-park-hialeah-2026/ev_7933b8c8ef0eed2e.jpg",
      "credit": "Ripley's Christmas Park official website",
      "href": "https://ripleyschristmaspark.com/images/site/template/slider/tree.jpg"
    }
  ],
  "christmas-wonderland-at-tropical-park-2026": [
    {
      "src": "/place-photos/batch-2026-12a/christmas-wonderland-at-tropical-park-2026/ev_3a22659e449063bc.jpg",
      "credit": "Christmas Wonderland Miami official website",
      "href": "https://miamiwonderland.com/wp-content/uploads/2026/11/hhM.jpeg"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-wonderland-at-tropical-park-2026/ev_37f5ee80bca86f89.jpg",
      "credit": "Christmas Wonderland Miami official website",
      "href": "https://miamiwonderland.com/wp-content/uploads/2026/10/Twilight-Wheel-1.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-wonderland-at-tropical-park-2026/ev_4fa70e91b5a7e680.jpg",
      "credit": "Christmas Wonderland Miami official website",
      "href": "https://miamiwonderland.com/wp-content/uploads/2026/10/Bavarian-Marketplace-1024x684.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-wonderland-at-tropical-park-2026/ev_b0397a2ede58e841.jpg",
      "credit": "Christmas Wonderland Miami official website",
      "href": "https://miamiwonderland.com/wp-content/uploads/2026/10/DSC01929-Enhanced-NR-scaled-1-2048x1368.webp"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-wonderland-at-tropical-park-2026/ev_1f72540d8b69a0c5.jpg",
      "credit": "Christmas Wonderland Miami official website",
      "href": "https://miamiwonderland.com/wp-content/uploads/2025/11/midway-header-1536x1024.jpg"
    }
  ],
  "wdw-holiday-season-2026": [
    {
      "src": "/place-photos/batch-2026-12a/wdw-holiday-season-2026/ev_e291e41d21380354.jpg",
      "credit": "Disney Parks Blog",
      "href": "https://disneyparksblog.com/app/uploads/2025/07/Mickey-and-Minnie-at-the-MVMCP-Parade-1024x683.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/wdw-holiday-season-2026/ev_8c3d7053a32fa9fa.jpg",
      "credit": "Disney Parks Blog",
      "href": "https://disneyparksblog.com/app/uploads/2025/07/2025-Walt-Disney-World-Holidays-EPCOT-1620x1080.png"
    },
    {
      "src": "/place-photos/batch-2026-12a/wdw-holiday-season-2026/ev_45adc28a97f70b47.jpg",
      "credit": "Disney Parks Blog",
      "href": "https://disneyparksblog.com/app/uploads/2025/07/2025-Walt-Disney-World-Holidays-Magic-Kingdom-2.png"
    },
    {
      "src": "/place-photos/batch-2026-12a/wdw-holiday-season-2026/ev_0c61a30f5f361298.jpg",
      "credit": "Disney Parks Blog",
      "href": "https://disneyparksblog.com/app/uploads/2025/07/2025-Walt-Disney-World-Holidays-Disneys-Hollywood-Studios-1024x683.png"
    },
    {
      "src": "/place-photos/batch-2026-12a/wdw-holiday-season-2026/ev_4b22403b45a5320d.jpg",
      "credit": "Disney Parks Blog",
      "href": "https://disneyparksblog.com/app/uploads/2026/06/Disney-World-2026-Holidays.png"
    },
    {
      "src": "/place-photos/batch-2026-12a/wdw-holiday-season-2026/ev_62e886a5070d0867.jpg",
      "credit": "Disney Parks Blog",
      "href": "https://disneyparksblog.com/app/uploads/2025/07/2025-Walt-Disney-World-Holidays-Santa-Claus-1620x1080.png"
    }
  ],
  "palm-beach-holiday-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12a/palm-beach-holiday-boat-parade-2026/ev_605f05bf468fbeba.jpg",
      "credit": "Marine Industries Association of Palm Beach County official website",
      "href": "https://www.marinepbc.org/wp-content/uploads/sites/1055/2025/12/11-1024x822.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/palm-beach-holiday-boat-parade-2026/ev_a074aa866799ce44.jpg",
      "credit": "Marine Industries Association of Palm Beach County official website",
      "href": "https://www.marinepbc.org/wp-content/uploads/sites/1055/2023/02/2022-Boats-2-1536x1229.jpg"
    }
  ],
  "pensacola-beach-fireworks-cruise-2026": [
    {
      "src": "/place-photos/batch-2026-12a/pensacola-beach-fireworks-cruise-2026/ev_f47b127b5912c7fb.jpg",
      "credit": "Visit Pensacola official website",
      "href": "https://www.visitpensacola.com/imager/assets_simpleviewinc_com/simpleview/image/upload/w_1024,h_1024,c_limit/crm/pensacola/IMG_8011_5D75293C-3F34-412E-89A296354E593B09_a6f04377-53e8-44bd-aceccc4bcf6dc4ec_e45adf5f6bc0c5c2a30a39868f44eab6.jpg"
    }
  ],
  "frrm-north-pole-express-2026": [
    {
      "src": "/place-photos/batch-2026-12a/frrm-north-pole-express-2026/ev_7160ae2a6709e1a6.jpg",
      "credit": "Florida Railroad Museum official website",
      "href": "https://www.frrm.org/wp-content/uploads/sites/4793/2021/07/XPRO4689.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/frrm-north-pole-express-2026/ev_f479e6f2ce67723d.jpg",
      "credit": "Florida Railroad Museum official website",
      "href": "https://www.frrm.org/wp-content/uploads/sites/4793/2021/07/NPE-Conductor.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/frrm-north-pole-express-2026/ev_ac82d164b21f6210.jpg",
      "credit": "Florida Railroad Museum official website",
      "href": "https://www.frrm.org/wp-content/uploads/sites/4793/2021/07/EXT59348_49_50_51_52_53-photomatix.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/frrm-north-pole-express-2026/ev_8bb48c724b1e1099.jpg",
      "credit": "Florida Railroad Museum official website",
      "href": "https://www.frrm.org/wp-content/uploads/sites/4793/2021/07/138-RR-museum-on-Willow-RD-11-15-2022.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/frrm-north-pole-express-2026/ev_16f10bbf23aa2f7e.jpg",
      "credit": "Florida Railroad Museum official website",
      "href": "https://www.frrm.org/wp-content/uploads/sites/4793/2021/07/89-RR-museum-on-Willow-RD-11-15-2022.jpg"
    }
  ],
  "utc-rink-2026": [
    {
      "src": "/place-photos/batch-2026-12a/utc-rink-2026/ev_85027cc37ad4496e.jpg",
      "credit": "UTC Sarasota official website",
      "href": "https://utc.imgix.net/uploads/40-web-or-mls-UTC-2024-110.jpg?auto=format&q=35&h=1&ar=680%3A436&fit=crop&w=1188"
    }
  ],
  "naplescommunity-holidaypops-2026": [
    {
      "src": "/place-photos/batch-2026-12a/naplescommunity-holidaypops-2026/ev_7cf604c05d5dfb70.jpg",
      "credit": "Naples Community Orchestra official website",
      "href": "https://static.wixstatic.com/media/836c2a_e5f77d34bc0c41c5872d3a008fe668e5f003.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/naplescommunity-holidaypops-2026/ev_945918ab500d1c05.jpg",
      "credit": "Naples Community Orchestra official website",
      "href": "https://static.wixstatic.com/media/836c2a_a57f0014dd144ece86c3fbe5428802b3~mv2.jpeg"
    },
    {
      "src": "/place-photos/batch-2026-12a/naplescommunity-holidaypops-2026/ev_e520fc147b084196.jpg",
      "credit": "Naples Community Orchestra official website",
      "href": "https://static.wixstatic.com/media/836c2a_bda8c18bb97d40f99707cf647fb92ad4~mv2.jpeg"
    }
  ],
  "christmas-at-gaylord-palms-2026": [
    {
      "src": "/place-photos/batch-2026-12a/christmas-at-gaylord-palms-2026/ev_a26f024922964a1d.jpg",
      "credit": "Christmas at Gaylord Palms official website",
      "href": "https://www.christmasatgaylordpalms.com/resourcefiles/home-hero-slider/polar-express.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-at-gaylord-palms-2026/ev_da1aaac089552435.jpg",
      "credit": "Christmas at Gaylord Palms official website",
      "href": "https://www.christmasatgaylordpalms.com/resourcefiles/gallery-page/cookies-with-mrs-claus.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-at-gaylord-palms-2026/ev_c4a9135d952a50f2.jpg",
      "credit": "Christmas at Gaylord Palms official website",
      "href": "https://www.christmasatgaylordpalms.com/resourcefiles/gallery-page/ge-mcogp-snowball-build-and-blas-gaylord-palms.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-at-gaylord-palms-2026/ev_4e5e03a19222f9a7.jpg",
      "credit": "Christmas at Gaylord Palms official website",
      "href": "https://www.christmasatgaylordpalms.com/resourcefiles/gallery-page/christmas-lights-1.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-at-gaylord-palms-2026/ev_0d5ebfc2e7ba6e2a.jpg",
      "credit": "Christmas at Gaylord Palms official website",
      "href": "https://www.christmasatgaylordpalms.com/resourcefiles/gallery-page/scaletta-ice-at-gaylord-palms.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/christmas-at-gaylord-palms-2026/ev_73e8cdd2be27d77d.jpg",
      "credit": "Christmas at Gaylord Palms official website",
      "href": "https://www.christmasatgaylordpalms.com/resourcefiles/gallery-page/kid-enjoying-ice-slide-at-gaylord-palms.jpg"
    }
  ],
  "deering-estate-historic-holiday-decor-2026": [
    {
      "src": "/place-photos/batch-2026-12a/deering-estate-historic-holiday-decor-2026/ev_565c1b15e7c4f8f3.jpg",
      "credit": "Deering Estate official website",
      "href": "https://deeringestate.org/wp-content/uploads/2023/10/Holiday-Decor-Tides-Tidings.jpg"
    }
  ],
  "bonnet-house-holiday-magic-2026": [
    {
      "src": "/place-photos/batch-2026-12a/bonnet-house-holiday-magic-2026/ev_d8eb3dde9bc3e277.jpg",
      "credit": "Bonnet House official website",
      "href": "https://www.bonnethouse.org/wp-content/uploads/2023/07/CWP2019_santabonnet-52-scaled-1.jpg"
    }
  ],
  "vizcaya-late-holiday-evening-2026": [
    {
      "src": "/place-photos/batch-2026-12a/vizcaya-late-holiday-evening-2026/ev_7c18207cac7b4a39.jpg",
      "credit": "Greater Miami Convention and Visitors Bureau official website",
      "href": "https://assets.simpleviewinc.com/simpleview/image/upload/c_limit,w_1000/f_auto/crm/miamifl/Vizcaya-Holiday-Evening-2-_0D916A89-C63A-4BD9-B06965193F214315_d5420c2d-c596-4309-9dd112a3e1751caa.png"
    },
    {
      "src": "/place-photos/batch-2026-12a/vizcaya-late-holiday-evening-2026/ev_1aae7a66eb5e3df9.jpg",
      "credit": "Greater Miami Convention and Visitors Bureau official website",
      "href": "https://assets.simpleviewinc.com/simpleview/image/upload/c_limit,w_1000/f_auto/crm/miamifl/Vizcaya-Hokiday-Evening---gardens_EF6ABFAC-F740-43C8-BD400D2DD8D4F1C2_33a4e141-2f5c-4aff-8471ec66245759e4.png"
    },
    {
      "src": "/place-photos/batch-2026-12a/vizcaya-late-holiday-evening-2026/ev_561194b6e7218e11.jpg",
      "credit": "Greater Miami Convention and Visitors Bureau official website",
      "href": "https://assets.simpleviewinc.com/simpleview/image/upload/crm/miamifl/Vizcaya-Holiday-Evening_8C54A0B1-79C5-4922-B0ADE73606B1ECD6_23963b9a-6479-4d68-9d252986f36df60c.png"
    }
  ],
  "flagler-museum-holidays-2026": [
    {
      "src": "/place-photos/batch-2026-12a/flagler-museum-holidays-2026/ev_2189749b81f29104.jpg",
      "credit": "Flagler Museum official website",
      "href": "https://www.flaglermuseum.org/images/general/Holiday-Evening-Tours.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/flagler-museum-holidays-2026/ev_87d112d51fdab5c4.jpg",
      "credit": "Flagler Museum official website",
      "href": "https://www.flaglermuseum.org/images/general/Christmas-Tree-Lightning-Festivities.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/flagler-museum-holidays-2026/ev_0d9e2fa975cab568.jpg",
      "credit": "Flagler Museum official website",
      "href": "https://www.flaglermuseum.org/images/general/Fleurs-de-Villes-Exhibition.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/flagler-museum-holidays-2026/ev_9a658b21512a12cd.jpg",
      "credit": "Flagler Museum official website",
      "href": "https://www.flaglermuseum.org/images/general/Holiday-Festivities-Header.jpg"
    }
  ],
  "deering-mistletoe-martinis-2026": [
    {
      "src": "/place-photos/batch-2026-12a/deering-mistletoe-martinis-2026/ev_aabf92943455f15a.jpg",
      "credit": "Deering Estate official website",
      "href": "https://deeringestate.org/wp-content/uploads/2023/11/Santa-2023-resize.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12a/deering-mistletoe-martinis-2026/ev_01a5c0ddda807f0c.jpg",
      "credit": "Deering Estate official website",
      "href": "https://deeringestate.org/wp-content/uploads/2025/10/097-RH1_8032-scaled.jpg"
    }
  ],
  "edison-and-ford-holiday-nights-2026": [
    {
      "src": "/place-photos/batch-2026-12b/edison-and-ford-holiday-nights-2026/ev_dfb5e3c065f55045.jpg",
      "credit": "Russ via Wikimedia Commons, CC BY 2.0",
      "href": "https://commons.wikimedia.org/wiki/File:Christmas_palms_edison_and_ford_estates_(16128689981).jpg"
    },
    {
      "src": "/place-photos/batch-2026-12b/edison-and-ford-holiday-nights-2026/ev_1d43a86391b06bcd.jpg",
      "credit": "Russ via Wikimedia Commons, CC BY 2.0",
      "href": "https://commons.wikimedia.org/wiki/File:Live_oak_christmas_ford_estate_ft_myers_(16104802146).jpg"
    }
  ],
  "zootampa-christmas-wild-2026": [
    {
      "src": "/place-photos/batch-2026-12b/zootampa-christmas-wild-2026/ev_c4a002f131247ab8.jpg",
      "credit": "Ssriram mt via Wikimedia Commons, CC BY SA 3.0",
      "href": "https://commons.wikimedia.org/wiki/File:Christmas_Lighting_-_Lowry_Park_Zoo3.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12b/zootampa-christmas-wild-2026/ev_75aa6a2af8faea98.jpg",
      "credit": "Ssriram mt via Wikimedia Commons, CC BY SA 3.0",
      "href": "https://commons.wikimedia.org/wiki/File:Christmas_Lighting_-_Lowry_Park_Zoo5.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12b/zootampa-christmas-wild-2026/ev_5f10c66d925babb4.jpg",
      "credit": "Ssriram mt via Wikimedia Commons, CC BY SA 3.0",
      "href": "https://commons.wikimedia.org/wiki/File:Christmas_Lighting_-_Lowry_Park_Zoo4.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12b/zootampa-christmas-wild-2026/ev_914fa08a4f67a36d.jpg",
      "credit": "Ssriram mt via Wikimedia Commons, CC BY SA 3.0",
      "href": "https://commons.wikimedia.org/wiki/File:Christmas_Lighting_-_Lowry_Park_Zoo2.jpg"
    }
  ],
  "st-johns-town-center-holiday-spectacular-2026": [
    {
      "src": "/place-photos/batch-2026-12b/st-johns-town-center-holiday-spectacular-2026/ev_cd37cd52c7f44735.jpg",
      "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:2017_Christmas_tree,_St._Johns_Town_Center.jpg"
    },
    {
      "src": "/place-photos/batch-2026-12b/st-johns-town-center-holiday-spectacular-2026/ev_bd712dd86cfd9ff9.jpg",
      "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:Giant_Christmas_Ornament,_St._Johns_Town_Center.jpg"
    }
  ],
  "a-merry-winter-garden-light-show-2026": [
    {
      "src": "/place-photos/batch-2026-12c/a-merry-winter-garden-light-show-2026/ev_4f937e6ce2572428.jpg",
      "credit": "City of Winter Garden official website",
      "href": "https://www.wgpd.com/915/A-Merry-Winter-Garden-Light-Show-2026"
    }
  ],
  "winter-garden-golf-cart-parade-night-market-2026": [
    {
      "src": "/place-photos/batch-2026-12c/winter-garden-golf-cart-parade-night-market-2026/ev_aa3696b08b78dc18.jpg",
      "credit": "City of Winter Garden official website",
      "href": "https://www.wgpd.com/913/Winter-Garden-Christmas-Golf-Cart-Parade"
    },
    {
      "src": "/place-photos/batch-2026-12c/winter-garden-golf-cart-parade-night-market-2026/ev_00ab0f283703ceed.jpg",
      "credit": "City of Winter Garden official website",
      "href": "https://www.wgpd.com/923/Holiday-Night-Market-2026---December-5"
    },
    {
      "src": "/place-photos/batch-2026-12c/winter-garden-golf-cart-parade-night-market-2026/ev_0348e73ea09d7850.jpg",
      "credit": "City of Winter Garden official website",
      "href": "https://www.wgpd.com/923/Holiday-Night-Market-2026---December-5"
    },
    {
      "src": "/place-photos/batch-2026-12c/winter-garden-golf-cart-parade-night-market-2026/ev_035e413963b2d48a.jpg",
      "credit": "City of Winter Garden official website",
      "href": "https://www.wgpd.com/923/Holiday-Night-Market-2026---December-5"
    },
    {
      "src": "/place-photos/batch-2026-12c/winter-garden-golf-cart-parade-night-market-2026/ev_d8cb241e6c968e08.jpg",
      "credit": "City of Winter Garden official website",
      "href": "https://www.wgpd.com/923/Holiday-Night-Market-2026---December-5"
    },
    {
      "src": "/place-photos/batch-2026-12c/winter-garden-golf-cart-parade-night-market-2026/ev_4d3ece7f7358bac6.jpg",
      "credit": "City of Winter Garden official website",
      "href": "https://www.wgpd.com/923/Holiday-Night-Market-2026---December-5"
    }
  ],
  "light-up-winter-garden-2026": [
    {
      "src": "/place-photos/batch-2026-12c/light-up-winter-garden-2026/ev_802232b34538f5dc.jpg",
      "credit": "City of Winter Garden official website",
      "href": "https://www.cwgdn.com/925/Tis-the-Season-2026-Event-Schedule"
    },
    {
      "src": "/place-photos/batch-2026-12c/light-up-winter-garden-2026/ev_805ef9a155c5b5d0.jpg",
      "credit": "City of Winter Garden official website",
      "href": "https://www.cwgdn.com/925/Tis-the-Season-2026-Event-Schedule"
    },
    {
      "src": "/place-photos/batch-2026-12c/light-up-winter-garden-2026/ev_9ab3bfc4caeb09a7.jpg",
      "credit": "City of Winter Garden official website",
      "href": "https://www.cwgdn.com/925/Tis-the-Season-2026-Event-Schedule"
    }
  ],
  "bradenton-winter-wonderland-2026": [
    {
      "src": "/place-photos/batch-2026-12c/bradenton-winter-wonderland-2026/ev_cd144322d3ccac48.jpg",
      "credit": "Realize Bradenton official website",
      "href": "https://www.realizebradenton.com/"
    }
  ],
  "lakeland-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12c/lakeland-christmas-parade-2026/ev_1e93f93ed93c5ce2.jpg",
      "credit": "Junior League of Greater Lakeland official website",
      "href": "https://www.jlgl.org/"
    }
  ],
  "debary-winter-walk-of-lights-2026": [
    {
      "src": "/place-photos/batch-2026-12c/debary-winter-walk-of-lights-2026/ev_4151757ac576a5fc.jpg",
      "credit": "City of DeBary official website",
      "href": "https://www.debary.org/334/Winter-Walk-of-Lights"
    }
  ],
  "st-lucie-county-christmas-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12c/st-lucie-county-christmas-boat-parade-2026/ev_54c12b94474759b6.jpg",
      "credit": "Fort Pierce Yacht Club official website",
      "href": "https://www.fortpierceyachtclub.com/SLC-Christmas-Boat-Parade/"
    }
  ],
  "deerfield-ocean-way-holiday-2026": [
    {
      "src": "/place-photos/batch-2026-12c/deerfield-ocean-way-holiday-2026/ev_7a73735397b5e5eb.jpg",
      "credit": "City of Deerfield Beach official website",
      "href": "https://www.deerfield-beach.com/1298/Ocean-Way-Holiday"
    },
    {
      "src": "/place-photos/batch-2026-12c/deerfield-ocean-way-holiday-2026/ev_ccb16836fd44b8ef.jpg",
      "credit": "City of Deerfield Beach official website",
      "href": "https://www.deerfield-beach.com/1298/Ocean-Way-Holiday"
    },
    {
      "src": "/place-photos/batch-2026-12c/deerfield-ocean-way-holiday-2026/ev_67563b3b9f8ca686.jpg",
      "credit": "City of Deerfield Beach official website",
      "href": "https://www.deerfield-beach.com/1298/Ocean-Way-Holiday"
    },
    {
      "src": "/place-photos/batch-2026-12c/deerfield-ocean-way-holiday-2026/ev_bdad0964574949d5.jpg",
      "credit": "City of Deerfield Beach official website",
      "href": "https://www.deerfield-beach.com/1298/Ocean-Way-Holiday"
    }
  ],
  "boynton-beach-holiday-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-12c/boynton-beach-holiday-tree-lighting-2026/ev_ab5b2232eadc9a5b.jpg",
      "credit": "City of Boynton Beach official website",
      "href": "https://www.boynton-beach.org/660/Holidays-in-Boynton-Beach"
    }
  ],
  "marco-tree-lighting-christmas-island-style-2026": [
    {
      "src": "/place-photos/batch-2026-12c/marco-tree-lighting-christmas-island-style-2026/ev_961513991e3c2b29.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/"
    },
    {
      "src": "/place-photos/batch-2026-12c/marco-tree-lighting-christmas-island-style-2026/ev_74bb6b1c096cdd89.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/"
    }
  ],
  "marco-street-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12c/marco-street-parade-2026/ev_7af57053cd23a93e.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/"
    },
    {
      "src": "/place-photos/batch-2026-12c/marco-street-parade-2026/ev_c47c6e475a9afe9b.jpg",
      "credit": "Christmas Island Style official website",
      "href": "https://christmasislandstyle.com/"
    }
  ],
  "gardens-mall-santa-2026": [
    {
      "src": "/place-photos/batch-2026-12c/gardens-mall-santa-2026/ev_082a30e4532c624d.jpg",
      "credit": "The Gardens Mall official website",
      "href": "https://www.thegardensmall.com/blog/santa-photos/"
    },
    {
      "src": "/place-photos/batch-2026-12c/gardens-mall-santa-2026/ev_a0d3a89437a8407e.jpg",
      "credit": "The Gardens Mall official website",
      "href": "https://www.thegardensmall.com/blog/santas-arrival-parade-2/"
    },
    {
      "src": "/place-photos/batch-2026-12c/gardens-mall-santa-2026/ev_f62556655bb18478.jpg",
      "credit": "The Gardens Mall official website",
      "href": "https://www.thegardensmall.com/blog/holiday-magic-at-the-gardens-mall/"
    },
    {
      "src": "/place-photos/batch-2026-12c/gardens-mall-santa-2026/ev_4e49ed99773270c3.jpg",
      "credit": "The Gardens Mall official website",
      "href": "https://www.thegardensmall.com/blog/holiday-magic-at-the-gardens-mall/"
    }
  ],
  "fernandina-downtown-lights-2026": [
    {
      "src": "/place-photos/batch-2026-12c/fernandina-downtown-lights-2026/ev_dd53682603c1e7ef.jpg",
      "credit": "Amelia Island Convention and Visitors Bureau official website",
      "href": "https://www.ameliaisland.com/festivals-events/amelia-island-christmas/"
    }
  ],
  "tidings-twinkle-fernandina-2026": [
    {
      "src": "/place-photos/batch-2026-12c/tidings-twinkle-fernandina-2026/ev_f50b440df4ece256.jpg",
      "credit": "Amelia Island Convention and Visitors Bureau official website",
      "href": "https://www.ameliaisland.com/festivals-events/amelia-island-christmas/"
    }
  ],
  "christmas-on-walnut-street-2026": [
    {
      "src": "/place-photos/batch-2026-12c/christmas-on-walnut-street-2026/ev_a2bd7708727861fa.jpg",
      "credit": "City of Green Cove Springs official website",
      "href": "https://www.greencovesprings.com/285/Christmas-on-Walnut-Street"
    }
  ],
  "christmas-made-in-the-south-2026": [
    {
      "src": "/place-photos/batch-2026-12c/christmas-made-in-the-south-2026/ev_747732c08ee14f1a.jpg",
      "credit": "Made in the South Shows official website",
      "href": "https://madeinthesouthshows.com/"
    }
  ],
  "christmas-reflections-defuniak-2026": [
    {
      "src": "/place-photos/batch-2026-12c/christmas-reflections-defuniak-2026/ev_411ec0f8cd0ac6bf.jpg",
      "credit": "City of DeFuniak Springs official website",
      "href": "https://www.defuniaksprings.net/1097/Christmas-Reflections"
    }
  ],
  "christmas-reflections-defuniak-springs-2026": [
    {
      "src": "/place-photos/batch-2026-12c/christmas-reflections-defuniak-springs-2026/ev_411ec0f8cd0ac6bf.jpg",
      "credit": "City of DeFuniak Springs official website",
      "href": "https://www.defuniaksprings.net/1097/Christmas-Reflections"
    }
  ],
  "boat-parade-of-lights-2026": [
    {
      "src": "/place-photos/batch-2026-12c/boat-parade-of-lights-2026/ev_1ed14a69886739bc.jpg",
      "credit": "Destination Panama City official website",
      "href": "https://destinationpanamacity.com/boat-parade-of-lights-vendor-application/"
    }
  ],
  "debary-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12c/debary-christmas-parade-2026/ev_fd7ced526a57b22f.jpg",
      "credit": "City of DeBary official website",
      "href": "https://www.debary.org/332/Christmas-Parade"
    }
  ],
  "staug-ballet-nutcracker-2026": [
    {
      "src": "/place-photos/batch-2026-12c/staug-ballet-nutcracker-2026/ev_944cae0f85c43115.jpg",
      "credit": "Saint Augustine Ballet official website",
      "href": "https://www.saintaugustineballet.org/nutcracker"
    }
  ],
  "gulf-breeze-jolly-holiday-market-2026": [
    {
      "src": "/place-photos/batch-2026-12c/gulf-breeze-jolly-holiday-market-2026/ev_cccb9cefcbea7e46.jpg",
      "credit": "Gulf Breeze Parks and Recreation official website",
      "href": "https://www.gulfbreezeparksandrecreation.com/jolly-market"
    }
  ],
  "holiday-lights-florida-botanical-2026": [
    {
      "src": "/place-photos/batch-2026-12d/holiday-lights-florida-botanical-2026/ev_a474e87d4061f638.jpg",
      "credit": "jared422_80, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/93283041@N00/6669082791"
    },
    {
      "src": "/place-photos/batch-2026-12d/holiday-lights-florida-botanical-2026/ev_60e745b2129643e2.jpg",
      "credit": "jared422_80, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/93283041@N00/6669065691"
    },
    {
      "src": "/place-photos/batch-2026-12d/holiday-lights-florida-botanical-2026/ev_3e1c410155c00ebf.jpg",
      "credit": "jared422_80, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/93283041@N00/6669062669"
    },
    {
      "src": "/place-photos/batch-2026-12d/holiday-lights-florida-botanical-2026/ev_a08a906d6a71c799.jpg",
      "credit": "jared422_80, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/93283041@N00/6669076363"
    }
  ],
  "holiday-lights-in-largo-central-park-2026": [
    {
      "src": "/place-photos/batch-2026-12d/holiday-lights-in-largo-central-park-2026/ev_90ad330716df1227.jpg",
      "credit": "Eric Kilby, CC BY SA 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/8749778@N06/11888672254"
    },
    {
      "src": "/place-photos/batch-2026-12d/holiday-lights-in-largo-central-park-2026/ev_517dd05c8fec806c.jpg",
      "credit": "Eric Kilby, CC BY SA 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/8749778@N06/11888579973"
    },
    {
      "src": "/place-photos/batch-2026-12d/holiday-lights-in-largo-central-park-2026/ev_b96ee4411e5cd2e5.jpg",
      "credit": "Eric Kilby, CC BY SA 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/8749778@N06/11888600613"
    },
    {
      "src": "/place-photos/batch-2026-12d/holiday-lights-in-largo-central-park-2026/ev_251e3d118fb91000.jpg",
      "credit": "Eric Kilby, CC BY SA 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/8749778@N06/11889111746"
    },
    {
      "src": "/place-photos/batch-2026-12d/holiday-lights-in-largo-central-park-2026/ev_7576d7f247f18693.jpg",
      "credit": "Eric Kilby, CC BY SA 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/8749778@N06/11888543693"
    },
    {
      "src": "/place-photos/batch-2026-12d/holiday-lights-in-largo-central-park-2026/ev_0cd692f3a41e2393.jpg",
      "credit": "Eric Kilby, CC BY SA 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/8749778@N06/11888592313"
    }
  ],
  "epcot-candlelight-2026": [
    {
      "src": "/place-photos/batch-2026-12d/epcot-candlelight-2026/ev_c608404a0896791c.jpg",
      "credit": "HarshLight, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/79172203@N00/5310034963"
    }
  ],
  "disney-springs-christmas-tree-stroll-2026": [
    {
      "src": "/place-photos/batch-2026-12d/disney-springs-christmas-tree-stroll-2026/ev_41ffbcba2b602e91.jpg",
      "credit": "davidaug, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/157215791@N02/48997465693"
    }
  ],
  "grandfloridian-minigingerbread-2026": [
    {
      "src": "/place-photos/batch-2026-12d/grandfloridian-minigingerbread-2026/ev_f2cba5f8c8d860d7.jpg",
      "credit": "jared422_80, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/93283041@N00/17048422622"
    },
    {
      "src": "/place-photos/batch-2026-12d/grandfloridian-minigingerbread-2026/ev_15ce1799fe7c38a2.jpg",
      "credit": "jared422_80, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/93283041@N00/16862096078"
    },
    {
      "src": "/place-photos/batch-2026-12d/grandfloridian-minigingerbread-2026/ev_3da182cecd1cc078.jpg",
      "credit": "jared422_80, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/93283041@N00/8312371302"
    },
    {
      "src": "/place-photos/batch-2026-12d/grandfloridian-minigingerbread-2026/ev_275f383c02624621.jpg",
      "credit": "jared422_80, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/93283041@N00/8312369756"
    }
  ],
  "universal-orlando-holidays-2026": [
    {
      "src": "/place-photos/batch-2026-12d/universal-orlando-holidays-2026/ev_91a5e588a7052b30.jpg",
      "credit": "jared422_80, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/93283041@N00/6669329509"
    }
  ],
  "universal-studios-holiday-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12d/universal-studios-holiday-parade-2026/ev_d17f993e70c3c9b9.jpg",
      "credit": "jared422_80, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/93283041@N00/6669341001"
    }
  ],
  "jacksonville-zoolights-2026": [
    {
      "src": "/place-photos/batch-2026-12d/jacksonville-zoolights-2026/ev_a7cf97f627eb6b5e.jpg",
      "credit": "RobBixbyPhotography, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/14580956@N08/30799477863"
    },
    {
      "src": "/place-photos/batch-2026-12d/jacksonville-zoolights-2026/ev_d3dc13c62a0ce01b.jpg",
      "credit": "RobBixbyPhotography, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/14580956@N08/30767938774"
    }
  ],
  "bok-tower-holidays-2026": [
    {
      "src": "/place-photos/batch-2026-12d/bok-tower-holidays-2026/ev_1397f562e3f54bc2.jpg",
      "credit": "roger4336, CC BY SA 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/24736216@N07/4933668188"
    },
    {
      "src": "/place-photos/batch-2026-12d/bok-tower-holidays-2026/ev_7ed931ea3ddb14a5.jpg",
      "credit": "jared422_80, CC BY 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/93283041@N00/35252505474"
    }
  ],
  "light-up-night-staug-2026": [
    {
      "src": "/place-photos/batch-2026-12d/light-up-night-staug-2026/ev_2688afbba67546cd.jpg",
      "credit": "Corvair Owner, CC BY SA 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/59398780@N00/23180347750"
    },
    {
      "src": "/place-photos/batch-2026-12d/light-up-night-staug-2026/ev_f5338080184ffcc1.jpg",
      "credit": "Corvair Owner, CC BY SA 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/59398780@N00/23108164349"
    },
    {
      "src": "/place-photos/batch-2026-12d/light-up-night-staug-2026/ev_acaf5b1e43dfbaf3.jpg",
      "credit": "Corvair Owner, CC BY SA 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/59398780@N00/23108155589"
    },
    {
      "src": "/place-photos/batch-2026-12d/light-up-night-staug-2026/ev_7385a7eff4b78111.jpg",
      "credit": "Corvair Owner, CC BY SA 2.0, via Flickr",
      "href": "https://www.flickr.com/photos/59398780@N00/22847817434"
    }
  ],
  "utc-wonderland-circus-2026": [
    {
      "src": "/place-photos/batch-2026-12e/utc-wonderland-circus-2026/ev_99e0d3fb6cf59b92.jpg",
      "credit": "Wonderland Circus official website",
      "href": "https://pixlcms.s3.us-east-1.amazonaws.com/wonderland-circus/1786747494104-Daring.avif"
    },
    {
      "src": "/place-photos/batch-2026-12e/utc-wonderland-circus-2026/ev_f22a49f6415d9633.jpg",
      "credit": "Wonderland Circus official website",
      "href": "https://pixlcms.s3.us-east-1.amazonaws.com/wonderland-circus/1786578217891-DJI_20251022144402_0001_D_2.avif"
    },
    {
      "src": "/place-photos/batch-2026-12e/utc-wonderland-circus-2026/ev_2fc44c800c06fc96.jpg",
      "credit": "Wonderland Circus official website",
      "href": "https://pixlcms.s3.us-east-1.amazonaws.com/wonderland-circus/1788369823281-ABC_7195.avif"
    }
  ],
  "misfit-bar-wink-wink-holiday-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/misfit-bar-wink-wink-holiday-2026/ev_155ea9dc7286d3db.jpg",
      "credit": "Wink Wink Food and Drink official website",
      "href": "https://images.squarespace-cdn.com/content/v1/69a0b14e97e48a02c1125583/f13f12f5-3bc0-416f-b5ba-1a1eea06ce0b/SAR+Misfit+F%26B-8.webp?format=2500w"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/misfit-bar-wink-wink-holiday-2026/ev_da7135111a3e0aad.jpg",
      "credit": "Wink Wink Food and Drink official website",
      "href": "https://images.squarespace-cdn.com/content/v1/69a0b14e97e48a02c1125583/24070ce9-5398-4443-a0d3-3282583c1034/Milk+and+Cookies+-+SAR+Misfit+F%26B-8.webp?format=2500w"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/misfit-bar-wink-wink-holiday-2026/ev_a3df104f3de7558a.jpg",
      "credit": "Wink Wink Food and Drink official website",
      "href": "https://images.squarespace-cdn.com/content/v1/69a0b14e97e48a02c1125583/f4137135-5c1b-4ee2-81ae-581375090b13/SAR+Misfit+Decor-1.webp?format=2500w"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/misfit-bar-wink-wink-holiday-2026/ev_9aeccb8541ca2144.jpg",
      "credit": "Wink Wink Food and Drink official website",
      "href": "https://images.squarespace-cdn.com/content/v1/69a0b14e97e48a02c1125583/38ac7afa-e64e-4f81-a77f-7b7fe2c63d9f/Mistletoe+Me+Baby+-+SAR+Misfit+F%26B-16.webp?format=2500w"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/misfit-bar-wink-wink-holiday-2026/ev_a8032d53875dfeec.jpg",
      "credit": "Wink Wink Food and Drink official website",
      "href": "https://images.squarespace-cdn.com/content/v1/69a0b14e97e48a02c1125583/29afc3da-9ea0-43fc-8581-a686d34a1a40/SAR+Misfit+Decor-3.webp?format=2500w"
    }
  ],
  "armature-works-holiday-tree-lighting-tampa-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/armature-works-holiday-tree-lighting-tampa-2026/ev_bbe74258f77d98dc.jpg",
      "credit": "Armature Works official website",
      "href": "https://images.getbento.com/accounts/9226f951460a3ed5a3486cffc800c309/media/images/181662019-11-30_20-32-27_940.jpeg"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/armature-works-holiday-tree-lighting-tampa-2026/ev_312e77c8cbe98fe4.jpg",
      "credit": "Armature Works official website",
      "href": "https://images.getbento.com/accounts/9226f951460a3ed5a3486cffc800c309/media/images/40830IMG_5232.JPG"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/armature-works-holiday-tree-lighting-tampa-2026/ev_8469f002cdc2c584.jpg",
      "credit": "Armature Works official website",
      "href": "https://images.getbento.com/accounts/9226f951460a3ed5a3486cffc800c309/media/images/64011IMG_5490.JPG"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/armature-works-holiday-tree-lighting-tampa-2026/ev_884ee776a94eefda.jpg",
      "credit": "Armature Works official website",
      "href": "https://images.getbento.com/accounts/9226f951460a3ed5a3486cffc800c309/media/images/53830IMG_5288.JPG"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/armature-works-holiday-tree-lighting-tampa-2026/ev_5992f63e669f4530.jpg",
      "credit": "Armature Works official website",
      "href": "https://images.getbento.com/accounts/9226f951460a3ed5a3486cffc800c309/media/images/70844IMG_5271.JPG"
    }
  ],
  "coconut-point-tropical-holiday-celebration-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/coconut-point-tropical-holiday-celebration-2026/ev_7cb00aa2a955526c.jpg",
      "credit": "Visit Fort Myers official website",
      "href": "https://www.visitfortmyers.com/sites/default/files/2026-09/Coconut%20Point%20Tree%20Lighting%202023%203x2.jpg"
    }
  ],
  "surfing-santas-of-cocoa-beach-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/surfing-santas-of-cocoa-beach-2026/ev_d5eb7b0b411d1f08.jpg",
      "credit": "Surfing Santas official website",
      "href": "https://surfingsantas.org/wp-content/uploads/2026/09/cassiefisher_surfingsantas25-83-small.jpg"
    }
  ],
  "tree-lighting-festival-vero-beach-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/tree-lighting-festival-vero-beach-2026/ev_e4b42e3618e9b813.jpg",
      "credit": "Indian River County Chamber of Commerce official website",
      "href": "https://edge.growthzonecms.com/sites/186/2025/11/Photo-Nov-22-2025-6-01-52-PM.jpg"
    }
  ],
  "ritz-carlton-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/ritz-carlton-tree-lighting-2026/ev_cb1d14cd20470378.jpg",
      "credit": "Amelia Island Convention and Visitors Bureau official website",
      "href": "https://www.ameliaisland.com/wp-content/uploads/RCAI-Holidays-Gingerbread-2.jpg"
    }
  ],
  "holiday-light-display-dorothy-b-oven-park-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/holiday-light-display-dorothy-b-oven-park-2026/ev_1e1422b3f02989e6.jpg",
      "credit": "Visit Tallahassee official website",
      "href": "https://visittallahassee.com/wp-content/uploads/2025/11/Elf-Night-4218-scaled.jpg"
    }
  ],
  "seaside-holiday-parade-turn-on-the-town-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/seaside-holiday-parade-turn-on-the-town-2026/ev_8772fe852f2b9f1a.jpg",
      "credit": "Seaside official website",
      "href": "https://cdn.seasidefl.com/wp-content/uploads/2024/08/25220612/Z62_4031-scaled-1.webp"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/seaside-holiday-parade-turn-on-the-town-2026/ev_24140f86de16aefd.jpg",
      "credit": "Seaside official website",
      "href": "https://cdn.seasidefl.com/wp-content/uploads/2024/04/11155251/Seaside_6_23_0624.jpg"
    }
  ],
  "derek-hough-dance-for-the-holidays-pensacola-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/derek-hough-dance-for-the-holidays-pensacola-2026/ev_3ee6f5624e3b9302.jpg",
      "credit": "Pensacola Saenger Theatre official website",
      "href": "https://www.pensacolasaenger.com/wp-content/uploads/2026/08/1Y4A0205-web.jpg"
    }
  ],
  "arcadia-christmas-through-the-decades-parade-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/arcadia-christmas-through-the-decades-parade-2026/ev_fa0e44a9264a2782.jpg",
      "credit": "Pokemonprime via Wikimedia Commons, CC BY 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:The_Old_Opera_House_Museum_%26_Shops,_Arcadia,_Florida.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/arcadia-christmas-through-the-decades-parade-2026/ev_ec1b3b8006698537.jpg",
      "credit": "Pokemonprime via Wikimedia Commons, CC BY 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:25-29_W_Oak_St,_Arcadia,_Florida.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/arcadia-christmas-through-the-decades-parade-2026/ev_0b8a14594d88355e.jpg",
      "credit": "Pokemonprime via Wikimedia Commons, CC BY 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:24_W_Oak_St,_Arcadia,_Florida.jpg"
    }
  ],
  "dade-city-christmas-stroll-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/dade-city-christmas-stroll-2026/ev_07c1b8896dcb0c0c.jpg",
      "credit": "Georgia Guercio via Wikimedia Commons, CC BY SA 3.0",
      "href": "https://commons.wikimedia.org/wiki/File:Dade_City,_FL,_Courthouse,_Pasco_County,_Christmas_Decorated,_North_Side,_12-18-2009_(3).JPG"
    }
  ],
  "dade-city-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/dade-city-christmas-parade-2026/ev_07c1b8896dcb0c0c.jpg",
      "credit": "Georgia Guercio via Wikimedia Commons, CC BY SA 3.0",
      "href": "https://commons.wikimedia.org/wiki/File:Dade_City,_FL,_Courthouse,_Pasco_County,_Christmas_Decorated,_North_Side,_12-18-2009_(3).JPG"
    }
  ],
  "lake-wales-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/lake-wales-christmas-parade-2026/ev_d2bdb8d46f898bc4.jpg",
      "credit": "Pokemonprime via Wikimedia Commons, CC BY 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:Dixie_Walesbilt_Hotel_(Lower_Floor),_Lake_Wales,_Florida.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/lake-wales-christmas-parade-2026/ev_8f3404260f204751.jpg",
      "credit": "Pokemonprime via Wikimedia Commons, CC BY 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:Rhodesbilt_Arcade,_Lake_Wales,_Florida.jpg"
    }
  ],
  "north-port-poinsettia-parade-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/north-port-poinsettia-parade-2026/ev_25d123637470db37.jpg",
      "credit": "PCHS-NJROTC via Wikimedia Commons, CC BY 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:Woodland_Middle_School_band.jpg"
    }
  ],
  "sarasota-holiday-boat-parade-of-lights-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/sarasota-holiday-boat-parade-of-lights-2026/ev_bcbd8a14edd957c9.jpg",
      "credit": "Oleg Yunakov via Wikimedia Commons, CC BY SA 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:Marina_Jack_and_the_downtown_Sarasota_Bayfront.jpg"
    }
  ],
  "tampa-bay-holiday-market-st-petersburg-2026": [
    {
      "src": "/place-photos/batch-2026-11-16-nopic/tampa-bay-holiday-market-st-petersburg-2026/ev_423961593e156a99.jpg",
      "credit": "Myotus via Wikimedia Commons, CC BY 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:St._Petersburg_Coliseum-_01.jpg"
    },
    {
      "src": "/place-photos/batch-2026-11-16-nopic/tampa-bay-holiday-market-st-petersburg-2026/ev_87d6cab6943e1056.jpg",
      "credit": "Myotus via Wikimedia Commons, CC BY 4.0",
      "href": "https://commons.wikimedia.org/wiki/File:St._Petersburg_Coliseum-_03.jpg"
    }
  ],
    "stetson-mansion-christmas-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/stetson-mansion-christmas-2026/ev_44016424375c6e97.jpg",
        "credit": "Ebyabe via Wikimedia Commons, CC BY 2.5",
        "href": "https://commons.wikimedia.org/wiki/File:John_B_Stetson_House1.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/stetson-mansion-christmas-2026/ev_fb48bdc1aca6dbf2.jpg",
        "credit": "Ebyabe via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:John_B_Stetson_House6.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/stetson-mansion-christmas-2026/ev_4c658f52b6dccb83.jpg",
        "credit": "Ebyabe via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:John_B_Stetson_House7.jpg"
      }
    ],
    "season-of-glow-cityplace-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/season-of-glow-cityplace-2026/ev_a0d34c1a8cff6a6a.jpg",
        "credit": "Andyxox via Wikimedia Commons, Public domain",
        "href": "https://commons.wikimedia.org/wiki/File:CityPlace_Event.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/season-of-glow-cityplace-2026/ev_a3060820f3ab935d.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:CityPlace_outdoor_venue.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/season-of-glow-cityplace-2026/ev_d6b11d44c591e5e1.jpg",
        "credit": "Andyxox via Wikimedia Commons, Public domain",
        "href": "https://commons.wikimedia.org/wiki/File:CityPlace_Plaza.JPG"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/season-of-glow-cityplace-2026/ev_6d34c669e92edbb2.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:CityPlace_fountain.jpg"
      }
    ],
    "mannheim-steamroller-christmas-west-palm-beach-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/mannheim-steamroller-christmas-west-palm-beach-2026/ev_4b7f507989bbbfdd.jpg",
        "credit": "Farragutful via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Kravis_Center_for_the_Performing_Arts.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/mannheim-steamroller-christmas-west-palm-beach-2026/ev_e0e4369e00b33be2.jpg",
        "credit": "Mjrmtg via Wikimedia Commons, CC BY 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Kravis_Center_for_the_Performing_Arts,_West_Palm_Beach.jpg"
      }
    ],
    "mannheim-steamroller-christmas-melbourne-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/mannheim-steamroller-christmas-melbourne-2026/ev_2c137eb6ef15fc4a.jpg",
        "credit": "Leonard J. DeFrancisci via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Maxwell_C._King_Center_for_the_Performing_Arts_001.jpg"
      }
    ],
    "santas-arrival-holiday-tree-lighting-destin-commons-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/santas-arrival-holiday-tree-lighting-destin-commons-2026/ev_100ceedb8f018d38.jpg",
        "credit": "DFW FAA Brianvators via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:DestinCommons1.jpg"
      }
    ],
    "home-alone-in-concert-jacksonville-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/home-alone-in-concert-jacksonville-2026/ev_1157350551172984.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Times_Union_Center_taken_from_near_St._Johns_River.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/home-alone-in-concert-jacksonville-2026/ev_27bb4a1e6c462fcd.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Times_Union_Center_taken_from_end_of_W_Coastline_Dr.jpg"
      }
    ],
    "holiday-tree-lighting-boca-raton-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/holiday-tree-lighting-boca-raton-2026/ev_7d5ec056c5e43f61.jpg",
        "credit": "Infrogmation of New Orleans via Wikimedia Commons, CC BY 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Mizner_Park_Boca_June_2010_Fountain.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/holiday-tree-lighting-boca-raton-2026/ev_42db861c752de2e8.jpg",
        "credit": "Infrogmation of New Orleans via Wikimedia Commons, CC BY 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Mizner_Park_Boca_June_2010_Palms.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/holiday-tree-lighting-boca-raton-2026/ev_fec1670ba68b343d.jpg",
        "credit": "Infrogmation via Wikimedia Commons, CC BY 2.5",
        "href": "https://commons.wikimedia.org/wiki/File:MiznerBocaGazeboMch06.jpg"
      }
    ],
    "cirque-dreams-holidaze-pensacola-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/cirque-dreams-holidaze-pensacola-2026/ev_baeec1668589853c.jpg",
        "credit": "Ebyabe via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Pensacola_Saenger_Thtr01.jpg"
      }
    ],
    "lincoln-road-holiday-tree-lighting-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/lincoln-road-holiday-tree-lighting-2026/ev_6d91f79a89b1235d.jpg",
        "credit": "Tamanoeconomico via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Morris_Lapidus_Fountain_(Lincoln_Road_Mall).jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/lincoln-road-holiday-tree-lighting-2026/ev_1d8c964fe825a6b6.jpg",
        "credit": "Cristo Vlahos via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Mia_lincoln.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/lincoln-road-holiday-tree-lighting-2026/ev_4bad780f1d8e378d.jpg",
        "credit": "Tamanoeconomico via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Morris_Lapidus_Shade_Structure_and_Landscape_(Lincoln_Road_Mall).jpg"
      }
    ],
    "christmas-on-the-square-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/christmas-on-the-square-2026/ev_3dd49bd968ab7dce.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Millennium_Park,_Live_Oak,_platform.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/christmas-on-the-square-2026/ev_d8eb368bc6bca8cc.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Millennium_Park,_Live_Oak.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/christmas-on-the-square-2026/ev_f5e31971c4011f8f.jpg",
        "credit": "The Bushranger via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Faye's_Flowers_-_Downtown_Cafe,_Live_Oak,_Florida.jpg"
      }
    ],
    "camellia-christmas-maclay-gardens-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/camellia-christmas-maclay-gardens-2026/ev_cd17c6dbcf4756fa.jpg",
        "credit": "Ebyabe via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Maclay_Gardens_SP_path_stop01.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/camellia-christmas-maclay-gardens-2026/ev_9a4944ac832d5ea1.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Maclay_House_Library,_Alfred_B._Maclay_Gardens_State_Park.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/camellia-christmas-maclay-gardens-2026/ev_0b7ec13d562ede4c.jpg",
        "credit": "Ebyabe via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Maclay_Gardens_SP_path_stop02.jpg"
      }
    ],
    "selby-lights-in-bloom-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/selby-lights-in-bloom-2026/ev_01ff055ab7622f0c.jpg",
        "credit": "Daderot via Wikimedia Commons, CC0",
        "href": "https://commons.wikimedia.org/wiki/File:Banyan_-_Marie_Selby_Botanical_Gardens_-_Sarasota,_Florida_-_DSC01239.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/selby-lights-in-bloom-2026/ev_138a7c4a82ef8b5e.jpg",
        "credit": "Daderot via Wikimedia Commons, CC0",
        "href": "https://commons.wikimedia.org/wiki/File:Cafe_-_Marie_Selby_Botanical_Gardens_-_Sarasota,_Florida_-_DSC01910.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/selby-lights-in-bloom-2026/ev_cc1bdf8575e1b239.jpg",
        "credit": "Daderot via Wikimedia Commons, CC0",
        "href": "https://commons.wikimedia.org/wiki/File:Benches_-_Marie_Selby_Botanical_Gardens_-_Sarasota,_Florida_-_DSC01720.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/selby-lights-in-bloom-2026/ev_0e68b5fb9d81c455.jpg",
        "credit": "Daderot via Wikimedia Commons, CC0",
        "href": "https://commons.wikimedia.org/wiki/File:Pavilion_-_Marie_Selby_Botanical_Gardens_-_Sarasota,_Florida_-_DSC01341.jpg"
      }
    ],
    "festival-of-lights-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/festival-of-lights-2026/ev_3d0c2d878f70282b.jpg",
        "credit": "Tupelo the typo fixer via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Capt._Howard_B._Jeffries_House,_in_Zephyrhills,_Florida_front_view.jpg"
      }
    ],
    "dickens-on-centre-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/dickens-on-centre-2026/ev_1952903c79839e40.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Centre_St_looking_East,_Fernandina_Beach.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/dickens-on-centre-2026/ev_49c71c0a12acbd8d.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Amelia_Island_Welcome_Center.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/dickens-on-centre-2026/ev_eaf006626a066cf0.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Front_&_Centre,_Fernandina_Beach.jpg"
      }
    ],
    "cocoa-rockledge-holiday-parade-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/cocoa-rockledge-holiday-parade-2026/ev_d1d0445b3cc40270.jpg",
        "credit": "Pokemonprime via Wikimedia Commons, CC BY 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:415_Brevard_Ave,_Cocoa,_Florida.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/cocoa-rockledge-holiday-parade-2026/ev_0affd3b6fee665d6.jpg",
        "credit": "Pokemonprime via Wikimedia Commons, CC BY 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Threadneedle_Street_Mall,_Cocoa,_Florida.jpg"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/cocoa-rockledge-holiday-parade-2026/ev_ac5bc2997957a51c.jpg",
        "credit": "Pokemonprime via Wikimedia Commons, CC BY 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Belair_Courtyard,_Cocoa,_Florida.jpg"
      }
    ],
  "miracle-strandhill-tampa-2026": [
    {
      "src": "/place-photos/batch-2026-11l/miracle-strandhill-tampa-2026/xmas_3b32aee630d25f8e.jpg",
      "credit": "Photo: Strandhill Public",
      "href": "https://cdn.spotapps.co/spothopper/image/fetch/f_auto,q_auto:best,c_fit,h_1200/http://static.spotapps.co/spots/43/134ea0652d44f0b5a1bc0a5a2d6518/:original",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11l/miracle-strandhill-tampa-2026/xmas_a7902042a3625992.jpg",
      "credit": "Photo: Strandhill Public",
      "href": "https://cdn.spotapps.co/spothopper/image/fetch/f_auto,q_auto:best,c_fit,h_1200/http://static.spotapps.co/spots/b7/ce4f4d6995437795c6b6c2af7a5e79/:original",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11l/miracle-strandhill-tampa-2026/xmas_55e200d701a107cf.jpg",
      "credit": "Photo: Strandhill Public",
      "href": "https://cdn.spotapps.co/spothopper/image/fetch/f_auto,q_auto:best,c_fit,h_1200/http://static.spotapps.co/spots/c6/e732b10c354149b956b01b7d763d81/:original",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11l/miracle-strandhill-tampa-2026/xmas_a68f132db5307a84.jpg",
      "credit": "Photo: Strandhill Public",
      "href": "https://cdn.spotapps.co/spothopper/image/fetch/f_auto,q_auto:best,c_fit,h_1200/http://static.spotapps.co/spots/35/6115adcef64c96a9aed056b452dad1/:original",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "galuppis-christmas-character-brunch-2026": [
    {
      "src": "/place-photos/batch-2026-11d/ChIJxT5RpqEC2YgRAZR8LkMhskI/site_beb7001e88300e44.jpg",
      "credit": "Photo: Galuppi's",
      "href": "https://www.galuppis.com/wp-content/uploads/2025/11/Private-events-pompano-beach.webp",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11d/ChIJxT5RpqEC2YgRAZR8LkMhskI/site_cbefd756d2b1ddaa.jpg",
      "credit": "Photo: Galuppi's",
      "href": "https://www.galuppis.com/wp-content/uploads/2025/11/private-outdoor-event-venue.webp",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11d/ChIJxT5RpqEC2YgRAZR8LkMhskI/site_11482a878035e8ff.jpg",
      "credit": "Photo: Galuppi's",
      "href": "https://www.galuppis.com/wp-content/uploads/2023/10/DeckView.webp",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11d/ChIJxT5RpqEC2YgRAZR8LkMhskI/site_b6c3bad36a73f448.jpg",
      "credit": "Photo: Galuppi's",
      "href": "https://www.galuppis.com/wp-content/uploads/2022/02/events3.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11d/ChIJxT5RpqEC2YgRAZR8LkMhskI/site_d3cc1d7c6477d9ff.jpg",
      "credit": "Photo: Galuppi's",
      "href": "https://www.galuppis.com/wp-content/uploads/2025/11/Galuppis_Events_Catering_Photo-copy-1024x640.webp",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "a-dickens-christmas-appleton-museum-2026": [
    {
      "src": "/place-photos/batch-2026-11d/ChIJE9ZKdiIt5ogR_KgxXSki3i4/site_52e9d9dc9ae464a2.jpg",
      "credit": "Photo: Appleton Museum of Art",
      "href": "https://www.appletonmuseum.org/wp-content/uploads/2024/09/AMA-Exterior-Night.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11d/ChIJE9ZKdiIt5ogR_KgxXSki3i4/site_fd3bdc524fd0402e.jpg",
      "credit": "Photo: Appleton Museum of Art",
      "href": "https://www.appletonmuseum.org/wp-content/uploads/2024/04/2023-TSG-Appleton-0779-scaled.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11d/ChIJE9ZKdiIt5ogR_KgxXSki3i4/site_4cd11721992cccb8.jpg",
      "credit": "Photo: Appleton Museum of Art",
      "href": "https://www.appletonmuseum.org/wp-content/uploads/2020/02/6Q3A8581-1.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11d/ChIJE9ZKdiIt5ogR_KgxXSki3i4/site_f4074b62aba2b0c6.jpg",
      "credit": "Photo: Appleton Museum of Art",
      "href": "https://www.appletonmuseum.org/wp-content/uploads/2020/02/6Q3A8645-1.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11d/ChIJE9ZKdiIt5ogR_KgxXSki3i4/site_e4988759565cc336.jpg",
      "credit": "Photo: Appleton Museum of Art",
      "href": "https://www.appletonmuseum.org/wp-content/uploads/2024/04/AMA-Gallery.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "miracle-forgotten-tonic-staug-2026": [
    {
      "src": "/place-photos/batch-2026-11c/ChIJu5KCkJYn5IgRVVjGR-aX2N4/site_0a0a0e918b636fb4.jpg",
      "credit": "Photo: Forgotten Tonic",
      "href": "https://images.squarespace-cdn.com/content/v1/65943f0412c44a53547fc2a9/8046fcd6-b91a-4a8f-aefd-7ff3483b156f/Screen+Shot+2024-01-02+at+3.07.58+PM.png",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11c/ChIJu5KCkJYn5IgRVVjGR-aX2N4/site_0e620ed03fe16322.jpg",
      "credit": "Photo: Forgotten Tonic",
      "href": "https://images.squarespace-cdn.com/content/v1/65943f0412c44a53547fc2a9/3c5c383d-50e8-4a1d-9088-ab9f951c9b12/Copy+of+BLACKLAGOON-LA2023-106.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11c/ChIJu5KCkJYn5IgRVVjGR-aX2N4/site_ccb405a1ade7e469.jpg",
      "credit": "Photo: Forgotten Tonic",
      "href": "https://images.squarespace-cdn.com/content/v1/65943f0412c44a53547fc2a9/e21942f0-ccce-432c-bf6f-3a0b24646f57/Copy+of+BLACKLAGOON-LA2023-102.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11c/ChIJu5KCkJYn5IgRVVjGR-aX2N4/site_d1c84f237be2e176.jpg",
      "credit": "Photo: Forgotten Tonic",
      "href": "https://images.squarespace-cdn.com/content/v1/65943f0412c44a53547fc2a9/c7a3679a-0d6f-40f8-ac0a-de5eaa6dd0d7/Copy+of+BLACKLAGOON-LA2023-104.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11c/ChIJu5KCkJYn5IgRVVjGR-aX2N4/site_2ab3bca7950e5ddf.jpg",
      "credit": "Photo: Forgotten Tonic",
      "href": "https://images.squarespace-cdn.com/content/v1/65943f0412c44a53547fc2a9/49d697b2-079a-4f60-8a11-444f033a503f/achorowitzco-forgottentonic-oct20+11.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "tampa-santa-fest-parade-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-11s/ChIJlRUlG4nEwogRJOgu0Hf2n54/pl_999bab308c252acc.jpg",
      "credit": "Barbthebuilder via Wikimedia Commons, CC BY SA 3.0",
      "href": "https://commons.wikimedia.org/wiki/File:Tampa_architectural_photos_248.jpg",
      "license": "CC BY SA 3.0"
    },
    {
      "src": "/place-photos/batch-2026-11s/ChIJlRUlG4nEwogRJOgu0Hf2n54/pl_8770b59ed911c53a.jpg",
      "credit": "Barbthebuilder via Wikimedia Commons, CC BY SA 3.0",
      "href": "https://commons.wikimedia.org/wiki/File:Tampa_architectural_photos_251.jpg",
      "license": "CC BY SA 3.0"
    }
  ],
  "selby-nye-gala-2026": [
    {
      "src": "/place-photos/batch-2026-11w/ChIJPTvxtmpAw4gReToYD5mTNwE/pl_222ac4d16a826bee.jpg",
      "credit": "Daderot, CC0, Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Pavilion_-_Marie_Selby_Botanical_Gardens_-_Sarasota,_Florida_-_DSC01341.jpg",
      "license": "CC0"
    },
    {
      "src": "/place-photos/batch-2026-11w/ChIJPTvxtmpAw4gReToYD5mTNwE/pl_9163fa1c4dd3424b.jpg",
      "credit": "SibylRose, CC BY SA 3.0, Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Marie_Selby_Botanical_Gardens.JPG",
      "license": "CC BY SA 3.0"
    }
  ],
  "candlelight-christmas-pop-classics-tampa-2026": [
    {
      "src": "/place-photos/batch-2026-11w/ChIJo-8jH13EwogRuKIb6MNc2aA/pl_f384cb6210cc52fb.jpg",
      "credit": "Videome, CC BY SA 3.0, Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Centro_Asturiano_west_side.JPG",
      "license": "CC BY SA 3.0"
    },
    {
      "src": "/place-photos/batch-2026-11w/ChIJo-8jH13EwogRuKIb6MNc2aA/pl_730d94cc3a0e342e.jpg",
      "credit": "Ebyabe, CC BY SA 3.0, Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Tampa_Centro_Asturiano09.jpg",
      "license": "CC BY SA 3.0"
    }
  ],
  "christmas-in-the-country-cracker-country-2026": [
    {
      "src": "/place-photos/batch-2026-12c/ChIJcewX6kvPwogR4hM5ObiHHFo/pl_0f90259926f5f60e.jpg",
      "credit": "Photo: Cracker Country",
      "href": "https://floridastatefairgrounds.com/wp-content/uploads/2025/12/Christmas-in-the-Country-2048x1317.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-12c/ChIJcewX6kvPwogR4hM5ObiHHFo/pl_d42f95bd82ca9134.jpg",
      "credit": "Photo: Cracker Country",
      "href": "https://floridastatefairgrounds.com/wp-content/uploads/2025/12/generalstore.webp",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "legoland-fl-holidays-2026": [
    {
      "src": "/place-photos/batch-2026-11b/wfadd_legoland_florida/xmas_8568dd4afcd2c7e4.jpg",
      "credit": "Photo: LEGOLAND Florida Resort",
      "href": "https://www.legoland.com/florida/media/11zn21cz/legoland-florida-holidays.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11b/wfadd_legoland_florida/xmas_5d7a0dda91619967.jpg",
      "credit": "Photo: LEGOLAND Florida Resort",
      "href": "https://www.legoland.com/florida/media/iwkfbdjl/lego-wreath.png",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11b/wfadd_legoland_florida/xmas_a451e65e4ab7d1db.jpg",
      "credit": "Photo: LEGOLAND Florida Resort",
      "href": "https://www.legoland.com/florida/media/c0ldtrb2/family-fireworks-1.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "pirate-water-taxi-boat-parade-cruise-2026": [
    {
      "src": "/place-photos/batch-2026-11/ChIJy7zze_HEwogRxlL7hirJ2HI/xmas_325999bed0644b22.jpg",
      "credit": "Photo: Friends of the Tampa Riverwalk",
      "href": "https://cdn.firespring.com/images/8e01feb0-81f8-434d-a391-bf4d6730f4a6.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJy7zze_HEwogRxlL7hirJ2HI/xmas_0cb110883956141b.jpg",
      "credit": "Photo: Friends of the Tampa Riverwalk",
      "href": "https://cdn.firespring.com/images/1bbc31c0-bfed-4b6b-b630-45f12d0750d0.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJy7zze_HEwogRxlL7hirJ2HI/xmas_349507c0c74e12d4.jpg",
      "credit": "Photo: Friends of the Tampa Riverwalk",
      "href": "https://cdn.firespring.com/images/ec547dd0-5b7a-45a2-8ee4-467dfc03728d.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJy7zze_HEwogRxlL7hirJ2HI/xmas_4d8f73d76bf0b8ad.jpg",
      "credit": "Photo: Friends of the Tampa Riverwalk",
      "href": "https://cdn.firespring.com/images/52755e60-b1e0-4930-8ec4-7cdf309fb324.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJy7zze_HEwogRxlL7hirJ2HI/xmas_646406f5559d8fc5.jpg",
      "credit": "Photo: Friends of the Tampa Riverwalk",
      "href": "https://cdn.firespring.com/images/7c0d41d6-4f68-423a-8957-71db23b6d4fb.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "regatta-grove-holiday-harbour-2026": [
    {
      "src": "/place-photos/batch-2026-11/ChIJ5zIAFK-32YgR2Qilsz6Sqv8/site_026dad118573c3b2.jpg",
      "credit": "Photo: Regatta Grove",
      "href": "https://regattagrove.com/",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJ5zIAFK-32YgR2Qilsz6Sqv8/site_4b7122498bcd45cb.jpg",
      "credit": "Photo: Regatta Grove",
      "href": "https://regattagrove.com/",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJ5zIAFK-32YgR2Qilsz6Sqv8/site_9e743a5593f73c67.jpg",
      "credit": "Photo: Regatta Grove",
      "href": "https://regattagrove.com/",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJ5zIAFK-32YgR2Qilsz6Sqv8/site_dadd0ed8da4a6d61.jpg",
      "credit": "Photo: Regatta Grove",
      "href": "https://regattagrove.com/",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJ5zIAFK-32YgR2Qilsz6Sqv8/site_e101e26e436392ca.jpg",
      "credit": "Photo: Regatta Grove",
      "href": "https://regattagrove.com/",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJ5zIAFK-32YgR2Qilsz6Sqv8/site_f5b113b9d2566d44.jpg",
      "credit": "Photo: Regatta Grove",
      "href": "https://regattagrove.com/",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "manatee-village-old-florida-christmas-2026": [
    {
      "src": "/place-photos/batch-2026-11/ChIJy76z4HY9w4gROaX_C6lQu8g/site_093e34c2fae5c2ce.jpg",
      "credit": "Photo: Manatee Village Historical Park",
      "href": "https://www.manateevillage.org/",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJy76z4HY9w4gROaX_C6lQu8g/site_53352e8d4c7ec3fe.jpg",
      "credit": "Photo: Manatee Village Historical Park",
      "href": "https://www.manateevillage.org/",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJy76z4HY9w4gROaX_C6lQu8g/site_dc3a00611df08ae0.jpg",
      "credit": "Photo: Manatee Village Historical Park",
      "href": "https://www.manateevillage.org/",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11/ChIJy76z4HY9w4gROaX_C6lQu8g/site_0635c899ee1d4531.jpg",
      "credit": "Photo: Manatee Village Historical Park",
      "href": "https://www.manateevillage.org/",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "cocoa-village-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12d/ChIJA0wrVP4B3ogRx7ZbglLPx8w/pl_d25db489fc8e2cf9.jpg",
      "credit": "Rusty Clark via Flickr, CC BY 2.0",
      "href": "https://www.flickr.com/photos/23206546@N04/9862744285",
      "license": "CC BY 2.0"
    },
    {
      "src": "/place-photos/batch-2026-12d/ChIJA0wrVP4B3ogRx7ZbglLPx8w/pl_8ce77dbb0d071275.jpg",
      "credit": "LunchboxLarry via Flickr, CC BY 2.0",
      "href": "https://www.flickr.com/photos/14116968@N00/40746690203",
      "license": "CC BY 2.0"
    }
  ],
  "hallucination-before-christmas-castle-ybor-2026": [
    {
      "src": "/place-photos/batch-2026-12d/ChIJw3ZLa1DEwogR3B-B1fQW7UM/pl_f232e0a6cb1c4075.jpg",
      "credit": "MatthewHoobin via Wikimedia Commons, CC BY SA 4.0",
      "href": "https://commons.wikimedia.org/w/index.php?curid=131572621",
      "license": "CC BY SA 4.0"
    },
    {
      "src": "/place-photos/batch-2026-12d/ChIJw3ZLa1DEwogR3B-B1fQW7UM/pl_aa647a2713398b48.jpg",
      "credit": "MatthewHoobin via Wikimedia Commons, CC BY SA 4.0",
      "href": "https://commons.wikimedia.org/w/index.php?curid=131655775",
      "license": "CC BY SA 4.0"
    }
  ],
  "browns-holiday-market-after-dark-2026": [
    {
      "src": "/place-photos/batch-2026-11-23-sweep/ChIJWSFAm9XE54gRynJk-W1qRFA/of_9a305278f4e19a5b.jpg",
      "credit": "Photo: Brown's Adventure Farm",
      "href": "https://brownsadventurefarm.com/wp-content/uploads/2024/04/brown-farms-strawberry-festival-0667.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11-23-sweep/ChIJWSFAm9XE54gRynJk-W1qRFA/of_a3a524bbfccd1385.jpg",
      "credit": "Photo: Brown's Adventure Farm",
      "href": "https://brownsadventurefarm.com/wp-content/uploads/2024/04/brown-farms-strawberry-festival-0825.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11-23-sweep/ChIJWSFAm9XE54gRynJk-W1qRFA/of_ac027802615d9c82.jpg",
      "credit": "Photo: Brown's Adventure Farm",
      "href": "https://brownsadventurefarm.com/wp-content/uploads/2024/04/brown-farms-strawberry-festival-1019.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11-23-sweep/ChIJWSFAm9XE54gRynJk-W1qRFA/of_1e0630fa014b6366.jpg",
      "credit": "Photo: Brown's Adventure Farm",
      "href": "https://brownsadventurefarm.com/wp-content/uploads/2025/04/tractor-header.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11-23-sweep/ChIJWSFAm9XE54gRynJk-W1qRFA/of_c12f909cd4672d2a.jpg",
      "credit": "Photo: Brown's Adventure Farm",
      "href": "https://brownsadventurefarm.com/wp-content/uploads/2025/04/girl-corn-throw.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "doncesar-christmas-brunch-2026": [
    {
      "src": "/place-photos/batch-2026-12b/ChIJWYpZXd0Dw4gRqkbKuCLcZAE/pl_24ba1c1c8e2b65ae.jpg",
      "credit": "Art Anderson via Wikimedia Commons, CC BY SA 3.0",
      "href": "https://commons.wikimedia.org/wiki/File:Don_Cesar_Hotel_-_panoramio.jpg",
      "license": "CC BY SA 3.0"
    }
  ],
  "caribe-royale-chocolate-wonderland-2026": [
    {
      "src": "/place-photos/batch-2026-11-22-official/ChIJrRH3g7WB3YgRalBdlspTvgI/of_b1da539831bab12c.jpg",
      "credit": "Photo: Caribe Royale Orlando",
      "href": "https://www.cariberoyale.com/",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "ergle-christmas-tree-farm-2026": [
    {
      "src": "/place-photos/batch-2026-11-23-allcards/ergle-christmas-tree-farm-2026/ev_22f3ec4d953d320b.jpg",
      "credit": "Photo: Ergle Christmas Tree Farm",
      "href": "https://ergletrees.com/wp-content/uploads/2026/10/ergle-girls-among-christmas-trees.webp",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11-23-allcards/ergle-christmas-tree-farm-2026/ev_ea05a12bf176d04f.jpg",
      "credit": "Photo: Ergle Christmas Tree Farm",
      "href": "https://ergletrees.com/wp-content/uploads/2026/10/ergle-gift-barn-ornaments-tables-1024x768.webp",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "miracle-at-sauvage-2026": [
    {
      "src": "/place-photos/batch-2026-11-23-allcards/miracle-at-sauvage-2026/ev_e00a8e4ba080da0f.jpg",
      "credit": "Photo: Sauvage",
      "href": "https://static.wixstatic.com/media/ec8fcd_dadf7ceed1614e119fe9e2778ce39d04f000.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "miracle-on-orange-2026": [
    {
      "src": "/place-photos/batch-2026-11-23-allcards/miracle-on-orange-2026/ev_8cbdb4c058b2d154.jpg",
      "credit": "Photo: The Courtesy",
      "href": "https://images.squarespace-cdn.com/content/v1/5bb57549fb22a54fb9ef6552/c8dc9bf8-b1ff-4d47-8b26-c7a2fe061dcd/courtjan-9.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11-23-allcards/miracle-on-orange-2026/ev_0a5f583cffc6b890.jpg",
      "credit": "Photo: The Courtesy",
      "href": "https://images.squarespace-cdn.com/content/v1/5bb57549fb22a54fb9ef6552/911e0ab4-6df0-424d-9ec4-4a90d2ab42ae/erm_april_25_court-61.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11-23-allcards/miracle-on-orange-2026/ev_00cfe7068667c7d8.jpg",
      "credit": "Photo: The Courtesy",
      "href": "https://images.squarespace-cdn.com/content/v1/5bb57549fb22a54fb9ef6552/5f97ab0d-c09a-4274-81c9-db4e0a5b79a4/erm_april_25_court-40.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "sippin-santa-nsb-2026": [
    {
      "src": "/place-photos/batch-2026-11-23-allcards/sippin-santa-nsb-2026/ev_05991d74302c2e21.jpg",
      "credit": "Photo: Outriggers Tiki Bar and Grille",
      "href": "https://www.outriggersnsb.com/wp-content/uploads/2025/03/cropped-IMG_8001-scaled-1.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    },
    {
      "src": "/place-photos/batch-2026-11-23-allcards/sippin-santa-nsb-2026/ev_2ef8c71ee373a1c7.jpg",
      "credit": "Photo: Outriggers Tiki Bar and Grille",
      "href": "https://www.outriggersnsb.com/wp-content/uploads/2025/03/IMG_6424-scaled.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  "miracle-at-the-daytrader-2026": [
    {
      "src": "/place-photos/batch-2026-11-23-allcards/miracle-at-the-daytrader-2026/ev_dda4906cdcfd8186.jpg",
      "credit": "Photo: The Daytrader",
      "href": "https://static.wixstatic.com/media/4249d8_35e6be0a33b24dfcaaea604b4601ac37~mv2.jpg",
      "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
    }
  ],
  // batch 2026-11-23-allcards part 2: Raprager Family Farms, Downtown St. Pete
  // boat parade, and real photos replacing the sign photo on the Florida
  // Aquarium card and the two Dr. Phillips Center cards.
    "raprager-farms-christmas-on-the-farm-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/raprager-farms-christmas-on-the-farm-2026/ev_33eaca1b00d14d44.jpg",
        "credit": "Photo: Raprager Family Farms",
        "href": "https://rapragerfarm.com/christmas",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/raprager-farms-christmas-on-the-farm-2026/ev_76e006f02c5e9bcc.jpg",
        "credit": "Photo: Raprager Family Farms",
        "href": "https://rapragerfarm.com/christmas",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "downtown-st-pete-lighted-christmas-boat-parade-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/downtown-st-pete-lighted-christmas-boat-parade-2026/ev_b8f94de3b8795cae.jpg",
        "credit": "Eden, Janine and Jim via Wikimedia Commons, CC BY 2.0",
        "href": "https://commons.wikimedia.org/wiki/File:North_Yacht_Basin_-_St_Petersburg_Florida,_Feb_2024.jpg",
        "license": "CC BY 2.0"
      }
    ],
    "christmas-tidings-florida-aquarium-2026": [
      {
        "src": "/place-photos/batch-2026-11/ChIJCXAq5_DEwogRjTPE2xlsZtE/site_173a5abd57ee1335.jpg",
        "credit": "Photo: The Florida Aquarium",
        "href": "https://www.flaquarium.org/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      },
      {
        "src": "/place-photos/batch-2026-11/ChIJCXAq5_DEwogRjTPE2xlsZtE/site_afce6a50d91b92af.jpg",
        "credit": "Photo: The Florida Aquarium",
        "href": "https://www.flaquarium.org/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      },
      {
        "src": "/place-photos/batch-2026-11/ChIJCXAq5_DEwogRjTPE2xlsZtE/site_dfa2359d0d51b30e.jpg",
        "credit": "Photo: The Florida Aquarium",
        "href": "https://www.flaquarium.org/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
  // batch 2026-11-23-allcards part 3: event cards at named venues whose
  // card showed the drawn tile or a sign photo. Mostly freely licensed files
  // already on main (resized copies when the original was over 200 KB), plus
  // Dunedin Main Street and Waterside Place.
    "st-armands-holiday-night-of-lights-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJ3VLBF5Jqw4gRkT1TfU3ULd8/pl_815c562c95ae3cff_q.jpg",
        "credit": "Ebyabe, CC BY SA 3.0, via Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:Sarasota_FL_Harding_Circle_HD_St_Armands_Circle04.jpg",
        "license": "CC BY-SA 3.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJ3VLBF5Jqw4gRkT1TfU3ULd8/pl_aa8fe7f4aa4c7e5d_q.jpg",
        "credit": "Upstateherd, CC BY SA 4.0, via Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:Harding_Circle.jpg",
        "license": "CC BY-SA 4.0"
      }
    ],
    "light-up-eustis-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-top2/ChIJlb5TDjSj54gRpJ9aO8JkTyc/pl_2f6cd1ab96952870.jpg",
        "credit": "Ebyabe, CC BY SA 3.0, via Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:Ferran_Park_bird_fountain1.jpg",
        "license": "CC BY-SA 3.0"
      },
      {
        "src": "/place-photos/batch-2026-11-16-top2/ChIJlb5TDjSj54gRpJ9aO8JkTyc/pl_12707a22ea9b1097.jpg",
        "credit": "Ebyabe, CC BY 2.5, via Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:Ferran_Park1.jpg",
        "license": "CC BY 2.5"
      }
    ],
    "pensacola-beach-boardwalk-tree-lighting-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-top2/ChIJ86kIPeDFkIgRdsrbssu0Jwk/pl_9cbe76daec9994f4.jpg",
        "credit": "Breault, Public domain, via Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:Tour_Boat_Pier_Pensacola_Beach_(25ab1fbe-af34-4087-acd6-b842bca68d37).jpg",
        "license": "Public domain"
      }
    ],
    "glazer-gingerbread-village-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJ-6lKAInEwogRVnf5NBtjZss/pl_464fff71c3ff749d_q.jpg",
        "credit": "Photo: Glazer Children's Museum",
        "href": "https://glazermuseum.org/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "christmas-near-the-beach-hollywood-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJZwwqAaCr2YgR4P6yyp_dmvg/pl_32a2beeeb2f7cc62_q.jpg",
        "credit": "alesh_ via Flickr, CC BY SA 2.0",
        "href": "https://www.flickr.com/photos/80105040@N00/383691673",
        "license": "CC BY-SA 2.0"
      }
    ],
    "kissimmee-festival-of-lights-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJY9d2-LiF3YgRa9P7VNGFA68/pl_73d054383fb7d505_q.jpg",
        "credit": "Miosotis Jade via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Lakefront_Park_04.jpg",
        "license": "CC BY-SA 4.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJY9d2-LiF3YgRa9P7VNGFA68/pl_0eaeff3c802b0cb4_q.jpg",
        "credit": "Miosotis Jade via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Lakefront_Park_03.jpg",
        "license": "CC BY-SA 4.0"
      }
    ],
    "christmas-market-colonial-quarter-st-augustine-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJaXSQbL4n5IgR41hDG9udv2o/pl_d713a9e37040b372_q.jpg",
        "credit": "w_lemay via Wikimedia Commons, CC BY SA 2.0",
        "href": "https://commons.wikimedia.org/wiki/File:Cordova_Street,_Colonial_Quarter,_St._Augustine,_FL.jpg",
        "license": "CC BY-SA 2.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJaXSQbL4n5IgR41hDG9udv2o/pl_34a53f637b82e650_q.jpg",
        "credit": "w_lemay via Wikimedia Commons, CC BY SA 2.0",
        "href": "https://commons.wikimedia.org/wiki/File:Haas_House,_Cuna_Street,_Colonial_Quarter,_St._Augustine,_FL.jpg",
        "license": "CC BY-SA 2.0"
      }
    ],
    "hyde-park-village-holiday-happening-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJQZRp15bDwogReY6sMTk-YWg/site_1c2db50131288ebc_q.jpg",
        "credit": "Photo: Hyde Park Village",
        "href": "https://hydeparkvillage.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJQZRp15bDwogReY6sMTk-YWg/site_6adb79b01d57103d_q.jpg",
        "credit": "Photo: Hyde Park Village",
        "href": "https://hydeparkvillage.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "treasure-island-holiday-lighted-boat-parade-2026": [
      {
        "src": "/place-photos/batch-2026-11r/ChIJQZMMfVP8wogRDILOvqAQOeA/pl_7eb96bfe1d926187.jpg",
        "credit": "Evan Nichols (Virtua\u2026 via Wikimedia Commons, CC BY 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Treasure_Island_Drawbridge_-_panoramio.jpg",
        "license": "CC BY 3.0"
      }
    ],
    "sarasota-ballet-nutcracker-sarasota-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJ6_YRRRJAw4gRE5XF42pZOxo/pl_62a84bb462481d72_q.jpg",
        "credit": "Ebyabe via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Sarasota_FL_Downtown_HD_Edwards_Theatre03.jpg",
        "license": "CC BY-SA 3.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJ6_YRRRJAw4gRE5XF42pZOxo/pl_f24c6d0a4e650880_q.jpg",
        "credit": "Viva Verdi at English Wikipedia via Wikimedia Commons, Public domain",
        "href": "https://commons.wikimedia.org/wiki/File:Sarasota-Opera-House-atrium.jpg",
        "license": "Public domain"
      }
    ],
    "luminosa-jungle-island-miami-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJkWXRuBC02YgRripCIoUAN9g/pl_905e003cce98e8f4_q.jpg",
        "credit": "Pietro via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:JungleIsland-Flamingos.JPG",
        "license": "CC BY-SA 3.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJkWXRuBC02YgRripCIoUAN9g/pl_9346494329544575_q.jpg",
        "credit": "Keith Allison via Wikimedia Commons, CC BY SA 2.0",
        "href": "https://commons.wikimedia.org/wiki/File:Two_different_macaws_-Jungle_Island_-Miami-6a.jpg",
        "license": "CC BY-SA 2.0"
      }
    ],
    "holiday-history-home-tour-bok-tower-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJmToCpQ4J3YgRof6hhxcoTIM/pl_384ece7d992206bf_q.jpg",
        "credit": "Donovan Evans aka Foto Dono via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:The_Singing_Tower_at_Bok_Tower_Garden_in_Lake_Wales,_FL.jpg",
        "license": "CC BY-SA 4.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJmToCpQ4J3YgRof6hhxcoTIM/pl_d8f0d7080e765f9c_q.jpg",
        "credit": "Daderot via Wikimedia Commons, CC0",
        "href": "https://commons.wikimedia.org/wiki/File:Tour_group_-_Bok_Tower_Gardens_-_DSC02218.jpg",
        "license": "CC0"
      }
    ],
    "santa-workshop-icon-park-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-top2/ChIJw5jVAVN-54gRScNxiRF16j4/pl_3d3fe8e11fd2a067.jpg",
        "credit": "Terry Ballard from Merrick, New York, USA, CC BY 2.0, via Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:Orlando_Eye_2016_(27945217762).jpg",
        "license": "CC BY 2.0"
      },
      {
        "src": "/place-photos/batch-2026-11-16-top2/ChIJw5jVAVN-54gRScNxiRF16j4/pl_cc619c811e18765d.jpg",
        "credit": "Jeff Turner from Santa Clarita, CA, United States, CC BY 2.0, via Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:Orlando_Eye_(25911209566).jpg",
        "license": "CC BY 2.0"
      }
    ],
    "victorian-christmas-stroll-henry-b-plant-museum-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJNaDOUI_EwogRIUxGNqbJv-Q/pl_928e615520b4d4b3_q.jpg",
        "credit": "Photo Tsya 42, CC BY SA 4.0, Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:UT_Plant_Hall_Front.jpg",
        "license": "CC BY-SA 4.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJNaDOUI_EwogRIUxGNqbJv-Q/pl_745c0d3e59fd3adb_q.jpg",
        "credit": "Photo DanTD, CC BY SA 4.0, Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:HB_Plant_Hall_from_JFK_Statue.jpg",
        "license": "CC BY-SA 4.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJNaDOUI_EwogRIUxGNqbJv-Q/pl_9c28850264d23f53_q.jpg",
        "credit": "Photo Tsya 42, CC BY SA 4.0, Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:UT_Plant_Hall_Back.jpg",
        "license": "CC BY-SA 4.0"
      }
    ],
    "for-king-and-country-drummer-boy-christmas-orlando-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJVcr7Ufp654gRkJGTJZILyfc/pl_63d167a9fb73d0e4_q.jpg",
        "credit": "Photo Michael Rivera, CC BY SA 4.0, Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:Amway_Center,_Orlando_4.jpg",
        "license": "CC BY-SA 4.0"
      }
    ],
    "winter-wonderland-flamingo-gardens-davie-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJrRCdX5en2YgRJzCRjgTWb-A/pl_049b3c0e80a28de0_q.jpg",
        "credit": "Dtobias via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Flamingo-gardens.jpg",
        "license": "CC BY-SA 3.0"
      }
    ],
    "dtolive-holidays-lake-eola-2026": [
      {
        "src": "/place-photos/batch-2026-11s/ChIJu3hNU-N654gR0x0I9_3iNvc/pl_d2980adf2bfeac49.jpg",
        "credit": "Cwolfsheep at English Wikipedia via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Lakeeola_09232006_trees.jpg",
        "license": "CC BY-SA 3.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJu3hNU-N654gR0x0I9_3iNvc/pl_1ef2d1753d3c23d6_q.jpg",
        "credit": "OrlandoThings.com via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Lake-eola-park-orlando-florida.jpg",
        "license": "CC BY-SA 4.0"
      }
    ],
    "holiday-lights-brevard-zoo-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ChIJI0Ja3y4E3ogRoNdEL3xe4Ek/pl_c72d65272b4c53a3_q.jpg",
        "credit": "Rusty Clark from merritt usland FLA via Wikimedia Commons, CC BY 2.0",
        "href": "https://commons.wikimedia.org/wiki/File:Brevard_Zoo,_Viera_FL_-_Flickr_-_Rusty_Clark_(196).jpg",
        "license": "CC BY 2.0"
      }
    ],
    "dunedin-holiday-parade-old-fashioned-christmas-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/dunedin-holiday-parade-old-fashioned-christmas-2026/ev_c146efee1bf4b460.jpg",
        "credit": "Ebyabe via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Dunedin_FL_downtown01.jpg",
        "license": "CC BY SA 3.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/dunedin-holiday-parade-old-fashioned-christmas-2026/ev_3fa4554f5f4d60bd.jpg",
        "credit": "Roman Eugeniusz via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Dunedin,Florida,USA._-_panoramio_(2).jpg",
        "license": "CC BY SA 3.0"
      }
    ],
    "lwr-waterside-festival-band-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/lwr-waterside-festival-band-2026/ev_31859ee4d6851701.jpg",
        "credit": "Photo: Lakewood Ranch",
        "href": "https://lakewoodranch.com/event/sights-sounds-at-waterside-place-lakewood-ranch-wind-ensemble-and-choral-artists-of-sarasota/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
  // part 3, second pass: freely licensed Wikimedia Commons photos of the
  // exact venue for event cards at parks, theaters, inns and museums.
    "fort-walton-beach-holiday-market-and-light-up-the-night-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/fort-walton-beach-holiday-market-and-light-up-the-night-2026/ev_bc09bb9772b9f511.jpg",
        "credit": "Infrogmation of New Orleans via Wikimedia Commons, CC BY 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Fort_Walton_Landing_Latino_Fest_lawn.JPG",
        "license": "CC BY 3.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/fort-walton-beach-holiday-market-and-light-up-the-night-2026/ev_7885097c3725cdcc.jpg",
        "credit": "Infrogmation of New Orleans via Wikimedia Commons, CC BY 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Fort_Walton_Landing_Latino_Fest_4.JPG",
        "license": "CC BY 3.0"
      }
    ],
    "lights-at-lake-eola-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/lights-at-lake-eola-2026/ev_583195bceaf10ed6.jpg",
        "credit": "Visitor7 via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Frank_Sperry_Fountain.jpg",
        "license": "CC BY-SA 3.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/lights-at-lake-eola-2026/ev_39cb11c6fc009401.jpg",
        "credit": "Visitor7 via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Lake_Eola_Park-3.jpg",
        "license": "CC BY-SA 3.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/lights-at-lake-eola-2026/ev_e3b550a0b5653309.jpg",
        "credit": "Dominican via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:The_city_beautiful.jpg",
        "license": "CC BY-SA 3.0"
      }
    ],
    "coral-gables-tree-lighting-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/coral-gables-tree-lighting-2026/ev_705146f6f0d1d451.jpg",
        "credit": "Phillip Pessar from Miami, USA via Wikimedia Commons, CC BY 2.0",
        "href": "https://commons.wikimedia.org/wiki/File:Coral_Gables_City_Hall_(30475918076).jpg",
        "license": "CC BY 2.0"
      }
    ],
    "light-up-the-holidays-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/light-up-the-holidays-2026/ev_5d643fd6a500f336.jpg",
        "credit": "LeonidasB via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Cranes_Roost_Park.jpg",
        "license": "CC BY-SA 4.0"
      }
    ],
    "elc-wintergreen-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/elc-wintergreen-2026/ev_564a745e7e70cda0.jpg",
        "credit": "GreaterPonce665 via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Laura_Riding_Jackson_House_-_Side_view_of_the_house_(August_2021).jpg",
        "license": "CC BY-SA 4.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/elc-wintergreen-2026/ev_728976268ea0b1d5.jpg",
        "credit": "GreaterPonce665 via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Laura_Riding_Jackson_House_-_Broad_view_of_the_house_with_picnic_area_on_the_side_(August_2021).jpg",
        "license": "CC BY-SA 4.0"
      }
    ],
    "gasparilla-inn-12-days-of-christmas-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/gasparilla-inn-12-days-of-christmas-2026/ev_e2273ce1ebacef27.jpg",
        "credit": "Ebyabe via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Boca_Grande_FL_Gasparilla_Inn01.jpg",
        "license": "CC BY-SA 3.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/gasparilla-inn-12-days-of-christmas-2026/ev_32c6fa2eed808494.jpg",
        "credit": "Trish Hartmann from Tampa, Florida, USA via Wikimedia Commons, CC BY 2.0",
        "href": "https://commons.wikimedia.org/wiki/File:Gasparillla_Inn_at_Boca_Grande_Florida_(11370743003).jpg",
        "license": "CC BY 2.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/gasparilla-inn-12-days-of-christmas-2026/ev_946cdd972983bbfa.jpg",
        "credit": "Ebyabe via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Boca_Grande_FL_Gasparilla_Inn_bldg01.jpg",
        "license": "CC BY-SA 3.0"
      }
    ],
    "derek-hough-dance-for-the-holidays-jacksonville-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/derek-hough-dance-for-the-holidays-jacksonville-2026/ev_976e9e13d3c0fecf.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Ceiling,_Florida_Theatre.JPG",
        "license": "CC BY-SA 4.0"
      }
    ],
    "henry-plant-museum-victorian-christmas-stroll-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/henry-plant-museum-victorian-christmas-stroll-2026/ev_14bc916362873794.jpg",
        "credit": "Oleg Yunakov via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Interior_of_Henry_B._Plant_Museum_-_09.jpg",
        "license": "CC BY-SA 4.0"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/henry-plant-museum-victorian-christmas-stroll-2026/ev_5c40b2c92839a7bb.jpg",
        "credit": "Oleg Yunakov via Wikimedia Commons, CC BY SA 4.0",
        "href": "https://commons.wikimedia.org/wiki/File:Interior_of_Henry_B._Plant_Museum_-_07.jpg",
        "license": "CC BY-SA 4.0"
      }
    ],
    "glowing-gardens-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/glowing-gardens-2026/ev_22235d14641c90ba.jpg",
        "credit": "Mgreason via Wikimedia Commons, CC0",
        "href": "https://commons.wikimedia.org/wiki/File:JAGLakeRay.jpg",
        "license": "CC0"
      }
    ],
    "van-wezel-cirque-musica-holiday-wonderland-2026": [
      {
        "src": "/place-photos/christmas-2026-11-30-quality/van-wezel-cirque-musica-holiday-wonderland-2026/cm_holiday_stage.jpg",
        "credit": "Photo: Cirque Musica",
        "href": "https://www.cirquemusica.com/"
      },
      {
        "src": "/place-photos/christmas-2026-11-30-quality/van-wezel-cirque-musica-holiday-wonderland-2026/cm_holiday_acrobats.jpg",
        "credit": "Photo: Cirque Musica",
        "href": "https://www.cirquemusica.com/"
      },
      {
        "src": "/place-photos/christmas-2026-11-30-quality/van-wezel-cirque-musica-holiday-wonderland-2026/cm_holiday_clowns.jpg",
        "credit": "Photo: Cirque Musica",
        "href": "https://www.cirquemusica.com/"
      }
    ],

  // batch 2026-11-30 leftovers: Christmas cards that still had no photo after
  // the shipped allcards and nopic batches. Same files and credits as those
  // backups. A research id and its live card id share one set of files.
    "agc-christkindlmarkt-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/agc-christkindlmarkt-2026/ev_3ad5ab75f640b7e0.jpg",
        "credit": "Photo: American German Club",
        "href": "https://american-german-club-inc-t2bu.vivenushop.com/event/christkindlmarkt-sun-dec-13th-at-the-agc-2026-3i0yv5",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "alfond-inn-gingerbread-workshop-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/alfond-inn-gingerbread-workshop-2026/ev_d0a4e9b1bc1989c9.jpg",
        "credit": "Photo: The Alfond Inn",
        "href": "https://www.thealfondinn.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/alfond-inn-gingerbread-workshop-2026/ev_ec79d656eb2ac5a9.jpg",
        "credit": "Photo: The Alfond Inn",
        "href": "https://www.thealfondinn.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "alhambra-christmas-carole-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/alhambra-christmas-carole-2026/ev_f3e4a06b8a1ac072.jpg",
        "credit": "Photo: Alhambra Theatre and Dining",
        "href": "https://alhambrajax.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "art-ovation-holiday-art-mart-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/art-ovation-holiday-art-mart-2026/ev_f2ace39e8e1d7d5b.jpg",
        "credit": "Photo: Art Ovation Hotel",
        "href": "https://www.artovationhotel.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/art-ovation-holiday-art-mart-2026/ev_f0cfceb794c0579e.jpg",
        "credit": "Photo: Art Ovation Hotel",
        "href": "https://www.artovationhotel.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "ballet-vb-nutcracker-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ballet-vb-nutcracker-2026/ev_a5efa14fb6dd6899.jpg",
        "credit": "Photo: Ballet Vero Beach",
        "href": "https://balletverobeach.org/nutcracker-on-the-indian-river-2026/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "christmas-at-hobe-sound-farms-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/christmas-at-hobe-sound-farms-2026/ev_cc8da4cf493c4af8.jpg",
        "credit": "Photo: Hobe Sound Farms",
        "href": "https://hobesoundfarms.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "christmas-palace-hialeah-gardens-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/christmas-palace-hialeah-gardens-2026/ev_a025e4996495cb63.jpg",
        "credit": "Photo: The Christmas Palace",
        "href": "https://christmaspalace.com/about",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "harborwalk-santa-arrival-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/harborwalk-santa-arrival-2026/ev_c39ff8186ffe5fbd.jpg",
        "credit": "Photo: Emerald Grande at HarborWalk Village",
        "href": "https://emeraldgrandefl.com/upcoming-events/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "hotel-effie-nutcracker-afternoon-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/hotel-effie-nutcracker-afternoon-2026/ev_482cd3c834d40d47.jpg",
        "credit": "Photo: Hotel Effie",
        "href": "https://www.hoteleffie.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/hotel-effie-nutcracker-afternoon-2026/ev_5cd64438599ff09a.jpg",
        "credit": "Photo: Hotel Effie",
        "href": "https://www.hoteleffie.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "lemoyne-gingerbread-dreams-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/lemoyne-gingerbread-dreams-2026/ev_be27eb5520ae67d7.jpg",
        "credit": "Photo: LeMoyne Arts",
        "href": "https://www.lemoyne.org/holidayshow",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "margaritaville-orlando-hot-chocolate-bar-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/margaritaville-orlando-hot-chocolate-bar-2026/ev_69430c09362400b1.jpg",
        "credit": "Photo: Margaritaville Resort Orlando",
        "href": "https://www.margaritavilleresorts.com/margaritaville-resort-orlando/experiences/event-calendar/hot-chocolate-bar",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "miracle-bonita-springs-naples-coastal-kitchen-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/miracle-bonita-springs-naples-coastal-kitchen-2026/ev_b34a53960cca195b.jpg",
        "credit": "Photo: Naples Coastal Kitchen",
        "href": "https://naplescoastalkitchen.com/gallery/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/miracle-bonita-springs-naples-coastal-kitchen-2026/ev_7fbde5f8d1eaf31e.jpg",
        "credit": "Photo: Naples Coastal Kitchen",
        "href": "https://naplescoastalkitchen.com/gallery/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      },
      {
        "src": "/place-photos/batch-2026-11-23-allcards/miracle-bonita-springs-naples-coastal-kitchen-2026/ev_92c0834f57f16ab1.jpg",
        "credit": "Photo: Naples Coastal Kitchen",
        "href": "https://naplescoastalkitchen.com/gallery/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "ocala-nutcracker-oso-reilly-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/ocala-nutcracker-oso-reilly-2026/ev_84d34231387237ef.jpg",
        "credit": "Photo: Reilly Arts Center",
        "href": "https://reillyartscenter.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "riverside-avondale-luminaria-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/riverside-avondale-luminaria-2026/ev_2adc3397d1e986b0.jpg",
        "credit": "Photo: Riverside Avondale Preservation",
        "href": "https://riversideavondale.org/event/luminaria-2026/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "symphony-in-lights-gulfstream-park-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/symphony-in-lights-gulfstream-park-2026/ev_0f39b024d2c38c9b.jpg",
        "credit": "Photo: Gulfstream Park",
        "href": "https://www.gulfstreampark.com/event/entertainment%2Fsymphony-in-lights-holiday-celebration-dec-6-dec-31/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "tamiami-tap-miracle-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/tamiami-tap-miracle-2026/ev_f7aa4d0ba40115bd.jpg",
        "credit": "Photo: Tamiami Tap",
        "href": "https://tamiamitap.com/2025/10/miracle-at-the-tap/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "titusville-playhouse-hoop-holidays-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/titusville-playhouse-hoop-holidays-2026/ev_37253ed7504b26bd.jpg",
        "credit": "Photo: Titusville Playhouse",
        "href": "https://www.titusvilleplayhouse.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "whimsy-market-holiday-market-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/whimsy-market-holiday-market-2026/ev_e3461db2f9a8d962.jpg",
        "credit": "Photo: Sunsational Farms",
        "href": "https://sunsationalfarms.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "beach-home-for-the-holidays-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/beach-home-for-the-holidays-panama-city-beach-2026/ev_514fea5212790468.jpg",
        "credit": "Photo: Visit Panama City Beach",
        "href": "https://www.visitpanamacitybeach.com/events/holiday-events/beach-home-for-the-holidays/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "beach-home-for-the-holidays-panama-city-beach-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/beach-home-for-the-holidays-panama-city-beach-2026/ev_514fea5212790468.jpg",
        "credit": "Photo: Visit Panama City Beach",
        "href": "https://www.visitpanamacitybeach.com/events/holiday-events/beach-home-for-the-holidays/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "lwb-holiday-parade-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/lake-worth-beach-holiday-parade-2026/ev_af5f9e87de3b51e5.jpg",
        "credit": "Photo: City of Lake Worth Beach",
        "href": "https://lakeworthbeachfl.gov/special-events/holiday-parade",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "lake-worth-beach-holiday-parade-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/lake-worth-beach-holiday-parade-2026/ev_af5f9e87de3b51e5.jpg",
        "credit": "Photo: City of Lake Worth Beach",
        "href": "https://lakeworthbeachfl.gov/special-events/holiday-parade",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "lwb-tree-lighting-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/lake-worth-beach-holiday-tree-lighting-2026/ev_9ab500cbb7137ca3.jpg",
        "credit": "Photo: City of Lake Worth Beach",
        "href": "https://lakeworthbeachfl.gov/special-events/tree-lighting",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "lake-worth-beach-holiday-tree-lighting-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/lake-worth-beach-holiday-tree-lighting-2026/ev_9ab500cbb7137ca3.jpg",
        "credit": "Photo: City of Lake Worth Beach",
        "href": "https://lakeworthbeachfl.gov/special-events/tree-lighting",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "mount-dora-lighted-boat-parade-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/mount-dora-lighted-boat-christmas-parade-2026/ev_b7752ef99ea7654e.jpg",
        "credit": "Photo: Rusty Anchor",
        "href": "https://www.rustyanchormountdora.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "mount-dora-lighted-boat-christmas-parade-2026": [
      {
        "src": "/place-photos/batch-2026-11-23-allcards/mount-dora-lighted-boat-christmas-parade-2026/ev_b7752ef99ea7654e.jpg",
        "credit": "Photo: Rusty Anchor",
        "href": "https://www.rustyanchormountdora.com/",
        "license": "venue website photo, owner authorized Nov 23 2026 for guide picks"
      }
    ],
    "tallahassee-winter-festival-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/winter-festival-a-celebration-of-lights-music-and-the-arts-2026/ev_f8287483642ac96b.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Bloxham_Park,_Tallahassee.JPG"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/winter-festival-a-celebration-of-lights-music-and-the-arts-2026/ev_465297292d4bc5ec.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Street_Clock_next_to_Bloxham_Park.JPG"
      }
    ],
    "winter-festival-a-celebration-of-lights-music-and-the-arts-2026": [
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/winter-festival-a-celebration-of-lights-music-and-the-arts-2026/ev_f8287483642ac96b.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Bloxham_Park,_Tallahassee.JPG"
      },
      {
        "src": "/place-photos/batch-2026-11-16-nopic2/winter-festival-a-celebration-of-lights-music-and-the-arts-2026/ev_465297292d4bc5ec.jpg",
        "credit": "Michael Rivera via Wikimedia Commons, CC BY SA 3.0",
        "href": "https://commons.wikimedia.org/wiki/File:Street_Clock_next_to_Bloxham_Park.JPG"
      }
    ],
  "clematis-by-night-new-years-eve-west-palm-beach-2026": [
    {
      "src": "/place-photos/batch-2026-12-nyeguide/clematis-by-night-new-years-eve-west-palm-beach-2026/nyeg_59ccb40e4118.jpg",
      "alt": "The Sandi sand tree glowing with color during the laser light show at Centennial Square on the West Palm Beach waterfront",
      "credit": "LTreadwell",
      "href": "https://commons.wikimedia.org/wiki/File:The_Sandi_Tree_is_shown_here_as_it_changes_colors_during_the_laser_light_show.jpg",
      "license": "CC0",
      "width": 1280,
      "height": 853,
      "context": "venue"
    },
    {
      "src": "/events/nye-2026/west-palm-sandi-fountain.webp",
      "alt": "Purple lit fountain jets in West Palm Beach's Centennial Square with the Sandi tree in the background",
      "credit": "Larry Treadwell",
      "href": "https://commons.wikimedia.org/wiki/File:Centennial_Park_In_West_Palm_Beach_Florida_water_fountain_with_colored_lights_for_the_Christmas_Holidays.jpg",
      "license": "CC0 1.0 Universal",
      "width": 1280,
      "height": 900,
      "context": "venue"
    }
  ],
  "countdown-at-cascades-tallahassee-2026": [
    {
      "src": "/events/nye-2026/cascades-park-wide.webp",
      "alt": "The outdoor amphitheater and pedestrian bridge at Cascades Park in Tallahassee",
      "credit": "Michael Rivera",
      "href": "https://commons.wikimedia.org/wiki/File:Cascades_Park_(Tallahassee),_Capital_City_Amphitheater_and_East-West_Meridian_Plaza_Signature_Bridge.JPG",
      "license": "CC BY-SA 3.0",
      "width": 1280,
      "height": 960,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/countdown-at-cascades-tallahassee-2026/nyeg_21bb74fca09d.jpg",
      "alt": "The stage and lawn of the amphitheater at Cascades Park in Tallahassee",
      "credit": "Larcolt",
      "href": "https://commons.wikimedia.org/wiki/File:Capital_City_Amphitheater_at_Cascades_Park.jpeg",
      "license": "CC BY 3.0",
      "width": 1280,
      "height": 853,
      "context": "venue"
    }
  ],
  "downtown-countdown-fort-lauderdale-2026": [
    {
      "src": "/events/nye-2026/fort-lauderdale-downtown-night.webp",
      "alt": "Blue lit buildings near the Fort Lauderdale Riverwalk at night",
      "credit": "Rob Olivera",
      "href": "https://commons.wikimedia.org/wiki/File:Downtown_Fort_Lauderdale,_Florida._USA_-_near_Riverwalk_at_Night.jpg",
      "license": "CC BY 2.0",
      "width": 1280,
      "height": 960
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/downtown-countdown-fort-lauderdale-2026/nyeg_5f050af48249.jpg",
      "alt": "Esplanade Park on the New River in downtown Fort Lauderdale, next to the Downtown Countdown block",
      "credit": "Tamanoeconomico",
      "href": "https://commons.wikimedia.org/wiki/File:Esplanade_(Fort_Lauderdale,_Florida).jpg",
      "license": "CC BY-SA 4.0",
      "width": 1280,
      "height": 853,
      "context": "venue"
    }
  ],
  "downtown-nye-celebration-fort-myers-2026": [
    {
      "src": "/place-photos/batch-2026-12-nyeguide/downtown-nye-celebration-fort-myers-2026/nyeg_0c8de3ae4d62.jpg",
      "alt": "The glowing ball raised on a crane as fireworks burst over the River District in downtown Fort Myers on New Year's Eve",
      "credit": "Photo: Fort Myers River District Alliance",
      "href": "https://www.myriverdistrict.com/event/downtown-nye-celebration-2/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/downtown-nye-celebration-fort-myers-2026/nyeg_316e11c973e2.jpg",
      "alt": "Lantern light patterns on the colonnade of the Sidney and Berne Davis Art Center in the Fort Myers River District at night",
      "credit": "Photo: Fort Myers River District Alliance",
      "href": "https://www.myriverdistrict.com/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853,
      "context": "venue"
    }
  ],
  "jacksonville-new-year-s-eve-fireworks-2026": [
    {
      "src": "/place-photos/batch-2026-12-nyeguide/jacksonville-new-year-s-eve-fireworks-2026/nyeg_c5d7f6ce0a74.jpg",
      "alt": "Pink fireworks over the blue lit Main Street Bridge and the downtown Jacksonville skyline on the St. Johns River",
      "credit": "Photo: Visit Jacksonville",
      "href": "https://www.visitjacksonville.com/events/annual/new-years/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1200,
      "height": 630
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/jacksonville-new-year-s-eve-fireworks-2026/nyeg_e84df351ee08.jpg",
      "alt": "The downtown Jacksonville skyline and the St. Johns River riverfront where the fireworks launch",
      "credit": "Photo: Visit Jacksonville",
      "href": "https://www.visitjacksonville.com/events/annual/new-years/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/jacksonville-new-year-s-eve-fireworks-2026/nyeg_1a0188d5d222.jpg",
      "alt": "The Jacksonville skyline at dusk seen across the St. Johns River",
      "credit": "Photo: Visit Jacksonville",
      "href": "https://www.visitjacksonville.com/events/annual/new-years/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853,
      "context": "venue"
    }
  ],
  "key-west-red-shoe-drop-2026": [
    {
      "src": "/place-photos/batch-2026-12-nyeguide/key-west-red-shoe-drop-2026/nyeg_05f35efadf2b.jpg",
      "alt": "Drag queen Sushi waving from the giant red high heel shoe on the Bourbon St. Pub balcony on Duval Street",
      "credit": "Photo: Key West Art & Historical Society",
      "href": "https://www.kwahs.org/celebrate-25-years-of-sushis-new-years-eve-drop-at-the-key-west-museum-of-art-history/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/key-west-red-shoe-drop-2026/nyeg_c4708b454e1a.jpg",
      "alt": "Thousands of revelers packing Duval Street under the lit Bourbon St. Pub balcony at the midnight Red Shoe Drop",
      "credit": "Photo: Florida Keys & Key West",
      "href": "https://visitfloridakeys.com/plan-your-trip/plan-book/events/red-shoe-drop",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1000,
      "height": 621
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/key-west-red-shoe-drop-2026/nyeg_632f9c3978fa.jpg",
      "alt": "A drag queen in a blue gown waving from the red shoe as it hangs over the Duval Street crowd",
      "credit": "Photo: Florida Keys & Key West",
      "href": "https://visitfloridakeys.com/plan-your-trip/plan-book/events/red-shoe-drop",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1000,
      "height": 667
    }
  ],
  "nye-fireworks-on-treasure-island-2026": [
    {
      "src": "/place-photos/batch-2026-12-nyeguide/nye-fireworks-on-treasure-island-2026/nyeg_b73486547b98.jpg",
      "alt": "A pirate ship silhouetted against the sunset off Treasure Island Beach",
      "credit": "Photo: City of Treasure Island",
      "href": "https://www.mytreasureisland.org/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/nye-fireworks-on-treasure-island-2026/nyeg_b53f28ff0920.jpg",
      "alt": "The wooden beach walkway over the dunes onto Treasure Island Beach",
      "credit": "Photo: City of Treasure Island",
      "href": "https://www.mytreasureisland.org/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853,
      "context": "venue"
    }
  ],
  "nye-on-the-pier-st-petersburg-2026": [
    {
      "src": "/place-photos/batch-2026-12-nyeguide/nye-on-the-pier-st-petersburg-2026/nyeg_8b33893ab8ab.jpg",
      "alt": "Fireworks over the crowd and the lit main stage at NYE on the Pier in St. Petersburg",
      "credit": "Photo: St. Pete Pier",
      "href": "https://stpetepier.org/signature-event/nye-on-the-pier/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/nye-on-the-pier-st-petersburg-2026/nyeg_ff1eb24c6a97.jpg",
      "alt": "A red firework bursting over people watching from the St. Pete Pier on New Year's Eve",
      "credit": "Photo: St. Pete Pier",
      "href": "https://stpetepier.org/signature-event/nye-on-the-pier/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/nye-on-the-pier-st-petersburg-2026/nyeg_f664e2ec13f8.jpg",
      "alt": "The St. Pete Pier stretching into Tampa Bay at sunset",
      "credit": "Photo: St. Pete Pier",
      "href": "https://stpetepier.org/signature-event/nye-on-the-pier/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/nye-on-the-pier-st-petersburg-2026/nyeg_aacff8f11613.jpg",
      "alt": "Walkers on the St. Pete Pier promenade in golden evening light",
      "credit": "Photo: St. Pete Pier",
      "href": "https://stpetepier.org/signature-event/nye-on-the-pier/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853,
      "context": "venue"
    }
  ],
  "nye-tangerine-ball-drop-2026": [
    {
      "src": "/place-photos/batch-2026-12-nyeguide/nye-tangerine-ball-drop-2026/nyeg_f648cf95dc9d.jpg",
      "alt": "The glowing tangerine resting on hay bales as the crowd fills the downtown Brooksville intersection on New Year's Eve",
      "credit": "Photo: Hernando Sun",
      "href": "https://www.hernandosun.com/2025/01/08/revived-tangerine-drop-a-sweet-success/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/nye-tangerine-ball-drop-2026/nyeg_6caa2cb43921.jpg",
      "alt": "Sparkler fountains around the giant glowing tangerine in downtown Brooksville",
      "credit": "Photo: Hernando Sun",
      "href": "https://www.hernandosun.com/2026/01/09/tangerine-ball-drop-signals-resolve-in-year-ahead/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1000,
      "height": 667
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/nye-tangerine-ball-drop-2026/nyeg_54a2c5c70c0a.jpg",
      "alt": "Confetti raining down around the lit tangerine at the midnight drop in Brooksville",
      "credit": "Photo: Hernando Sun",
      "href": "https://www.hernandosun.com/2025/01/08/revived-tangerine-drop-a-sweet-success/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853
    }
  ],
  "pensacola-beach-new-years-eve-fireworks-2026": [
    {
      "src": "/place-photos/batch-2026-12-nyeguide/pensacola-beach-new-years-eve-fireworks-2026/nyeg_fc81b78043fc.jpg",
      "alt": "The Pensacola Beach Gulf Pier lit up at night over the Gulf",
      "credit": "Endosidney",
      "href": "https://commons.wikimedia.org/wiki/File:Pensacola_Beach%27s_Gulf_Pier_at_night.jpg",
      "license": "CC BY 2.0",
      "width": 1280,
      "height": 853,
      "context": "venue"
    },
    {
      "src": "/events/nye-2026/pensacola-sound.webp",
      "alt": "Orange sunset over the waterfront at Pensacola Beach",
      "credit": "Ed Schipul",
      "href": "https://commons.wikimedia.org/wiki/File:Pensacola_Beach,_FL_Sunset_2013.jpg",
      "license": "CC BY 2.0",
      "width": 1280,
      "height": 720
    }
  ],
  "rocking-new-year-2027-at-sunset-walk-2026": [
    {
      "src": "/events/nye-2026/rocking-new-year-2027-at-sunset-walk-2026-1.jpg",
      "alt": "Laser beams and fireworks lighting the night sky over the crowd at the Promenade at Sunset Walk New Year's Eve party",
      "credit": "Photo: Promenade at Sunset Walk",
      "href": "https://sunsetwalk.com/events/rocking-new-year/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1045,
      "height": 697
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/rocking-new-year-2027-at-sunset-walk-2026/nyeg_672a0851c5ea.jpg",
      "alt": "Dancers and a crowd under string lights at a night party on the Promenade at Sunset Walk",
      "credit": "Photo: Promenade at Sunset Walk",
      "href": "https://sunsetwalk.com/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1234,
      "height": 823,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/rocking-new-year-2027-at-sunset-walk-2026/nyeg_416b838dcde3.jpg",
      "alt": "A live band playing the Promenade Plaza stage at Sunset Walk in Kissimmee",
      "credit": "Photo: Promenade at Sunset Walk",
      "href": "https://sunsetwalk.com/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1234,
      "height": 823,
      "context": "venue"
    }
  ],
  "shrimp-drop-fernandina-beach-nye-2026": [
    {
      "src": "/place-photos/batch-2026-12-nyeguide/shrimp-drop-fernandina-beach-nye-2026/nyeg_dabe471df4f0.jpg",
      "alt": "The giant lit shrimp hanging over the downtown Fernandina Beach waterfront at the New Year's Eve Shrimp Drop",
      "credit": "Photo: Fernandina Beach News-Leader",
      "href": "https://www.fbnewsleader.com/local-newsletter/nye-shrimp-drop-rings-2024",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853
    },
    {
      "src": "/place-photos/batch-2026-12-nyeguide/shrimp-drop-fernandina-beach-nye-2026/nyeg_20eb542a4adb.jpg",
      "alt": "Fireworks over the Fernandina Harbor Marina and the Amelia River after the Shrimp Drop",
      "credit": "Photo: Fernandina Beach News-Leader",
      "href": "https://www.fbnewsleader.com/local-newsletter/nye-shrimp-drop-rings-2024",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853
    }
  ],
  "sunset-to-sparkle-clearwater-beach-new-year-s-eve-celebration-2026": [
    {
      "src": "/events/nye-2026/clearwater-pier-60-sunset.webp",
      "alt": "Clearwater Beach at sunset with Pier 60 extending into the Gulf",
      "credit": "ajay_suresh",
      "href": "https://commons.wikimedia.org/wiki/File:Clearwater_Beach_(54357452307).jpg",
      "license": "CC BY 2.0",
      "width": 1280,
      "height": 720,
      "context": "venue"
    }
  ],
  "celebration-of-lights-concourse-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/celebration-of-lights-concourse-2026/ev_c582f6d2c6da18bc.jpg",
      "credit": "Photo: Celebration of Lights",
      "href": "https://celebrationoflightsfl.com/gallery/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics/celebration-of-lights-concourse-2026/ev_57800acf2299540a.jpg",
      "credit": "Photo: Celebration of Lights",
      "href": "https://celebrationoflightsfl.com/gallery/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "christmas-in-cortez-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/christmas-in-cortez-2026/ev_beb43aa390e5b7bc.jpg",
      "credit": "Photo: Florida Maritime Museum",
      "href": "https://www.floridamaritimemuseum.org/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "christmas-at-dinosaur-world-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/christmas-at-dinosaur-world-2026/ev_ae1860fe68307d47.jpg",
      "credit": "Photo: Dinosaur World",
      "href": "https://dinosaurworld.com/florida/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics/christmas-at-dinosaur-world-2026/ev_ef8d78022e27fa88.jpg",
      "credit": "Photo: Dinosaur World",
      "href": "https://dinosaurworld.com/florida/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "cocos-naughty-village-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/cocos-naughty-village-2026/ev_4aa735d9262a6f3a.jpg",
      "credit": "Photo: Coco's Crush Bar",
      "href": "https://www.cocoscrushbar.com/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "fst-deck-the-halls-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/fst-deck-the-halls-2026/ev_fcf7483c41e47682.jpg",
      "credit": "Photo: Florida Studio Theatre",
      "href": "https://www.floridastudiotheatre.org/events-and-tickets/childrens-theatre-2026-27/deck-the-halls",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "santas-cove-morgans-cove-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/santas-cove-morgans-cove-2026/ev_49f25eb125bcc082.jpg",
      "credit": "Photo: Morgan's Cove",
      "href": "https://www.morganscovetampa.com/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1080,
      "height": 720,
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics/santas-cove-morgans-cove-2026/ev_10ec658504ee856a.jpg",
      "credit": "Photo: Morgan's Cove",
      "href": "https://www.morganscovetampa.com/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1080,
      "height": 720,
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics/santas-cove-morgans-cove-2026/ev_0e1face7d7d47496.jpg",
      "credit": "Photo: Morgan's Cove",
      "href": "https://www.morganscovetampa.com/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1080,
      "height": 720,
      "context": "venue"
    }
  ],
  "wob-brandon-christmas-pop-up-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/wob-brandon-christmas-pop-up-2026/ev_3f33e0ddea1711e3.jpg",
      "credit": "Photo: World of Beer Brandon",
      "href": "https://worldofbeer.com/brandon/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "winterwonder-stpete-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/winterwonder-stpete-2026/ev_e10a187a2c550570.jpg",
      "credit": "Photo: John O'Neill (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Williams_Park_St._Petersburg_Florida_Amphitheater.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics/winterwonder-stpete-2026/ev_84eedb9552bf63c3.jpg",
      "credit": "Photo: John O'Neill (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Williams_Park_St._Petersburg_Florida_Southeast_Corner.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "safety-harbor-holiday-arts-crafts-show-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/safety-harbor-holiday-arts-crafts-show-2026/ev_22b66374e22a8a15.jpg",
      "credit": "Photo: Roman Eugeniusz (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Safety_Harbor,Florida,USA._-_panoramio_(22).jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "safety-harbor-holiday-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/safety-harbor-holiday-arts-crafts-show-2026/ev_22b66374e22a8a15.jpg",
      "credit": "Photo: Roman Eugeniusz (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Safety_Harbor,Florida,USA._-_panoramio_(22).jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "blue-acres-christmas-tree-farm-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/blue-acres-christmas-tree-farm-2026/ev_564f46c22a866aa2.jpg",
      "credit": "Photo: Blue Acres Christmas Tree Farm",
      "href": "https://blueacreschristmastreefarm.com/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1080,
      "height": 720,
      "context": "venue"
    }
  ],
  "mi-cafecito-navideno-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics/mi-cafecito-navideno-2026/ev_e5271576e7119013.jpg",
      "credit": "Photo: Visit Tampa Bay",
      "href": "https://www.visittampabay.com/tampa-events/details/navide%C3%B1o-at-mi-cafecito/103311/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  //
  // batch-2026-12-05-xmas-maps5 (part 8): Google Maps visitor photos of the exact venue for
  // Christmas cards that had no photo. Credited "Photo: <uploader> via Google Maps" (or
  // "a Google Maps visitor"), linked to the Maps listing search. Owner directed Dec 4 2026.
  // Holiday or night shots lead where they exist. Shots that are not of the event are marked
  // context venue. Every file checked by eye, no overlays, none upscaled.
  //
  "oakland-park-holiday-village-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/oakland-park-holiday-village-2026/ev_b88fe9f4ec6e3397.jpg",
      "credit": "Photo: Marlo Gentner-schlangen via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Jaco+Pastorius+Park+Oakland+Park+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/oakland-park-holiday-village-2026/ev_804d4cf57df0b7f2.jpg",
      "credit": "Photo: Harrison C. Davies via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Jaco+Pastorius+Park+Oakland+Park+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/oakland-park-holiday-village-2026/ev_6b6e7e70ff22a399.jpg",
      "credit": "Photo: George Vargas via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Jaco+Pastorius+Park+Oakland+Park+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "pembroke-pines-snowfest-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/pembroke-pines-snowfest-2026/ev_f17b4b86327d5d5b.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Charles+F.+Dodge+City+Center+Pembroke+Pines+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/pembroke-pines-snowfest-2026/ev_fbe7e00f18283080.jpg",
      "credit": "Photo: Alex Worrell via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Charles+F.+Dodge+City+Center+Pembroke+Pines+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "plantation-baptist-christmas-lights-acres-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/plantation-baptist-christmas-lights-acres-2026/ev_660ea4237469ec17.jpg",
      "credit": "Photo: Juan Barbosa via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=11700+NW+28th+Ct+Plantation+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/plantation-baptist-christmas-lights-acres-2026/ev_38e97b01e735c263.jpg",
      "credit": "Photo: Neni Millan via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=11700+NW+28th+Ct+Plantation+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/plantation-baptist-christmas-lights-acres-2026/ev_d3e3f8ab8f9ea51b.jpg",
      "credit": "Photo: Juan Carlos Robledo via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=11700+NW+28th+Ct+Plantation+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/plantation-baptist-christmas-lights-acres-2026/ev_21c45312f4798a30.jpg",
      "credit": "Photo: Ruben Nunez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=11700+NW+28th+Ct+Plantation+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "plantation-walk-holiday-nights-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/plantation-walk-holiday-nights-2026/ev_01e5901babee9170.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Plantation+Walk+Plaza+Plantation+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/plantation-walk-holiday-nights-2026/ev_eacbee9e00181416.jpg",
      "credit": "Photo: Dale Thompson via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Plantation+Walk+Plaza+Plantation+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "bbmann-nutcracker-magical-christmas-ballet-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/bbmann-nutcracker-magical-christmas-ballet-2026/ev_eedb96671e0ff9e8.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Barbara+B.+Mann+Performing+Arts+Hall+at+FSW+Fort+Myers+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/bbmann-nutcracker-magical-christmas-ballet-2026/ev_f17ec1ef53b3bf24.jpg",
      "credit": "Photo: Alfonso Nova via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Barbara+B.+Mann+Performing+Arts+Hall+at+FSW+Fort+Myers+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/bbmann-nutcracker-magical-christmas-ballet-2026/ev_79794ab52da3c53b.jpg",
      "credit": "Photo: Alfonso Nova via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Barbara+B.+Mann+Performing+Arts+Hall+at+FSW+Fort+Myers+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "kenny-g-miracles-holiday-and-hits-tour-fort-myers-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/kenny-g-miracles-holiday-and-hits-tour-fort-myers-2026/ev_8ddc0e894c8cb3e2.jpg",
      "credit": "Photo: Norman R. Chant Jr. via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Barbara+B.+Mann+Performing+Arts+Hall+at+FSW+Fort+Myers+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/kenny-g-miracles-holiday-and-hits-tour-fort-myers-2026/ev_3cc0af26976164f1.jpg",
      "credit": "Photo: Marc Kornfield via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Barbara+B.+Mann+Performing+Arts+Hall+at+FSW+Fort+Myers+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "bonita-christmas-eve-candlelight-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/bonita-christmas-eve-candlelight-2026/ev_fdfb7cc3c93dff97.jpg",
      "credit": "Photo: Danys Rodríguez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Riverside+Park+Bonita+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/bonita-christmas-eve-candlelight-2026/ev_613eebb0542d071d.jpg",
      "credit": "Photo: Michele Olsen via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Riverside+Park+Bonita+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/bonita-christmas-eve-candlelight-2026/ev_2c4d8811ca232fcd.jpg",
      "credit": "Photo: Catherine Bishop Raitto via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Riverside+Park+Bonita+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/bonita-christmas-eve-candlelight-2026/ev_e897b1d7b6b2f056.jpg",
      "credit": "Photo: Tony Perez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Riverside+Park+Bonita+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "cape-coral-holiday-lighting-ceremony-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/cape-coral-holiday-lighting-ceremony-2026/ev_0281384ee4bd0530.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Cultural+Park+Theatre+Cape+Coral+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/cape-coral-holiday-lighting-ceremony-2026/ev_a7779910cf470a36.jpg",
      "credit": "Photo: Goldrif Justinian via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Cultural+Park+Theatre+Cape+Coral+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "cultural-park-theatre-holiday-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/cultural-park-theatre-holiday-lighting-2026/ev_d3e11b6b92f98f8f.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Cultural+Park+Theatre+Cape+Coral+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/cultural-park-theatre-holiday-lighting-2026/ev_964eb13c205cf6d3.jpg",
      "credit": "Photo: Mike Meehan via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Cultural+Park+Theatre+Cape+Coral+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "deck-the-tower-tree-lighting-fort-myers-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/deck-the-tower-tree-lighting-fort-myers-2026/ev_e1ab66c34ee280e9.jpg",
      "credit": "Photo: Deneb Perez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Bell+Tower+Shops+Center+Court+Fort+Myers+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/deck-the-tower-tree-lighting-fort-myers-2026/ev_72c4cadc205337e5.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Bell+Tower+Shops+Center+Court+Fort+Myers+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/deck-the-tower-tree-lighting-fort-myers-2026/ev_70bcfd9c5bf3599b.jpg",
      "credit": "Photo: Joe Messina via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Bell+Tower+Shops+Center+Court+Fort+Myers+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "firehouse-theatre-doublewide-texas-christmas-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/firehouse-theatre-doublewide-texas-christmas-2026/ev_4fffb92ce29ac15b.jpg",
      "credit": "Photo: Don Browne via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Firehouse+Community+Theatre+LaBelle+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "fishermens-village-holiday-festival-of-lights-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/fishermens-village-holiday-festival-of-lights-2026/ev_0c76637e40f9f620.jpg",
      "credit": "Photo: Heino Puidak via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Fishermen%27s+Village+Punta+Gorda+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/fishermens-village-holiday-festival-of-lights-2026/ev_5a914eed0f1616be.jpg",
      "credit": "Photo: Wilfrido Matamoros via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Fishermen%27s+Village+Punta+Gorda+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/fishermens-village-holiday-festival-of-lights-2026/ev_95f8049e67dbebbb.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Fishermen%27s+Village+Punta+Gorda+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/fishermens-village-holiday-festival-of-lights-2026/ev_b16f1a8ce4302e66.jpg",
      "credit": "Photo: Melissa Jones via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Fishermen%27s+Village+Punta+Gorda+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "a-night-before-christmas-bradenton-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/a-night-before-christmas-bradenton-2026/ev_59b1a5dc4b8d001b.jpg",
      "credit": "Photo: Trina M via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=G.T.+Bray+Park+Bradenton+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/a-night-before-christmas-bradenton-2026/ev_d34b5bbcaa5e07e5.jpg",
      "credit": "Photo: fortcpt via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=G.T.+Bray+Park+Bradenton+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/a-night-before-christmas-bradenton-2026/ev_bf96771e5ef1b2f1.jpg",
      "credit": "Photo: Derik Michael via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=G.T.+Bray+Park+Bradenton+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "bradenton-holiday-lights-festival-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/bradenton-holiday-lights-festival-2026/ev_6234840412517e0f.jpg",
      "credit": "Photo: Chedly milo via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Freedom+Factory+Bradenton+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/bradenton-holiday-lights-festival-2026/ev_b11433a0afcc7382.jpg",
      "credit": "Photo: K Wreckless via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Freedom+Factory+Bradenton+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/bradenton-holiday-lights-festival-2026/ev_21bd055cb0a0ba66.jpg",
      "credit": "Photo: Noah Allshouse via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Freedom+Factory+Bradenton+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "manatee-pac-ibf-nutcracker-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/manatee-pac-ibf-nutcracker-2026/ev_902fe05b9858291c.jpg",
      "credit": "Photo: Bill Waller via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Manatee+Performing+Arts+Center+Bradenton+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/manatee-pac-ibf-nutcracker-2026/ev_b8ce6c1e87b906b3.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Manatee+Performing+Arts+Center+Bradenton+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/manatee-pac-ibf-nutcracker-2026/ev_aa7f17d633a13b99.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Manatee+Performing+Arts+Center+Bradenton+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "roberts-christmas-wonderland-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/roberts-christmas-wonderland-2026/ev_86d5ee87e5435f14.jpg",
      "credit": "Photo: Janine Paradiso via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Robert%27s+Christmas+Wonderland+Clearwater+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/roberts-christmas-wonderland-2026/ev_d4b418b6241c2737.jpg",
      "credit": "Photo: Damon James Hendley via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Robert%27s+Christmas+Wonderland+Clearwater+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/roberts-christmas-wonderland-2026/ev_54369d3da486aa0f.jpg",
      "credit": "Photo: Christina Carlson via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Robert%27s+Christmas+Wonderland+Clearwater+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/roberts-christmas-wonderland-2026/ev_6c3209e0a0595312.jpg",
      "credit": "Photo: Melody Clayton via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Robert%27s+Christmas+Wonderland+Clearwater+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "sarasota-art-museum-barker-holiday-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/sarasota-art-museum-barker-holiday-2026/ev_38eff11d52203f20.jpg",
      "credit": "Photo: Sarasota Art Museum",
      "href": "https://www.google.com/maps/search/?api=1&query=Sarasota+Art+Museum+Sarasota+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/sarasota-art-museum-barker-holiday-2026/ev_eb2448db525d9a76.jpg",
      "credit": "Photo: Todd Parker MA, MS via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Sarasota+Art+Museum+Sarasota+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/sarasota-art-museum-barker-holiday-2026/ev_71977dd41dd4ad75.jpg",
      "credit": "Photo: LMR via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Sarasota+Art+Museum+Sarasota+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/sarasota-art-museum-barker-holiday-2026/ev_ea58d632b7a3e839.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Sarasota+Art+Museum+Sarasota+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "sarasota-orchestra-happy-holley-days-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/sarasota-orchestra-happy-holley-days-2026/ev_bd7fa62091c9813c.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Holley+Hall+Beatrice+Friedman+Symphony+Center+Sarasota+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/sarasota-orchestra-happy-holley-days-2026/ev_c8301c52dd78ae47.jpg",
      "credit": "Photo: Aaron Peterson via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Holley+Hall+Beatrice+Friedman+Symphony+Center+Sarasota+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/sarasota-orchestra-happy-holley-days-2026/ev_350cfeee8d84f2db.jpg",
      "credit": "Photo: Irene Eng via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Holley+Hall+Beatrice+Friedman+Symphony+Center+Sarasota+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "boyd-hill-smores-with-santa-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/boyd-hill-smores-with-santa-2026/ev_58393071041651b2.jpg",
      "credit": "Photo: Nathan Weiler via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Boyd+Hill+Nature+Preserve+St.+Petersburg+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/boyd-hill-smores-with-santa-2026/ev_e08ad0631c2bed59.jpg",
      "credit": "Photo: Robert J. McInerney via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Boyd+Hill+Nature+Preserve+St.+Petersburg+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/boyd-hill-smores-with-santa-2026/ev_3232f40d117e40b8.jpg",
      "credit": "Photo: James Hessler via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Boyd+Hill+Nature+Preserve+St.+Petersburg+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "carrollwood-holiday-village-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/carrollwood-holiday-village-2026/ev_2a13af3bab4a27dd.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Park+at+Carrollwood+Cultural+Center+Tampa+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/carrollwood-holiday-village-2026/ev_eb520252bcc5a2ba.jpg",
      "credit": "Photo: Nichole Nguyen via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Park+at+Carrollwood+Cultural+Center+Tampa+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/carrollwood-holiday-village-2026/ev_b56c9556648f45b2.jpg",
      "credit": "Photo: Haroon Tampa FL via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Park+at+Carrollwood+Cultural+Center+Tampa+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "hillsborough-river-holiday-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/hillsborough-river-holiday-boat-parade-2026/ev_3236da842659038b.jpg",
      "credit": "Photo: Mahantesh Paramaj via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lowry+Park+Boat+Ramp+Tampa+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/hillsborough-river-holiday-boat-parade-2026/ev_07f659f683f98899.jpg",
      "credit": "Photo: Allie C via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lowry+Park+Boat+Ramp+Tampa+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "madeira-beach-merry-beach-market-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/madeira-beach-merry-beach-market-2026/ev_94f34fa4f215c237.jpg",
      "credit": "Photo: Kurt Lindstrom via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=R.O.C.+Park+Madeira+Beach+Recreational+Complex+Madeira+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/madeira-beach-merry-beach-market-2026/ev_770c5d8e573b6aff.jpg",
      "credit": "Photo: Ana Barajas via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=R.O.C.+Park+Madeira+Beach+Recreational+Complex+Madeira+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/madeira-beach-merry-beach-market-2026/ev_d0a90c4d28826a32.jpg",
      "credit": "Photo: Kellie “Dee Dee” via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=R.O.C.+Park+Madeira+Beach+Recreational+Complex+Madeira+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps5/madeira-beach-merry-beach-market-2026/ev_f61363a313278205.jpg",
      "credit": "Photo: IMR via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=R.O.C.+Park+Madeira+Beach+Recreational+Complex+Madeira+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
});
