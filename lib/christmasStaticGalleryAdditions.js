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
        "src": "/events/christmas/selby-lights-in-bloom-2026.jpg",
        "credit": "Kimberli Mäkäräinen, CC BY-SA 4.0, via Wikimedia Commons",
        "href": "https://commons.wikimedia.org/wiki/File:Marie_Selby_Botanical_Gardens_12DEC2024.jpg",
        "license": "CC BY-SA 4.0",
        "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
        "author": "Kimberli Mäkäräinen",
        "photo_year": 2024,
        "subject": "event",
        "alt": "The banyan walk at Marie Selby Botanical Gardens lit in blue for Lights in Bloom"
      },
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
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/clematis-by-night-new-years-eve-west-palm-beach-2026/gm_7f0d23f0ed84284b.jpg",
      "alt": "Palm trees wrapped in lights glowing at night in Centennial Square on the West Palm Beach waterfront",
      "credit": "Photo: imtiaz parvez via Google Maps",
      "href": "https://www.google.com/maps/place/Nancy+M.+Graham+Centennial+Square",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 960,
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
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/countdown-at-cascades-tallahassee-2026/gm_6433189721fb3023.jpg",
      "alt": "The East West Meridian sculpture and plaza at Cascades Park in Tallahassee",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/place/Cascades+Park",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1177,
      "height": 883,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/countdown-at-cascades-tallahassee-2026/gm_214e6503118b41ae.jpg",
      "alt": "The pond and red plantings at Cascades Park with the city and park buildings behind",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/place/Cascades+Park",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1177,
      "height": 883,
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
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/downtown-countdown-fort-lauderdale-2026/gm_f17e00bf3de65f18.jpg",
      "alt": "The New River lined with palms and boats seen from Esplanade Park in downtown Fort Lauderdale",
      "credit": "Photo: roger hale via Google Maps",
      "href": "https://www.google.com/maps/place/Esplanade+Park",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1177,
      "height": 883,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/downtown-countdown-fort-lauderdale-2026/gm_9a33fe439205798d.jpg",
      "alt": "The brick walk and gazebo at Esplanade Park in downtown Fort Lauderdale",
      "credit": "Photo: Chris Sousa via Google Maps",
      "href": "https://www.google.com/maps/place/Esplanade+Park",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1177,
      "height": 883,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/downtown-countdown-fort-lauderdale-2026/gm_ea9f84a4b1344859.jpg",
      "alt": "The sailor statue plaza at Esplanade Park in downtown Fort Lauderdale",
      "credit": "Photo: Mark O via Google Maps",
      "href": "https://www.google.com/maps/place/Esplanade+Park",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1082,
      "height": 721,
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
      "src": "/place-photos/batch-2026-12-05-w53-nye/nye-fireworks-on-treasure-island-2026/gm_c74b8062221d7959.jpg",
      "alt": "Aerial view of the turquoise Gulf and white sand at Treasure Island Beach",
      "credit": "Photo: Treasure Island Beach",
      "href": "https://www.google.com/maps/place/Treasure+Island+Beach",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 853,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/nye-fireworks-on-treasure-island-2026/gm_7de5f8532dff638e.jpg",
      "alt": "Sunset over the Gulf reflected on the wet sand at Treasure Island Beach",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/place/Treasure+Island+Beach",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 960,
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
      "src": "/place-photos/batch-2026-12-05-w53-nye/pensacola-beach-new-years-eve-fireworks-2026/gm_126206d6a5527490.jpg",
      "alt": "The Pensacola Beach Gulf Pier stretching into the surf under a blue sky",
      "credit": "Photo: Andrei D'Angelis via Google Maps",
      "href": "https://www.google.com/maps/place/Pensacola+Beach+Gulf+Pier",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 960,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/pensacola-beach-new-years-eve-fireworks-2026/gm_7c4019e05d59d414.jpg",
      "alt": "The wooden walkway on the Gulf Pier at Pensacola Beach",
      "credit": "Photo: St. Louis Guide via Google Maps",
      "href": "https://www.google.com/maps/place/Pensacola+Beach+Gulf+Pier",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 960,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/pensacola-beach-new-years-eve-fireworks-2026/gm_30250e9bb7cd8439.jpg",
      "alt": "Looking from the Gulf Pier over the beach and turquoise water at Pensacola Beach",
      "credit": "Photo: Paul Mechlinski via Google Maps",
      "href": "https://www.google.com/maps/place/Pensacola+Beach+Gulf+Pier",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 960,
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
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/sunset-to-sparkle-clearwater-beach-new-year-s-eve-celebration-2026/gm_43ea69418a394e2f.jpg",
      "alt": "The Pier 60 entrance arch and palms on Clearwater Beach",
      "credit": "Photo: Genny Morera via Google Maps",
      "href": "https://www.google.com/maps/place/Pier+60+Park",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 960,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/sunset-to-sparkle-clearwater-beach-new-year-s-eve-celebration-2026/gm_f5f355f334d18c88.jpg",
      "alt": "Clearwater Beach with its white sand, turquoise water and hotel skyline",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/place/Pier+60+Park",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 960,
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-w53-nye/sunset-to-sparkle-clearwater-beach-new-year-s-eve-celebration-2026/gm_3dfec05a90592deb.jpg",
      "alt": "The Pier 60 boardwalk reaching out over the water at Clearwater Beach",
      "credit": "Photo: Istvan Jacso via Google Maps",
      "href": "https://www.google.com/maps/place/Pier+60+Park",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1280,
      "height": 960,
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
  // batch 2026-12-xmas-p3 (added 2026-12-05): Christmas cards on the Palm Beach and
  // Treasure Coast, Jacksonville and St. Augustine, Daytona and Space Coast,
  // Panhandle and North Florida region pages that showed no photo or only a Google
  // venue shot. Organizer, city and tourism board photos (owner directed Dec 4 2026)
  // and Wikimedia Commons or Flickr photos (CC licensed or public domain, credited
  // to each author). Venue photos are marked context "venue". Listings at the same
  // venue (Florida Theatre, Kravis Center, Olustee Park) share photos. Every file is
  // 1280x853 JPEG or smaller at native size, checked by eye, no overlays or logos.
  "whiteys-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/whiteys-boat-parade-2026/ev_cf49c086f2084ad1.jpg",
      "credit": "Photo: Explore Clay County",
      "href": "https://exploreclay.com/event/whiteys-2026-christmas-boat-parade/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "palm-valley-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/palm-valley-boat-parade-2026/ev_e5a81b6a684d85de.jpg",
      "credit": "Photo: Florida's Historic Coast",
      "href": "https://www.floridashistoriccoast.com/events/palm-valley-boat-parade/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1080,
      "height": 720
    }
  ],
  "pensacola-christmas-market-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/pensacola-christmas-market-2026/ev_c149fcfc9ea62c7b.jpg",
      "credit": "Photo: Pensacola Christmas Market",
      "href": "https://pensacolachristmasmarket.com/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 945,
      "height": 630
    }
  ],
  "sebastian-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/sebastian-christmas-parade-2026/ev_7d1aa9e0aaed39e7.jpg",
      "credit": "Photo: City of Sebastian",
      "href": "https://app.seemylegacy.com/community/1187/campaign/11072",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/sebastian-christmas-parade-2026/ev_ab69f5b6d1cd62ed.jpg",
      "credit": "Photo: City of Sebastian",
      "href": "https://app.seemylegacy.com/community/1187/campaign/11072",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "st-lucie-county-fair-festival-of-lights-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/st-lucie-county-fair-festival-of-lights-2026/ev_0cd6352c64e3cd42.jpg",
      "credit": "Photo: St. Lucie County Fair",
      "href": "https://www.stluciecountyfair.org/festival-of-lights",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/st-lucie-county-fair-festival-of-lights-2026/ev_0762c3c237faa3bc.jpg",
      "credit": "Photo: St. Lucie County Fair",
      "href": "https://www.stluciecountyfair.org/festival-of-lights",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1011,
      "height": 674
    }
  ],
  "st-augustine-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/st-augustine-christmas-parade-2026/ev_10aefb535d54c640.jpg",
      "credit": "Photo: Visit St. Augustine",
      "href": "https://www.visitstaugustine.com/event/christmas-parade",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1260,
      "height": 840
    }
  ],
  "communitynutcracker-jax-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/communitynutcracker-jax-2026/ev_fefec6171d890688.jpg",
      "credit": "Photo: Community Nutcracker",
      "href": "https://www.jaxnutcracker.org/our-performances/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/communitynutcracker-jax-2026/ev_f196795f18b51a13.jpg",
      "credit": "Photo: Community Nutcracker",
      "href": "https://www.jaxnutcracker.org/our-performances/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/communitynutcracker-jax-2026/ev_8725d0b60c062e2a.jpg",
      "credit": "Photo: Community Nutcracker",
      "href": "https://www.jaxnutcracker.org/our-performances/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/communitynutcracker-jax-2026/ev_7aceec2c54cfccb3.jpg",
      "credit": "Photo: Community Nutcracker",
      "href": "https://www.jaxnutcracker.org/our-performances/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/communitynutcracker-jax-2026/ev_bc2da7bb0f1293ec.jpg",
      "credit": "Photo: Community Nutcracker",
      "href": "https://www.jaxnutcracker.org/our-performances/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "breakers-christmas-dining-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/breakers-christmas-dining-2026/ev_3da76f411ae2d56f.jpg",
      "credit": "Photo: The Breakers Palm Beach",
      "href": "https://www.thebreakers.com/dining/special-events-holidays/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1080,
      "height": 720
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/breakers-christmas-dining-2026/ev_5dce6f66df5e5866.jpg",
      "credit": "Photo: The Breakers Palm Beach",
      "href": "https://www.thebreakers.com/dining/special-events-holidays/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/breakers-christmas-dining-2026/ev_d708d0f5d95a8819.jpg",
      "credit": "Photo: The Breakers Palm Beach",
      "href": "https://www.thebreakers.com/dining/special-events-holidays/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1080,
      "height": 720
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/breakers-christmas-dining-2026/ev_a6eb11b449a7d7f5.jpg",
      "credit": "Photo: The Breakers Palm Beach",
      "href": "https://www.thebreakers.com/dining/special-events-holidays/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1080,
      "height": 720
    }
  ],
  "busch-hootenanny-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/busch-hootenanny-2026/ev_85b12031d729ff93.jpg",
      "credit": "Photo: Busch Wildlife Sanctuary",
      "href": "https://www.buschwildlife.org/events",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1000,
      "height": 666,
      "context": "venue"
    }
  ],
  "tallahassee-candlelight-christmas-classics-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/tallahassee-candlelight-christmas-classics-2026/ev_0013a9972bd642a6.jpg",
      "credit": "Photo: Fever",
      "href": "https://feverup.com/m/657470",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/tallahassee-candlelight-christmas-classics-2026/ev_de670ef303f99082.jpg",
      "credit": "Photo: The Bushranger (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:First_Presbyterian_Church,_Tallahassee,_Florida.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "cocoa-beach-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/cocoa-beach-christmas-parade-2026/ev_5ad6f01cb0ca8851.jpg",
      "credit": "Photo: Kiwanis Club of Cocoa Beach",
      "href": "https://www.cocoabeachkiwanis.org/2026-christmas-parade.html",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1024,
      "height": 682
    }
  ],
  "pensacola-beach-surfin-santa-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/pensacola-beach-surfin-santa-parade-2026/ev_0e7fa0a835d9f890.jpg",
      "credit": "Photo: Visit Pensacola Beach",
      "href": "https://visitpensacolabeach.com/whats-happening-calendar/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "width": 1279,
      "height": 853,
      "context": "venue"
    }
  ],
  "ocala-golf-cart-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/ocala-golf-cart-parade-2026/ev_7169a7fb45bac3dd.jpg",
      "credit": "Photo: Ocala/Marion County Visitors and Convention Bureau",
      "href": "https://www.ocalamarion.com/blog/tis-the-season-in-ocala-marion/",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "delray-beach-100-ft-christmas-tree-holiday-village-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/delray-beach-100-ft-christmas-tree-holiday-village-2026/ev_7e74eb52cf9fced9.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Delray_Beach_FL_Delray_Beach_Schools01.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "kennedy-under-the-stars-holiday-edition-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/kennedy-under-the-stars-holiday-edition-2026/ev_322b433123ee5025.jpg",
      "credit": "Photo: Gzzz (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Atlantis_Kennedy_Space_Center_Visitor_Complex_1.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/kennedy-under-the-stars-holiday-edition-2026/ev_dea2e4c8caa2a8bf.jpg",
      "credit": "Photo: Olga Ernst (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Entrance_Kennedy_Space_Center_Visitor_Complex.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "lake-city-christmas-in-columbia-market-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/lake-city-christmas-in-columbia-market-2026/ev_2d20efdf8a56f696.jpg",
      "credit": "Photo: Michael Rivera (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Christmas_poinsetta_decoration_in_Olustee_Park_2015.JPG",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/lake-city-christmas-in-columbia-market-2026/ev_10bd5b5da85f1067.jpg",
      "credit": "Photo: Michael Rivera (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Christmas_wreath_decoration_in_Olustee_Park_2015.JPG",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "florida-theatre-nutcracker-magical-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/florida-theatre-nutcracker-magical-2026/ev_bd3548f579a8129a.jpg",
      "credit": "Photo: bubba73 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Florida_Theatre,_Jacksonville,_FL,_U.S..jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/florida-theatre-nutcracker-magical-2026/ev_993e3146ab49f094.jpg",
      "credit": "Photo: bubba73 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Florida_Theatre,_Jacksonville,_FL,_U.S._(07).jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "stuart-lyric-nutcracker-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/stuart-lyric-nutcracker-2026/ev_5a37e52c41a8aed0.jpg",
      "credit": "Photo: Tamanoeconomico (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Lyric_Theatre_(Stuart,_Florida)_1.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "kenny-g-miracles-holiday-and-hits-tour-pensacola-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/kenny-g-miracles-holiday-and-hits-tour-pensacola-2026/ev_566d87176b3fc13b.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Pensacola_Saenger_Thtr01.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "holiday-celebration-movie-night-st-augustine-amphitheatre-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/holiday-celebration-movie-night-st-augustine-amphitheatre-2026/ev_9a84a693fd923bff.jpg",
      "credit": "Photo: Michael Rivera (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:St._Augustine_Amphitheatre_from_Sec_302.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/holiday-celebration-movie-night-st-augustine-amphitheatre-2026/ev_82f335bd8425a2df.jpg",
      "credit": "Photo: United States Navy Band (Flickr)",
      "href": "https://www.flickr.com/photos/46297475@N06/49610721338",
      "license": "Public domain",
      "width": 1024,
      "height": 682,
      "context": "venue"
    }
  ],
  "destin-harbor-lighted-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/destin-harbor-lighted-boat-parade-2026/ev_00768c4be905f162.jpg",
      "credit": "Photo: Jackstrawer (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Destin,_FL_Harbor_at_Night.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "port-canaveral-disney-merrytime-cruise-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/port-canaveral-disney-merrytime-cruise-2026/ev_dfeeaebf49edaf72.jpg",
      "credit": "Photo: Jack Adamenko (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Disney_Wish_Departs_Port_Canaveral_(September_2026).jpg",
      "license": "CC0",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/port-canaveral-disney-merrytime-cruise-2026/ev_5ea2fc964828e8e2.jpg",
      "credit": "Photo: Larry D. Moore (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Wish_in_Port_Canaveral_2024.jpg",
      "license": "CC BY 4.0",
      "context": "venue"
    }
  ],
  "tallahassee-ballet-nutcracker-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/tallahassee-ballet-nutcracker-2026/ev_77c09d225428e25b.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Tallahassee_FL_FSU_Westcott_Bldg02.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "lighted-christmas-parade-fernandina-beach-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/lighted-christmas-parade-fernandina-beach-2026/ev_2bb26fc356123826.jpg",
      "credit": "Photo: Michael Rivera (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Centre_St_looking_East,_Fernandina_Beach.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/lighted-christmas-parade-fernandina-beach-2026/ev_d3b57df663375c9d.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Fernandina_Beach_FL_HD_Centre_Street01.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "deland-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/deland-christmas-parade-2026/ev_3b058bb919f2c57c.jpg",
      "credit": "Photo: Connor J. Williams (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Downtown_deland_woodland_boulevard_deland_florida.jpg",
      "license": "CC BY 3.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/deland-christmas-parade-2026/ev_b5c28278d0d1bc54.jpg",
      "credit": "Photo: DanTD (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:DeLand_Downtown_Executive_Center;_South_Woodland_Boulevard.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "brooksville-kiwanis-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/brooksville-kiwanis-christmas-parade-2026/ev_3485e81ca3b554a9.jpg",
      "credit": "Photo: Leila Guerrios (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Brooksville_Courthouse_01.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "inverness-light-up-liberty-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/inverness-light-up-liberty-2026/ev_99d806a37ec770e0.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Citrus_Cty_Crths_Inverness_clock02.jpg",
      "license": "CC BY 2.5",
      "context": "venue"
    }
  ],
  "pensacola-little-theatre-trailer-park-christmas-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/pensacola-little-theatre-trailer-park-christmas-2026/ev_11628924a5d6e5ed.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Pensacola_FL_Cultural_Center01.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "boca-holiday-pops-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/boca-holiday-pops-2026/ev_eb131af2b5eef5c4.jpg",
      "credit": "Photo: Infrogmation of New Orleans (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Mizner_Park_Boca_June_2010_Fountain.jpg",
      "license": "CC BY 3.0",
      "context": "venue"
    }
  ],
  "zoolights-jacksonville-zoo-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/zoolights-jacksonville-zoo-2026/ev_cb086f4a64771716.jpg",
      "credit": "Photo: Rob Bixby (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Jacksonville_Zoo,_Florida,_USA_-train-22Feb2011.jpg",
      "license": "CC BY 2.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/zoolights-jacksonville-zoo-2026/ev_5e45306974077b4e.jpg",
      "credit": "Photo: LaggedOnUser (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Jacksonville_Zoo_Asian_Bamboo_Garden.jpg",
      "license": "CC BY-SA 2.0",
      "context": "venue"
    }
  ],
  "panama-city-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/panama-city-christmas-parade-2026/ev_8eb0132c2da913c2.jpg",
      "credit": "Photo: Balon Greyjoy (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Sherman_Arcade_Front.jpg",
      "license": "CC0",
      "context": "venue"
    }
  ],
  "grinch-musical-kravis-center-west-palm-beach-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/grinch-musical-kravis-center-west-palm-beach-2026/ev_c82603fc16c299de.jpg",
      "credit": "Photo: Nick Juhasz (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Kravis_CIMG0279.JPG",
      "license": "CC BY 2.5",
      "context": "venue"
    }
  ],
  "lake-city-light-up-the-night-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/lake-city-christmas-in-columbia-market-2026/ev_2d20efdf8a56f696.jpg",
      "credit": "Photo: Michael Rivera (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Christmas_poinsetta_decoration_in_Olustee_Park_2015.JPG",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/lake-city-christmas-in-columbia-market-2026/ev_10bd5b5da85f1067.jpg",
      "credit": "Photo: Michael Rivera (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Christmas_wreath_decoration_in_Olustee_Park_2015.JPG",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "dave-koz-christmas-tour-jacksonville-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/florida-theatre-nutcracker-magical-2026/ev_bd3548f579a8129a.jpg",
      "credit": "Photo: bubba73 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Florida_Theatre,_Jacksonville,_FL,_U.S..jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/florida-theatre-nutcracker-magical-2026/ev_993e3146ab49f094.jpg",
      "credit": "Photo: bubba73 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Florida_Theatre,_Jacksonville,_FL,_U.S._(07).jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "leslie-odom-jr-christmas-tour-jacksonville-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/florida-theatre-nutcracker-magical-2026/ev_bd3548f579a8129a.jpg",
      "credit": "Photo: bubba73 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Florida_Theatre,_Jacksonville,_FL,_U.S..jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/florida-theatre-nutcracker-magical-2026/ev_993e3146ab49f094.jpg",
      "credit": "Photo: bubba73 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Florida_Theatre,_Jacksonville,_FL,_U.S._(07).jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "isaac-mizrahi-holiday-fruitcake-west-palm-beach-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/grinch-musical-kravis-center-west-palm-beach-2026/ev_c82603fc16c299de.jpg",
      "credit": "Photo: Nick Juhasz (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Kravis_CIMG0279.JPG",
      "license": "CC BY 2.5",
      "context": "venue"
    }
  ],
  "ballet-palm-beach-nutcracker-west-palm-beach-2026": [
    {
      "src": "/place-photos/batch-2026-12-xmas-p3/grinch-musical-kravis-center-west-palm-beach-2026/ev_c82603fc16c299de.jpg",
      "credit": "Photo: Nick Juhasz (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Kravis_CIMG0279.JPG",
      "license": "CC BY 2.5",
      "context": "venue"
    }
  ],
  // batch christmas-2026-12-05-topics-p2 (part 2, Central Florida, South Florida and Keys,
  // Southwest Florida): Christmas topic and region page cards that had no photo.
  // Real event photos where a clean one exists; venue shots are marked context venue.
  "schooner-wharf-bar-lighted-boat-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/schooner-wharf-bar-lighted-boat-parade-2026/ev_1ba68c8e663f75b6.jpg",
      "credit": "Photo: anoldent (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Key_West_2007_-_Schoner_Wharf_Bar.jpg",
      "license": "CC BY-SA 2.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/schooner-wharf-bar-lighted-boat-parade-2026/ev_76e408da2c45d68a.jpg",
      "credit": "Photo: Stuart Locke (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Schooner_Wharf_Bar_-_panoramio.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "winter-garden-christmas-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/winter-garden-christmas-parade-2026/ev_443021f0e883d3e5.jpg",
      "credit": "Photo: Freeholdman12 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Downtown_Winter_Garden_at_Night_(February_21,_2026).jpg",
      "license": "CC BY 4.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/winter-garden-christmas-parade-2026/ev_e6f524645104f757.jpg",
      "credit": "Photo: Freeholdman12 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Downtown_Winter_Garden_(Plant_Street_-_June_10,_2024).jpg",
      "license": "CC BY 4.0",
      "context": "venue"
    }
  ],
  "celebration-now-snowing-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/celebration-now-snowing-2026/ev_fc18fec42cf71792.jpg",
      "credit": "Photo: Celebration Town Center",
      "href": "https://celebrationtowncenter.com/events/now-snowing-nightly-2026",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "berry-farm-winter-festival-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/berry-farm-winter-festival-2026/ev_ef520e86fee40268.jpg",
      "credit": "Photo: The Berry Farm",
      "href": "https://www.visittheberryfarm.com/pages/winter-festival-at-the-berry-farm-christmas-berry-bright-winter-nights-holiday-hours-santa-photos",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/berry-farm-winter-festival-2026/ev_46be147778d303c9.jpg",
      "credit": "Photo: The Berry Farm",
      "href": "https://www.visittheberryfarm.com/pages/winter-festival-at-the-berry-farm-christmas-berry-bright-winter-nights-holiday-hours-santa-photos",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/berry-farm-winter-festival-2026/ev_e08a1d0c544540e9.jpg",
      "credit": "Photo: The Berry Farm",
      "href": "https://www.visittheberryfarm.com/pages/winter-festival-at-the-berry-farm-christmas-berry-bright-winter-nights-holiday-hours-santa-photos",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "trans-siberian-orchestra-sunrise-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/trans-siberian-orchestra-sunrise-2026/ev_094fbf6543e6f6e7.jpg",
      "credit": "Photo: Christophe95 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:BB%26T_Center_(Sunrise).JPG",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/trans-siberian-orchestra-sunrise-2026/ev_04155a2c4b1f9449.jpg",
      "credit": "Photo: Yanjipy (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:BB%26TCenterAerial.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "charlotte-county-chamber-christmas-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/charlotte-county-chamber-christmas-parade-2026/ev_ff9bd065576e3513.jpg",
      "credit": "Photo: PCHS-NJROTC (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Charlotte_County_Library_System_in_Christmas_Parade.jpg",
      "license": "CC BY 4.0"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/charlotte-county-chamber-christmas-parade-2026/ev_0041d14baabda40a.jpg",
      "credit": "Photo: PCHS-NJROTC (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:East_Elementary_School_in_Christmas_Parade_01.jpg",
      "license": "CC BY 4.0"
    }
  ],
  "winter-park-christmas-cruise-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/winter-park-christmas-cruise-2026/ev_1955463ce5753203.jpg",
      "credit": "Photo: Mike Whaling from Columbus, United States (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Lake_shore_from_the_Winter_Park_Scenic_Boat_Tour,_Florida_(2009).jpg",
      "license": "CC BY-SA 2.0",
      "context": "venue"
    }
  ],
  "leesburg-light-up-venetian-gardens-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/leesburg-light-up-venetian-gardens-2026/ev_83353c377bf60dfa.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Leesburg_FL_Venetian_Gardens_Lake_Harris03.jpg",
      "license": "CC BY-SA 2.5",
      "context": "venue"
    }
  ],
  "kissimmee-festival-of-lights-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/kissimmee-festival-of-lights-parade-2026/ev_32f9af8f4b33375d.jpg",
      "credit": "Photo: Visitor7 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Kissimmee_City_Hall-1.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/kissimmee-festival-of-lights-parade-2026/ev_3553d8c0f3cef85f.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Kissimmee_City_Hall02.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "winter-wonderland-baldwin-park-orlando-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/winter-wonderland-baldwin-park-orlando-2026/ev_6f42114a197081e5.jpg",
      "credit": "Photo: Freeholdman12 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Baldwin_Park,_Orlando,_Florida.jpg",
      "license": "CC BY 4.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/winter-wonderland-baldwin-park-orlando-2026/ev_3e42d836488a055d.jpg",
      "credit": "Photo: Dclemens1971 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Baldwin_Park,_Orlando_02.jpg",
      "license": "CC BY 4.0",
      "context": "venue"
    }
  ],
  "rosenshinglecreek-christmasbrunch-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/rosenshinglecreek-christmasbrunch-2026/ev_3e2982a8e039176c.jpg",
      "credit": "Photo: Phillip Capper from Wellington, New Zealand (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Rosen_Shingle_Creek_Hotel,_Orlando,_Florida,_Nov._2009.jpg",
      "license": "CC BY 2.0",
      "context": "venue"
    }
  ],
  "pigeon-key-holiday-spectacular-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/pigeon-key-holiday-spectacular-2026/ev_9e37872ce5287bff.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Pigeon_Key_FL_HD01.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/pigeon-key-holiday-spectacular-2026/ev_cad9c7a52a4b96e8.jpg",
      "credit": "Photo: qwesy qwesy (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Pigeon_Key_-_panoramio.jpg",
      "license": "CC BY 3.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/pigeon-key-holiday-spectacular-2026/ev_27da3fa7b63820ac.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Pigeon_Key_FL_HD04.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "boot-key-harbor-christmas-boat-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/boot-key-harbor-christmas-boat-parade-2026/ev_76fb65f1f0ef234a.jpg",
      "credit": "Photo: Direnzoa at English Wikipedia (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Boot_Key_Harbor,_Looking_North.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "key-colony-beach-boat-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/key-colony-beach-boat-parade-2026/ev_a10927f9e52064c3.jpg",
      "credit": "Photo: Franz Stellbrink (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Key_Colony_Beach_www.florida-infos.com_-_panoramio.jpg",
      "license": "CC BY 3.0",
      "context": "venue"
    }
  ],
  "homestead-winter-wonderland-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/homestead-winter-wonderland-2026/ev_c14ef5d14f60a704.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Homestead_FL_Downtown_HD_Krome_Ave01.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/homestead-winter-wonderland-2026/ev_8b100fe36b3a299a.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Homestead_FL_Downtown_HD_Krome_Ave02.jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "pompano-holiday-boat-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/pompano-holiday-boat-parade-2026/ev_908e80acfbe9ccc2.jpg",
      "credit": "Photo: Yanjipy (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Aerial_Shot_of_Hillsboro_Inlet_Lighthouse.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/pompano-holiday-boat-parade-2026/ev_34e19ac290b6b5c8.jpg",
      "credit": "Photo: DaSpader (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Pompano_Beach,_FL,_USA_-_panoramio_(12).jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "greater-pompano-beach-holiday-boat-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/pompano-holiday-boat-parade-2026/ev_908e80acfbe9ccc2.jpg",
      "credit": "Photo: Yanjipy (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Aerial_Shot_of_Hillsboro_Inlet_Lighthouse.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/pompano-holiday-boat-parade-2026/ev_34e19ac290b6b5c8.jpg",
      "credit": "Photo: DaSpader (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Pompano_Beach,_FL,_USA_-_panoramio_(12).jpg",
      "license": "CC BY-SA 3.0",
      "context": "venue"
    }
  ],
  "fort-myers-santacon-bar-crawl-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/fort-myers-santacon-bar-crawl-2026/ev_d11e79992762bfac.jpg",
      "credit": "Photo: Sanibel sun (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:First_Street_Fort_Myers.JPG",
      "license": "CC0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/fort-myers-santacon-bar-crawl-2026/ev_e9307a424fb1313e.jpg",
      "credit": "Photo: Dockside living (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:20201019_102419_Ft_Myers_Downtown_Commercial_District_The_Arcade_Theater.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "new-smyrna-beach-christmas-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/new-smyrna-beach-christmas-parade-2026/ev_f4fd03879219f60b.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:New_Smyrna_Hist_Dist_street01.jpg",
      "license": "CC BY 2.5",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/new-smyrna-beach-christmas-parade-2026/ev_5af64eb18b182647.jpg",
      "credit": "Photo: SelfieCity (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:New_Buildings_north_of_Canal_Street.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "winter-park-christmas-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/winter-park-christmas-parade-2026/ev_3b4912abdacb0f03.jpg",
      "credit": "Photo: willspot (Flickr)",
      "href": "https://www.flickr.com/photos/63607323@N00/3086432561",
      "license": "CC BY 2.0"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/winter-park-christmas-parade-2026/ev_6df880cfd7e18711.jpg",
      "credit": "Photo: willspot (Flickr)",
      "href": "https://www.flickr.com/photos/63607323@N00/3086433623",
      "license": "CC BY 2.0"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/winter-park-christmas-parade-2026/ev_3f4a9ab4e1cff58a.jpg",
      "credit": "Photo: willspot (Flickr)",
      "href": "https://www.flickr.com/photos/63607323@N00/3087274086",
      "license": "CC BY 2.0"
    }
  ],
  "key-west-hometown-holiday-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/key-west-hometown-holiday-parade-2026/ev_3e579a71c90bcab8.jpg",
      "credit": "Photo: Sergiy Galyonkin (Flickr)",
      "href": "https://www.flickr.com/photos/22974618@N00/51791324557",
      "license": "CC BY-SA 2.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/key-west-hometown-holiday-parade-2026/ev_035845ae80788201.jpg",
      "credit": "Photo: *rboed* (Flickr)",
      "href": "https://www.flickr.com/photos/92082510@N04/32055283845",
      "license": "CC BY 2.0",
      "context": "venue"
    }
  ],
  "mount-dora-christmas-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/mount-dora-christmas-parade-2026/ev_a5eeb01c956e9011.jpg",
      "credit": "Photo: Ebyabe (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Mount_Dora_Donnelly_House01.jpg",
      "license": "CC BY 2.5",
      "context": "venue"
    }
  ],
  "water-taxi-holiday-lights-cruise-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/water-taxi-holiday-lights-cruise-2026/ev_4dae57cd4e0e7c3d.jpg",
      "credit": "Photo: Rob Olivera (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Fort_Lauderdale_After_Dark_(50712204858).jpg",
      "license": "CC BY 2.0",
      "context": "venue"
    },
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/water-taxi-holiday-lights-cruise-2026/ev_890ee912bdaa1e97.jpg",
      "credit": "Photo: Richard Mc Neil (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Along_RiverWalk_,New_River,_Fort_Lauderdale,_Florida,_USA_-_panoramio.jpg",
      "license": "CC BY 3.0",
      "context": "venue"
    }
  ],
  "fort-myers-beach-christmas-boat-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/fort-myers-beach-christmas-boat-parade-2026/ev_828d73b0a9f6cf47.jpg",
      "credit": "Photo:  (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Matanzas_Pass_Bridge.JPG",
      "license": "CC0",
      "context": "venue"
    }
  ],
  "coral-springs-holiday-parade-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/coral-springs-holiday-parade-2026/ev_64f19996ea284b2c.jpg",
      "credit": "Photo: Jedi94 (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Coral_Springs_City_Hall.jpg",
      "license": "CC BY-SA 4.0",
      "context": "venue"
    }
  ],
  "merry-motown-christmas-symphony-of-the-americas-fort-lauderdale-2026": [
    {
      "src": "/place-photos/christmas-2026-12-05-topics-p2/merry-motown-christmas-symphony-of-the-americas-fort-lauderdale-2026/ev_3a3d903031442667.jpg",
      "credit": "Photo: Claudia Brauer from Florida, USA (Wikimedia Commons)",
      "href": "https://commons.wikimedia.org/wiki/File:Broward_Center_for_the_Performing_Arts_(How_the_Grinch_Stole_Xmas)_(23983650331).jpg",
      "license": "CC BY 2.0",
      "context": "venue"
    }
  ],
  //
  // batch-2026-12-05-xmas-maps1 (part 4): Google Maps visitor photos of the exact venue for
  // Christmas cards that had no photo. Credited "Photo: <uploader> via Google Maps" (or
  // "Google Maps visitor"), linked to the Maps listing search. Owner directed Dec 4 2026.
  // Holiday or night shots lead where they exist. Shots that are not of the event are marked
  // context venue. Every file checked by eye, no overlays.
  //
  "boynton-beach-holiday-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/boynton-beach-holiday-boat-parade-2026/ev_d07fd37c4f8fe481.jpg",
      "credit": "Photo: Boynton Harbor Marina via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Boynton+Harbor+Marina+Boynton+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/boynton-beach-holiday-boat-parade-2026/ev_e67315a22dd912d4.jpg",
      "credit": "Photo: Boynton Harbor Marina via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Boynton+Harbor+Marina+Boynton+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/boynton-beach-holiday-boat-parade-2026/ev_c71ae27f46d4246c.jpg",
      "credit": "Photo: Boynton Harbor Marina via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Boynton+Harbor+Marina+Boynton+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "holiday-on-the-harbor-carrabelle-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/holiday-on-the-harbor-carrabelle-2026/ev_f7864b056763470a.jpg",
      "credit": "Photo: Debbie Rayworth via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Carrabelle+Riverfront+Carrabelle+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/holiday-on-the-harbor-carrabelle-2026/ev_05211e99fb419fd0.jpg",
      "credit": "Photo: Google Maps visitor",
      "href": "https://www.google.com/maps/search/?api=1&query=Carrabelle+Riverfront+Carrabelle+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "vero-beach-christmas-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/vero-beach-christmas-boat-parade-2026/ev_78def95496238729.jpg",
      "credit": "Photo: George & Kathy via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Indian+River+Lagoon+Vero+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/vero-beach-christmas-boat-parade-2026/ev_f9f29d5563d13268.jpg",
      "credit": "Photo: Jim Brickett via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Indian+River+Lagoon+Vero+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/vero-beach-christmas-boat-parade-2026/ev_bca45e6da07d123d.jpg",
      "credit": "Photo: Google Maps visitor",
      "href": "https://www.google.com/maps/search/?api=1&query=Indian+River+Lagoon+Vero+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "martin-county-christmas-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/martin-county-christmas-boat-parade-2026/ev_5ee19027e9f4be02.jpg",
      "credit": "Photo: F.Wilhelm via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Manatee+Pocket+to+Downtown+Stuart+%28St.+Lucie+River%29+Stuart+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/martin-county-christmas-boat-parade-2026/ev_6c07bd6d20535a76.jpg",
      "credit": "Photo: Pamela Pelaez Navarro via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Manatee+Pocket+to+Downtown+Stuart+%28St.+Lucie+River%29+Stuart+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "baytowne-nights-of-lights-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/baytowne-nights-of-lights-2026/ev_6e61985f0e646532.jpg",
      "credit": "Photo: CarlitosJazz via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Events+Plaza+Lawn+Village+of+Baytowne+Wharf+Miramar+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4b/baytowne-grinchmas-2026/ev_02ad37b47ff6c8f5.jpg",
      "credit": "Photo: Ray Valverde via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Events+Plaza+Lawn+Village+of+Baytowne+Wharf+Miramar+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "baytowne-lantern-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/baytowne-nights-of-lights-2026/ev_a3292a61e57fdd6c.jpg",
      "credit": "Photo: CarlitosJazz via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Village+of+Baytowne+Wharf+Miramar+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/baytowne-lantern-parade-2026/ev_be9093d426af919b.jpg",
      "credit": "Photo: E. Febres via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Village+of+Baytowne+Wharf+Miramar+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "baytowne-grinchmas-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4b/baytowne-grinchmas-2026/ev_02ad37b47ff6c8f5.jpg",
      "credit": "Photo: Ray Valverde via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Village+of+Baytowne+Wharf+Miramar+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4b/baytowne-grinchmas-2026/ev_7a701c2491a16992.jpg",
      "credit": "Photo: A Warren via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Village+of+Baytowne+Wharf+Miramar+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "baytowne-tuba-christmas-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4b/baytowne-tuba-christmas-2026/ev_f95108c1148c0683.jpg",
      "credit": "Photo: Dan Raper via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Village+of+Baytowne+Wharf+Miramar+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/baytowne-nights-of-lights-2026/ev_6e61985f0e646532.jpg",
      "credit": "Photo: CarlitosJazz via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Village+of+Baytowne+Wharf+Miramar+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "baytowne-wednesday-concerts-santa-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4b/baytowne-wednesday-concerts-santa-2026/ev_c54e864c9ec35cff.jpg",
      "credit": "Photo: Manaswini Mishra via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Village+of+Baytowne+Wharf+Miramar+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4b/baytowne-tuba-christmas-2026/ev_f95108c1148c0683.jpg",
      "credit": "Photo: Dan Raper via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Village+of+Baytowne+Wharf+Miramar+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "ocala-christmas-market-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/ocala-christmas-market-2026/ev_b88b5e01fadbbed1.jpg",
      "credit": "Photo: Ann Schliemann via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Ocala+Downtown+Market+Ocala+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/ocala-christmas-market-2026/ev_47aded9d2497438c.jpg",
      "credit": "Photo: Erica Brough via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Ocala+Downtown+Market+Ocala+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "ram-holiday-market-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/ram-holiday-market-2026/ev_6c38ff6b758825e3.jpg",
      "credit": "Photo: Yordann Ramirez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Artist+Walk+Park+area+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/ram-holiday-market-2026/ev_0331db88178391dd.jpg",
      "credit": "Photo: Robert Nodine via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Artist+Walk+Park+area+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "callahan-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/callahan-christmas-parade-2026/ev_89eb5da9fb44d382.jpg",
      "credit": "Photo: I.E. Xam via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Historic+Callahan+rail+bed+Callahan+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "weirsdale-cottom-farm-christmas-village-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/weirsdale-cottom-farm-christmas-village-2026/ev_f7fcb6d9f86c4032.jpg",
      "credit": "Photo: Deanna Rivera via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Cottom+Farm+Weirsdale+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/weirsdale-cottom-farm-christmas-village-2026/ev_197db789d30808c9.jpg",
      "credit": "Photo: Google Maps visitor",
      "href": "https://www.google.com/maps/search/?api=1&query=Cottom+Farm+Weirsdale+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "high-springs-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/high-springs-tree-lighting-2026/ev_09963999e8a8aeb0.jpg",
      "credit": "Photo: nate watts via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Farmers+Market+Pavilion+High+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "destin-holly-jolly-market-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/destin-holly-jolly-market-2026/ev_5d4a1d931787b4e9.jpg",
      "credit": "Photo: Frank Hasty via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Captain+Royal+Melvin+Heritage+Park+Destin+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/destin-holly-jolly-market-2026/ev_3116339f4940a6cc.jpg",
      "credit": "Photo: Google Maps visitor",
      "href": "https://www.google.com/maps/search/?api=1&query=Captain+Royal+Melvin+Heritage+Park+Destin+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/destin-holly-jolly-market-2026/ev_f9c556cefc7c4142.jpg",
      "credit": "Photo: Google Maps visitor",
      "href": "https://www.google.com/maps/search/?api=1&query=Captain+Royal+Melvin+Heritage+Park+Destin+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "christmas-in-yesteryear-village-west-palm-beach-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/christmas-in-yesteryear-village-west-palm-beach-2026/ev_e5547bc871162dfa.jpg",
      "credit": "Photo: Thais Riotto via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Yesteryear+Village+West+Palm+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/christmas-in-yesteryear-village-west-palm-beach-2026/ev_db8d63a22793502e.jpg",
      "credit": "Photo: Google Maps visitor",
      "href": "https://www.google.com/maps/search/?api=1&query=Yesteryear+Village+West+Palm+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "kenny-g-miracles-holiday-and-hits-tour-daytona-beach-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/kenny-g-miracles-holiday-and-hits-tour-daytona-beach-2026/ev_7bbbb3d2d87f185b.jpg",
      "credit": "Photo: Stephanie Lynch via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Peabody+Auditorium+Daytona+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/kenny-g-miracles-holiday-and-hits-tour-daytona-beach-2026/ev_70f98a5ce4789b8c.jpg",
      "credit": "Photo: Google Maps visitor",
      "href": "https://www.google.com/maps/search/?api=1&query=Peabody+Auditorium+Daytona+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "we-three-kings-peabody-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/we-three-kings-peabody-2026/ev_142e2f4bcd6c3cdb.jpg",
      "credit": "Photo: Michelle Gronroos via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Peabody+Auditorium+Daytona+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/kenny-g-miracles-holiday-and-hits-tour-daytona-beach-2026/ev_7bbbb3d2d87f185b.jpg",
      "credit": "Photo: Stephanie Lynch via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Peabody+Auditorium+Daytona+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "volusia-civic-ballet-nutcracker-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/kenny-g-miracles-holiday-and-hits-tour-daytona-beach-2026/ev_70f98a5ce4789b8c.jpg",
      "credit": "Photo: Google Maps visitor",
      "href": "https://www.google.com/maps/search/?api=1&query=Peabody+Auditorium+Daytona+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/we-three-kings-peabody-2026/ev_142e2f4bcd6c3cdb.jpg",
      "credit": "Photo: Michelle Gronroos via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Peabody+Auditorium+Daytona+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "light-up-rockledge-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/light-up-rockledge-2026/ev_638fea1fa8df0164.jpg",
      "credit": "Photo: carlton johnson via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Rockledge+Civic+Hub+Rockledge+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/light-up-rockledge-2026/ev_f428ac59c78cf972.jpg",
      "credit": "Photo: Adam Copenhaver via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Rockledge+Civic+Hub+Rockledge+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "titusville-jolly-jubilee-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/titusville-jolly-jubilee-2026/ev_377862bdd404e260.jpg",
      "credit": "Photo: Gol D. Luffy via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Historic+Downtown+Titusville+Titusville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "egad-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/egad-tree-lighting-2026/ev_94fa8b43a50dcd32.jpg",
      "credit": "Photo: William Kegley via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Eau+Gallie+Square+Park+Melbourne+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/egad-tree-lighting-2026/ev_aa29c4bbe03aa1b6.jpg",
      "credit": "Photo: Ken Storey via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Eau+Gallie+Square+Park+Melbourne+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "port-orange-christmas-in-the-park-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/port-orange-christmas-in-the-park-2026/ev_2b14e972adf7f38f.jpg",
      "credit": "Photo: Angel Wuest via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Kenneth+W.+Parker+Amphitheater+Port+Orange+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/port-orange-christmas-in-the-park-2026/ev_8c566a33eae7e811.jpg",
      "credit": "Photo: Google Maps visitor",
      "href": "https://www.google.com/maps/search/?api=1&query=Kenneth+W.+Parker+Amphitheater+Port+Orange+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/port-orange-christmas-in-the-park-2026/ev_ca24b3acf2eb0178.jpg",
      "credit": "Photo: Shai Dembala via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Kenneth+W.+Parker+Amphitheater+Port+Orange+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "lights-4-hope-drive-thru-light-show-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/lights-4-hope-drive-thru-light-show-2026/ev_63bcdde9626eff70.jpg",
      "credit": "Photo: Google Maps visitor",
      "href": "https://www.google.com/maps/search/?api=1&query=Okeeheelee+Park+West+Palm+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/lights-4-hope-drive-thru-light-show-2026/ev_7065e50cd2f96920.jpg",
      "credit": "Photo: Alex Baker via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Okeeheelee+Park+West+Palm+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/lights-4-hope-drive-thru-light-show-2026/ev_00c9c21fae8c5100.jpg",
      "credit": "Photo: Val Ellis via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Okeeheelee+Park+West+Palm+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "debary-tree-lighting-chili-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/debary-tree-lighting-chili-2026/ev_930aab80ddae8b10.jpg",
      "credit": "Photo: Matthew Moon via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Gateway+Park+DeBary+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/debary-tree-lighting-chili-2026/ev_1372ff25f5e4b2c5.jpg",
      "credit": "Photo: Jeff Manno via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Gateway+Park+DeBary+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/debary-tree-lighting-chili-2026/ev_66b3309229ec602c.jpg",
      "credit": "Photo: Chris C via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Gateway+Park+DeBary+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "ormond-home-for-holidays-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/ormond-home-for-holidays-2026/ev_f051b7262b940707.jpg",
      "credit": "Photo: Faulexie via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=City+Hall+Plaza+Ormond+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/ormond-home-for-holidays-2026/ev_7a825129cd9e762d.jpg",
      "credit": "Photo: Lynn Boutwell via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=City+Hall+Plaza+Ormond+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "a-very-american-christmas-parade-melbourne-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/a-very-american-christmas-parade-melbourne-2026/ev_6618af83b050b310.jpg",
      "credit": "Photo: cujo63 via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Downtown+Melbourne+Melbourne+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/a-very-american-christmas-parade-melbourne-2026/ev_385b2d27a659758b.jpg",
      "credit": "Photo: 정재욱 via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Downtown+Melbourne+Melbourne+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps1/a-very-american-christmas-parade-melbourne-2026/ev_82002c1c3a2d31cc.jpg",
      "credit": "Photo: Eric Schorr via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Downtown+Melbourne+Melbourne+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  //
  // batch-2026-12-05-xmas-maps2 (part 5): Google Maps visitor photos of the exact venue for
  // Christmas cards that had no photo. Credited "Photo: <uploader> via Google Maps" (or
  // "a Google Maps visitor"), linked to the Maps listing search. Owner directed Dec 4 2026.
  // Holiday or night shots lead where they exist. Shots that are not of the event are marked
  // context venue. Every file checked by eye, no overlays, none upscaled.
  //
  "apopka-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/apopka-tree-lighting-2026/ev_9795657c8094f7c3.jpg",
      "credit": "Photo: Sandy via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Kit+Land+Nelson+Park+Apopka+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/apopka-tree-lighting-2026/ev_c4021a6be8b1a8fd.jpg",
      "credit": "Photo: Mike Gordineer via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Kit+Land+Nelson+Park+Apopka+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/apopka-tree-lighting-2026/ev_e9a80636a45c8b65.jpg",
      "credit": "Photo: Elizabeth Swearingen via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Kit+Land+Nelson+Park+Apopka+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/apopka-tree-lighting-2026/ev_4d7a9d974465618f.jpg",
      "credit": "Photo: Barbara Brown via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Kit+Land+Nelson+Park+Apopka+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "christmas-classical-candlelight-groveland-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/christmas-classical-candlelight-groveland-2026/ev_96fc6e038214b6ee.jpg",
      "credit": "Photo: Richard Cope via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Edge+United+Methodist+Church+Groveland+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/christmas-classical-candlelight-groveland-2026/ev_75fbf15b377bfd16.jpg",
      "credit": "Photo: Brian Baker via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Edge+United+Methodist+Church+Groveland+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "christmas-survival-guide-winter-park-playhouse-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/christmas-survival-guide-winter-park-playhouse-2026/ev_0e1c6accaf6dc7b7.jpg",
      "credit": "Photo: The Winter Park Playhouse via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Winter+Park+Playhouse+Winter+Park+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/christmas-survival-guide-winter-park-playhouse-2026/ev_df7cb6b1632642dd.jpg",
      "credit": "Photo: The Winter Park Playhouse via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Winter+Park+Playhouse+Winter+Park+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "enchanted-forest-of-trees-clermont-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/enchanted-forest-of-trees-clermont-2026/ev_cc452c528b2f7f6c.jpg",
      "credit": "Photo: J.A. Diaz via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Victory+Pointe+Clermont+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/enchanted-forest-of-trees-clermont-2026/ev_776248cfd9874656.jpg",
      "credit": "Photo: Emersom Berbo via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Victory+Pointe+Clermont+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/enchanted-forest-of-trees-clermont-2026/ev_42a3f90c6e1711dc.jpg",
      "credit": "Photo: Terri Vore via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Victory+Pointe+Clermont+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/enchanted-forest-of-trees-clermont-2026/ev_c2235ca9776316ff.jpg",
      "credit": "Photo: Judy A via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Victory+Pointe+Clermont+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "kbchristmas-krushbrau-kissimmee-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/kbchristmas-krushbrau-kissimmee-2026/ev_ea2dfb601f53876e.jpg",
      "credit": "Photo: M B via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Krush+Brau+Park+Kissimmee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/kbchristmas-krushbrau-kissimmee-2026/ev_f9bf839d6c66fb3f.jpg",
      "credit": "Photo: M B via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Krush+Brau+Park+Kissimmee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/kbchristmas-krushbrau-kissimmee-2026/ev_778cae8c1e3b8213.jpg",
      "credit": "Photo: Mike Cassidy via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Krush+Brau+Park+Kissimmee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/kbchristmas-krushbrau-kissimmee-2026/ev_f279b9eaa9f50124.jpg",
      "credit": "Photo: Barry Wells via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Krush+Brau+Park+Kissimmee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "leesburg-christmas-festival-and-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/leesburg-christmas-festival-and-parade-2026/ev_5e10c2b6a357b4f6.jpg",
      "credit": "Photo: Bonnie Sue Field via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Towne+Square+Park+Leesburg+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/leesburg-christmas-festival-and-parade-2026/ev_794aa705b2c3c75b.jpg",
      "credit": "Photo: Gol D. Luffy via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Towne+Square+Park+Leesburg+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/leesburg-christmas-festival-and-parade-2026/ev_34a34a876ed9a885.jpg",
      "credit": "Photo: Gol D. Luffy via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Towne+Square+Park+Leesburg+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "lickety-split-holiday-desserts-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/lickety-split-holiday-desserts-2026/ev_f341fccde29432ce.jpg",
      "credit": "Photo: Lickety Split via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lickety+Split+at+Four+Seasons+Resort+Orlando+Lake+Buena+Vista+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/lickety-split-holiday-desserts-2026/ev_671b1a40218b8cdc.jpg",
      "credit": "Photo: Marine via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lickety+Split+at+Four+Seasons+Resort+Orlando+Lake+Buena+Vista+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/lickety-split-holiday-desserts-2026/ev_ea80544dcecf48cf.jpg",
      "credit": "Photo: Lickety Split via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lickety+Split+at+Four+Seasons+Resort+Orlando+Lake+Buena+Vista+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "luminary-green-park-holiday-projection-orlando-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/luminary-green-park-holiday-projection-orlando-2026/ev_549591a4f8d08b3d.jpg",
      "credit": "Photo: ElianaConnect via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Luminary+Green+Park+Orlando+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/luminary-green-park-holiday-projection-orlando-2026/ev_5946a2d8d2921a07.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Luminary+Green+Park+Orlando+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/luminary-green-park-holiday-projection-orlando-2026/ev_fb3369ba940e134b.jpg",
      "credit": "Photo: T S via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Luminary+Green+Park+Orlando+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "marges-specialties-christmas-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/marges-specialties-christmas-2026/ev_a90c438f6f74e229.jpg",
      "credit": "Photo: Gary Bungart via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Marge%27s+Specialties+Orlando+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/marges-specialties-christmas-2026/ev_0d9b7454e02efa24.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Marge%27s+Specialties+Orlando+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/marges-specialties-christmas-2026/ev_2b6510ed240fd69f.jpg",
      "credit": "Photo: Elysium Joy via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Marge%27s+Specialties+Orlando+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/marges-specialties-christmas-2026/ev_fb815c370d6810bb.jpg",
      "credit": "Photo: Elysium Joy via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Marge%27s+Specialties+Orlando+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/marges-specialties-christmas-2026/ev_dfe38b3a839e10f0.jpg",
      "credit": "Photo: M via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Marge%27s+Specialties+Orlando+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "miracle-on-main-tavares-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/miracle-on-main-tavares-2026/ev_fde85ca6a2d056d5.jpg",
      "credit": "Photo: Salty Kiss via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Crafted+Concoctions+Tavares+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/miracle-on-main-tavares-2026/ev_5b99aa764b8018b7.jpg",
      "credit": "Photo: Hector Martinez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Crafted+Concoctions+Tavares+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/miracle-on-main-tavares-2026/ev_cb6ede41cd6ee212.jpg",
      "credit": "Photo: Rebecca Rementer via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Crafted+Concoctions+Tavares+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "orlando-phil-messiah-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/orlando-phil-messiah-2026/ev_10497fb95959b210.jpg",
      "credit": "Photo: Bro Fino via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=First+United+Methodist+Church+of+Orlando+and+Community+Presbyterian+Church+Orlando+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/orlando-phil-messiah-2026/ev_7118122efde38012.jpg",
      "credit": "Photo: Naomy Quiñones via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=First+United+Methodist+Church+of+Orlando+and+Community+Presbyterian+Church+Orlando+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/orlando-phil-messiah-2026/ev_d71b0d2387c99c47.jpg",
      "credit": "Photo: Roads Traveled Photography via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=First+United+Methodist+Church+of+Orlando+and+Community+Presbyterian+Church+Orlando+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "southern-hill-farms-christmas-festival-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/southern-hill-farms-christmas-festival-2026/ev_c9c3075e2502357b.jpg",
      "credit": "Photo: Victoria Poddukin Casemiro via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Southern+Hill+Farms+Clermont+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/southern-hill-farms-christmas-festival-2026/ev_78b3a3eaf654638c.jpg",
      "credit": "Photo: Christopher Ian via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Southern+Hill+Farms+Clermont+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/southern-hill-farms-christmas-festival-2026/ev_764d83fd6088e1f6.jpg",
      "credit": "Photo: Lucia Pérez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Southern+Hill+Farms+Clermont+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "sunset-walk-holiday-nights-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/sunset-walk-holiday-nights-2026/ev_8cc9b7f888cdd7ca.jpg",
      "credit": "Photo: Diego Patron via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Promenade+at+Sunset+Walk+Kissimmee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/sunset-walk-holiday-nights-2026/ev_9e309c9b4ec7ddaf.jpg",
      "credit": "Photo: Lisa W via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Promenade+at+Sunset+Walk+Kissimmee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/sunset-walk-holiday-nights-2026/ev_0a3baad54fcd72eb.jpg",
      "credit": "Photo: James Crenshaw via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Promenade+at+Sunset+Walk+Kissimmee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/sunset-walk-holiday-nights-2026/ev_0955d7d25e19bc45.jpg",
      "credit": "Photo: John Tew via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Promenade+at+Sunset+Walk+Kissimmee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "susanas-cafe-brunch-coffee-santa-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/susanas-cafe-brunch-coffee-santa-2026/ev_81f0fa15b1110478.jpg",
      "credit": "Photo: P Canton via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Susana%27s+Cafe+Kissimmee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/susanas-cafe-brunch-coffee-santa-2026/ev_a5e3da325a2c700e.jpg",
      "credit": "Photo: Rafael Garcia Paz via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Susana%27s+Cafe+Kissimmee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/susanas-cafe-brunch-coffee-santa-2026/ev_8db590f19473ec24.jpg",
      "credit": "Photo: A. Seiffert via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Susana%27s+Cafe+Kissimmee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "winter-garden-wonderful-life-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/winter-garden-wonderful-life-2026/ev_52b30e969710b243.jpg",
      "credit": "Photo: George Price via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Garden+Theatre+on+Plant+Winter+Garden+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/winter-garden-wonderful-life-2026/ev_3619e890ce06bd69.jpg",
      "credit": "Photo: John Coursey via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Garden+Theatre+on+Plant+Winter+Garden+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/winter-garden-wonderful-life-2026/ev_ac4e5bba96b00256.jpg",
      "credit": "Photo: Amanda Van Meter Burch via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Garden+Theatre+on+Plant+Winter+Garden+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "winter-wonderland-winter-springs-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/winter-wonderland-winter-springs-2026/ev_e10597fa31cb66e8.jpg",
      "credit": "Photo: Central Winds Park via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Central+Winds+Park+Winter+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/winter-wonderland-winter-springs-2026/ev_d74e6061f3136d07.jpg",
      "credit": "Photo: Heath Patterson via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Central+Winds+Park+Winter+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/winter-wonderland-winter-springs-2026/ev_62bcef757df99be7.jpg",
      "credit": "Photo: Florida Water Adventures YouTube via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Central+Winds+Park+Winter+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "melbourne-breakfast-santa-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/melbourne-breakfast-santa-2026/ev_e64cfd4d4e55a368.jpg",
      "credit": "Photo: Michael Hernandez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Wickham+Park+Community+Center+Melbourne+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/melbourne-breakfast-santa-2026/ev_8384d153c6cf3e7b.jpg",
      "credit": "Photo: Michael Hernandez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Wickham+Park+Community+Center+Melbourne+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps2/melbourne-breakfast-santa-2026/ev_4275d855067daa8d.jpg",
      "credit": "Photo: Antoine James via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Wickham+Park+Community+Center+Melbourne+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  //
  // batch-2026-12-05-xmas-maps3 (part 6): Google Maps visitor photos of the exact venue for
  // Christmas cards that had no photo. Credited "Photo: <uploader> via Google Maps" (or
  // "a Google Maps visitor"), linked to the Maps listing search. Owner directed Dec 4 2026.
  // Holiday or night shots lead where they exist. Shots that are not of the event are marked
  // context venue. Every file checked by eye, no overlays, none upscaled.
  //
  "florida-ballet-nutcracker-orange-park-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/florida-ballet-nutcracker-orange-park-2026/ev_8b4f6125c5b2c3ad.jpg",
      "credit": "Photo: Thrasher-Horne Center via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Thrasher-Horne+Center+Orange+Park+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/florida-ballet-nutcracker-orange-park-2026/ev_c0cfea56d83c9495.jpg",
      "credit": "Photo: Thrasher-Horne Center via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Thrasher-Horne+Center+Orange+Park+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/florida-ballet-nutcracker-orange-park-2026/ev_a8dfefd5f2d96b25.jpg",
      "credit": "Photo: Aaron Britt (Tesor) via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Thrasher-Horne+Center+Orange+Park+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "gainesville-big-band-christmas-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/gainesville-big-band-christmas-2026/ev_5611fb8f717131de.jpg",
      "credit": "Photo: Mr Cowart's Daughter via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Meizon+Church+Gainesville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/gainesville-big-band-christmas-2026/ev_18a6eef910d9564a.jpg",
      "credit": "Photo: Zach Mayo-Frey via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Meizon+Church+Gainesville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "gingerbread-extravaganza-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/gingerbread-extravaganza-2026/ev_58a42620c5b3ed09.jpg",
      "credit": "Photo: Kelsea Peacock via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Historic+Springfield+Society+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/gingerbread-extravaganza-2026/ev_5bad59e8ef80f57f.jpg",
      "credit": "Photo: Sean McCarthy via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Historic+Springfield+Society+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/gingerbread-extravaganza-2026/ev_d3255e9bf2954507.jpg",
      "credit": "Photo: Lep Stewart via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Historic+Springfield+Society+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/gingerbread-extravaganza-2026/ev_eafe2943c71d660e.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Historic+Springfield+Society+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "holiday-harmonies-xiii-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/holiday-harmonies-xiii-2026/ev_4e72acf944750efd.jpg",
      "credit": "Photo: Sam Feltus via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Grace+Presbyterian+Church+Gainesville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/holiday-harmonies-xiii-2026/ev_367b584b410b3cc2.jpg",
      "credit": "Photo: Herve Andrieu via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Grace+Presbyterian+Church+Gainesville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "jacksonville-symphony-holiday-pops-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/jacksonville-symphony-holiday-pops-2026/ev_9d5c5f8bd602d176.jpg",
      "credit": "Photo: Lisa Murray via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Jacoby+Symphony+Hall+Jacksonville+Center+for+the+Performing+Arts+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/jacksonville-symphony-holiday-pops-2026/ev_202a9437b19ef53c.jpg",
      "credit": "Photo: Jacksonville Symphony via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Jacoby+Symphony+Hall+Jacksonville+Center+for+the+Performing+Arts+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/jacksonville-symphony-holiday-pops-2026/ev_a522b3c28cf70529.jpg",
      "credit": "Photo: Loetz Collector via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Jacoby+Symphony+Hall+Jacksonville+Center+for+the+Performing+Arts+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/jacksonville-symphony-holiday-pops-2026/ev_d410fe4443adced8.jpg",
      "credit": "Photo: Nathaniel Luckhurst via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Jacoby+Symphony+Hall+Jacksonville+Center+for+the+Performing+Arts+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "miracle-sidecar-san-marco-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/miracle-sidecar-san-marco-2026/ev_af883bc703948ed8.jpg",
      "credit": "Photo: juan gonzalez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Sidecar+San+Marco+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/miracle-sidecar-san-marco-2026/ev_f847d8c373b902f9.jpg",
      "credit": "Photo: Scott R via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Sidecar+San+Marco+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/miracle-sidecar-san-marco-2026/ev_db23d4c36c1a392f.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Sidecar+San+Marco+Jacksonville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "palm-coast-starlight-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/palm-coast-starlight-parade-2026/ev_818189bfa040226a.jpg",
      "credit": "Photo: Lindsey L Rau via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Central+Park+in+Town+Center+Palm+Coast+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/palm-coast-starlight-parade-2026/ev_e8a986de1faccc8d.jpg",
      "credit": "Photo: Randall Abair via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Central+Park+in+Town+Center+Palm+Coast+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/palm-coast-starlight-parade-2026/ev_ff624859ada3a37e.jpg",
      "credit": "Photo: B Na via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Central+Park+in+Town+Center+Palm+Coast+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "scrooge-amelia-musical-playhouse-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/scrooge-amelia-musical-playhouse-2026/ev_b21eeadd7037e83f.jpg",
      "credit": "Photo: Jim Swaringen via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Amelia+Musical+Playhouse+Fernandina+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/scrooge-amelia-musical-playhouse-2026/ev_ec0381fac61359d0.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Amelia+Musical+Playhouse+Fernandina+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/scrooge-amelia-musical-playhouse-2026/ev_9ae19b474e17ad93.jpg",
      "credit": "Photo: Alan Miller via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Amelia+Musical+Playhouse+Fernandina+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "winter-wonderland-st-augustine-secret-garden-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/winter-wonderland-st-augustine-secret-garden-2026/ev_e5a5260f6caabaf9.jpg",
      "credit": "Photo: Amber Steele via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Secret+Garden+behind+Ben%27s+Soft+Pretzels+and+Mimi%27s+Famous+Crepes+St.+Augustine+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/winter-wonderland-st-augustine-secret-garden-2026/ev_29b27e1795be9978.jpg",
      "credit": "Photo: Vanessa P. via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Secret+Garden+behind+Ben%27s+Soft+Pretzels+and+Mimi%27s+Famous+Crepes+St.+Augustine+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/winter-wonderland-st-augustine-secret-garden-2026/ev_ea8ed168db185e6c.jpg",
      "credit": "Photo: Amber Steele via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Secret+Garden+behind+Ben%27s+Soft+Pretzels+and+Mimi%27s+Famous+Crepes+St.+Augustine+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "candy-cane-lane-mccarty-park-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/candy-cane-lane-mccarty-park-2026/ev_53c10b9500b835bc.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=McCarty+Park+Tallahassee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/candy-cane-lane-mccarty-park-2026/ev_04c1c8a9d25be2b9.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=McCarty+Park+Tallahassee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps3/candy-cane-lane-mccarty-park-2026/ev_0657abad1bde7e31.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=McCarty+Park+Tallahassee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  //
  // batch-2026-12-05-xmas-maps4 (part 7): Google Maps visitor photos of the exact venue for
  // Christmas cards that had no photo. Credited "Photo: <uploader> via Google Maps" (or
  // "a Google Maps visitor"), linked to the Maps listing search. Owner directed Dec 4 2026.
  // Holiday or night shots lead where they exist. Shots that are not of the event are marked
  // context venue. Every file checked by eye, no overlays, none upscaled.
  //
  "gainesville-holiday-at-santa-fe-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/gainesville-holiday-at-santa-fe-2026/ev_8bc1fb380eeedaf3.jpg",
      "credit": "Photo: David Ulloa via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Jackson+N.+Sasser+Fine+Arts+Hall+Santa+Fe+College+Gainesville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/gainesville-holiday-at-santa-fe-2026/ev_955f18d75e96c6a2.jpg",
      "credit": "Photo: David Ulloa via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Jackson+N.+Sasser+Fine+Arts+Hall+Santa+Fe+College+Gainesville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/gainesville-holiday-at-santa-fe-2026/ev_63535fc1e49be984.jpg",
      "credit": "Photo: Covenant Dnp via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Jackson+N.+Sasser+Fine+Arts+Hall+Santa+Fe+College+Gainesville+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "lynn-haven-christmas-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/lynn-haven-christmas-tree-lighting-2026/ev_5764d67aed1b8a0a.jpg",
      "credit": "Photo: Nik Rimes via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Sharon+Sheffield+Park+Lynn+Haven+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/lynn-haven-christmas-tree-lighting-2026/ev_9f5e338a83ab0471.jpg",
      "credit": "Photo: Warren Cash via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Sharon+Sheffield+Park+Lynn+Haven+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/lynn-haven-christmas-tree-lighting-2026/ev_283a39c3055595c9.jpg",
      "credit": "Photo: Tony T (Old Nerd) via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Sharon+Sheffield+Park+Lynn+Haven+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "old-florida-fish-house-santa-brunch-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/old-florida-fish-house-santa-brunch-2026/ev_a42481dd70a433ff.jpg",
      "credit": "Photo: Blue Bird via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Old+Florida+Fish+House+Santa+Rosa+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/old-florida-fish-house-santa-brunch-2026/ev_81440f896cc5cb25.jpg",
      "credit": "Photo: Britton Felber via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Old+Florida+Fish+House+Santa+Rosa+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/old-florida-fish-house-santa-brunch-2026/ev_f833c3921f0d74df.jpg",
      "credit": "Photo: Britton Felber via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Old+Florida+Fish+House+Santa+Rosa+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "arts-ballet-nutcracker-parker-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/arts-ballet-nutcracker-parker-2026/ev_28dc1a96d77b47ef.jpg",
      "credit": "Photo: Tariq S. Malik, Miami, FL via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lillian+S.+Wells+Hall+at+The+Parker+Fort+Lauderdale+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/arts-ballet-nutcracker-parker-2026/ev_1c0a733057dcf227.jpg",
      "credit": "Photo: Pablo V. Gomez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lillian+S.+Wells+Hall+at+The+Parker+Fort+Lauderdale+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/arts-ballet-nutcracker-parker-2026/ev_fbc4e889a9908c9d.jpg",
      "credit": "Photo: Keith Douglas via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lillian+S.+Wells+Hall+at+The+Parker+Fort+Lauderdale+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "celtic-angels-christmas-parker-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/celtic-angels-christmas-parker-2026/ev_f20911ce9fe3a3f5.jpg",
      "credit": "Photo: Felipe Wong via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lillian+S.+Wells+Hall+at+The+Parker+Fort+Lauderdale+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/celtic-angels-christmas-parker-2026/ev_5336bf4cf4fdb6a3.jpg",
      "credit": "Photo: Katherine Vellis via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lillian+S.+Wells+Hall+at+The+Parker+Fort+Lauderdale+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/celtic-angels-christmas-parker-2026/ev_17d4bcb26273f9e2.jpg",
      "credit": "Photo: Michael Miller via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lillian+S.+Wells+Hall+at+The+Parker+Fort+Lauderdale+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "light-up-carter-park-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/light-up-carter-park-2026/ev_9b00cfecda14b2fc.jpg",
      "credit": "Photo: Selene.M via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Carter+Park+Fort+Lauderdale+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/light-up-carter-park-2026/ev_ebc88f3bb21673c7.jpg",
      "credit": "Photo: Herve Andrieu via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Carter+Park+Fort+Lauderdale+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "marathon-festival-of-trees-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/marathon-festival-of-trees-2026/ev_7df604993feddb95.jpg",
      "credit": "Photo: Jackie Garcia via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Marathon+Garden+Club+Overseas+Hwy+Marathon+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps4/marathon-festival-of-trees-2026/ev_e98acab7988941ae.jpg",
      "credit": "Photo: Herve Andrieu via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Marathon+Garden+Club+Overseas+Hwy+Marathon+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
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
  //
  // batch-2026-12-05-xmas-maps6 (part 9): Google Maps visitor photos of the exact venue for
  // Christmas cards that had no photo. Credited "Photo: <uploader> via Google Maps" (or
  // "a Google Maps visitor"), linked to the Maps listing search. Owner directed Dec 4 2026.
  // Holiday or night shots lead where they exist. Shots that are not of the event are marked
  // context venue. Every file checked by eye, no overlays, none upscaled.
  //
  "safety-harbor-tree-lighting-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/safety-harbor-tree-lighting-2026/ev_5719520886f84c7f.jpg",
      "credit": "Photo: John Casimiro via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Gazebo+at+John+Wilson+Park+Safety+Harbor+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/safety-harbor-tree-lighting-2026/ev_ac579645c19b0c91.jpg",
      "credit": "Photo: Jan S. via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Gazebo+at+John+Wilson+Park+Safety+Harbor+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/safety-harbor-tree-lighting-2026/ev_14de22fe4a161fc2.jpg",
      "credit": "Photo: Robert Adams via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Gazebo+at+John+Wilson+Park+Safety+Harbor+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "symphony-in-lights-wiregrass-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/symphony-in-lights-wiregrass-2026/ev_c95aab8fe40e18a0.jpg",
      "credit": "Photo: Rachel Ke via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=The+Shops+at+Wiregrass+Wesley+Chapel+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/symphony-in-lights-wiregrass-2026/ev_ef1ae10051032ec6.jpg",
      "credit": "Photo: JoAnn Sheehan via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=The+Shops+at+Wiregrass+Wesley+Chapel+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/symphony-in-lights-wiregrass-2026/ev_ee5ee346e2cce396.jpg",
      "credit": "Photo: Lorin Prange via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=The+Shops+at+Wiregrass+Wesley+Chapel+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "tarpon-springs-cartin-tarpon-golf-cart-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/tarpon-springs-cartin-tarpon-golf-cart-parade-2026/ev_db0d27e5462dbaf1.jpg",
      "credit": "Photo: Dana Bender via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Tarpon+Springs+Yacht+Club+Tarpon+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/tarpon-springs-cartin-tarpon-golf-cart-parade-2026/ev_0e1c3fb294854755.jpg",
      "credit": "Photo: Glenn Meyer via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Tarpon+Springs+Yacht+Club+Tarpon+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/tarpon-springs-cartin-tarpon-golf-cart-parade-2026/ev_87570c506b90cb1d.jpg",
      "credit": "Photo: Frank Bedoya via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Tarpon+Springs+Yacht+Club+Tarpon+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "tarpon-springs-holiday-boat-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/tarpon-springs-holiday-boat-parade-2026/ev_e1c404e2d6408863.jpg",
      "credit": "Photo: r sch via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Craig+Park+and+Spring+Bayou+Tarpon+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/tarpon-springs-holiday-boat-parade-2026/ev_5d7a1cc23f29c77a.jpg",
      "credit": "Photo: Inna Shalaeva via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Craig+Park+and+Spring+Bayou+Tarpon+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/tarpon-springs-holiday-boat-parade-2026/ev_775b3d12c3ae2dcc.jpg",
      "credit": "Photo: Nilda Rivera via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Craig+Park+and+Spring+Bayou+Tarpon+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/tarpon-springs-holiday-boat-parade-2026/ev_fdc63e36cea34ec2.jpg",
      "credit": "Photo: Gina Newbanks via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Craig+Park+and+Spring+Bayou+Tarpon+Springs+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "christmas-festival-and-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/christmas-festival-and-parade-2026/ev_d9e178dcfd6ed10f.jpg",
      "credit": "Photo: Christopher Price via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Flagler+Park+Okeechobee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/christmas-festival-and-parade-2026/ev_492d0205e70147c8.jpg",
      "credit": "Photo: allison wallac via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Flagler+Park+Okeechobee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/christmas-festival-and-parade-2026/ev_19d9f3ffbc06e9e3.jpg",
      "credit": "Photo: Juan Carlos Lopez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Flagler+Park+Okeechobee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/christmas-festival-and-parade-2026/ev_dfa6402011b9a750.jpg",
      "credit": "Photo: Andrew Walsh via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Flagler+Park+Okeechobee+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "classic-christmas-candlelight-jupiter-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/classic-christmas-candlelight-jupiter-2026/ev_2f4862be5a99efef.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=The+Island+Theatre+Maltz+Jupiter+Theatre+Jupiter+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "jupiter-snow-place-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/jupiter-snow-place-2026/ev_41a735a4f5198a9b.jpg",
      "credit": "Photo: Yomilla Singh via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Abacoa+Community+Park+Jupiter+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/jupiter-snow-place-2026/ev_8647f38f5253a7db.jpg",
      "credit": "Photo: Marsha Montoya via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Abacoa+Community+Park+Jupiter+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "lynn-gingerbread-holiday-concert-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/lynn-gingerbread-holiday-concert-2026/ev_07f110c126f036f5.jpg",
      "credit": "Photo: Pablo Alvarez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lynn+University+Boca+Raton+campus+Boca+Raton+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/lynn-gingerbread-holiday-concert-2026/ev_dc2a559653d10a40.jpg",
      "credit": "Photo: Nilton Domingos Marini Júnior via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lynn+University+Boca+Raton+campus+Boca+Raton+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "miracle-novecento-delray-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/miracle-novecento-delray-2026/ev_f48e337f2abeb67a.jpg",
      "credit": "Photo: Alexandria Ayala via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Novecento+Delray+Falcon+House+Delray+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/miracle-novecento-delray-2026/ev_2c9d281796d6a943.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Novecento+Delray+Falcon+House+Delray+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "port-st-lucie-festival-of-lights-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/port-st-lucie-festival-of-lights-2026/ev_6d9120a4e0d2782f.jpg",
      "credit": "Photo: Timmy Bhagwandin via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=MIDFLORIDA+Event+Center+Port+St.+Lucie+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/port-st-lucie-festival-of-lights-2026/ev_8facd7e630ac2554.jpg",
      "credit": "Photo: Kim Seng (Captain Kimo) via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=MIDFLORIDA+Event+Center+Port+St.+Lucie+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/port-st-lucie-festival-of-lights-2026/ev_07f89a7eadc8cc2f.jpg",
      "credit": "Photo: Jake Weber via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=MIDFLORIDA+Event+Center+Port+St.+Lucie+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "psl-noche-buena-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/psl-noche-buena-2026/ev_2f44ae4e62cbb792.jpg",
      "credit": "Photo: Лариса Юрьевна via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=The+Port+District+Port+St.+Lucie+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/psl-noche-buena-2026/ev_babac690f0f4705f.jpg",
      "credit": "Photo: Лариса Юрьевна via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=The+Port+District+Port+St.+Lucie+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/psl-noche-buena-2026/ev_6f56a44d5100b47a.jpg",
      "credit": "Photo: Лариса Юрьевна via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=The+Port+District+Port+St.+Lucie+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "pslinlights-at-the-port-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/pslinlights-at-the-port-2026/ev_177e6d6fa0b565f7.jpg",
      "credit": "Photo: Лариса Юрьевна via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=The+Port+District+Port+St.+Lucie+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/pslinlights-at-the-port-2026/ev_ae8891b6366104da.jpg",
      "credit": "Photo: Scouser1965 via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=The+Port+District+Port+St.+Lucie+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/pslinlights-at-the-port-2026/ev_f5e3445e395d1c91.jpg",
      "credit": "Photo: Лариса Юрьевна via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=The+Port+District+Port+St.+Lucie+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "rpb-winter-fest-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/rpb-winter-fest-2026/ev_39dce1bffb0ac060.jpg",
      "credit": "Photo: a Google Maps visitor via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Commons+Park+Royal+Palm+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/rpb-winter-fest-2026/ev_483606cb38c20cd3.jpg",
      "credit": "Photo: Stephen Balza via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Commons+Park+Royal+Palm+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/rpb-winter-fest-2026/ev_2dd2bc9a4f1e94fd.jpg",
      "credit": "Photo: Soleire Rivas via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Commons+Park+Royal+Palm+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "vero-mythical-christmas-tree-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/vero-mythical-christmas-tree-2026/ev_663e0a8c483f9d2d.jpg",
      "credit": "Photo: Mac Takach via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Vero+Beach+High+School+Performing+Arts+Center+Vero+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/vero-mythical-christmas-tree-2026/ev_636b0942e94de6ac.jpg",
      "credit": "Photo: A.L. Martin via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Vero+Beach+High+School+Performing+Arts+Center+Vero+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "clermont-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/clermont-christmas-parade-2026/ev_e89988318ee47cfc.jpg",
      "credit": "Photo: Eliza Aleksandra via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Waterfront+Park+and+Historic+Downtown+Clermont+Clermont+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/clermont-christmas-parade-2026/ev_6e0d1c34b311af10.jpg",
      "credit": "Photo: Heather Kennedy via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Waterfront+Park+and+Historic+Downtown+Clermont+Clermont+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/clermont-christmas-parade-2026/ev_83143e0e3d1b7d15.jpg",
      "credit": "Photo: Carmen Valentina Perez Aray via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Waterfront+Park+and+Historic+Downtown+Clermont+Clermont+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "haines-city-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/haines-city-christmas-parade-2026/ev_fc5c1aa4e230d91f.jpg",
      "credit": "Photo: Moses Keener via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lake+Eva+Park+Haines+City+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/haines-city-christmas-parade-2026/ev_b9a67cdd9d0fa37a.jpg",
      "credit": "Photo: David Izada Rodriguez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lake+Eva+Park+Haines+City+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/haines-city-christmas-parade-2026/ev_838bb527d2255933.jpg",
      "credit": "Photo: Sheila M via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lake+Eva+Park+Haines+City+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "holiday-pops-winter-park-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/holiday-pops-winter-park-2026/ev_311f6b427e3d8656.jpg",
      "credit": "Photo: Henrik via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Central+Park+Main+Stage+Winter+Park+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/holiday-pops-winter-park-2026/ev_b82d69cc75b31948.jpg",
      "credit": "Photo: Todd Torres via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Central+Park+Main+Stage+Winter+Park+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/holiday-pops-winter-park-2026/ev_469ad6a4b28f4b57.jpg",
      "credit": "Photo: Manel Montilla via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Central+Park+Main+Stage+Winter+Park+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "oviedo-winter-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/oviedo-winter-parade-2026/ev_db22a3fea1e35065.jpg",
      "credit": "Photo: Frank Decot via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Oviedo+Boulevard+and+Center+Lake+Park+Oviedo+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/oviedo-winter-parade-2026/ev_35c478f583b0f78d.jpg",
      "credit": "Photo: Ryan Hernandez via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Oviedo+Boulevard+and+Center+Lake+Park+Oviedo+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/oviedo-winter-parade-2026/ev_d988199623d5d366.jpg",
      "credit": "Photo: Frank Decot via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Oviedo+Boulevard+and+Center+Lake+Park+Oviedo+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps6/oviedo-winter-parade-2026/ev_00b57bb16151d043.jpg",
      "credit": "Photo: Thomas Haney via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Oviedo+Boulevard+and+Center+Lake+Park+Oviedo+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  //
  // batch-2026-12-05-xmas-maps7 (part 10): Google Maps visitor photos of the exact venue for
  // Christmas cards that had no photo. Credited "Photo: <uploader> via Google Maps" (or
  // "a Google Maps visitor"), linked to the Maps listing search. Owner directed Dec 4 2026.
  // Holiday or night shots lead where they exist. Shots that are not of the event are marked
  // context venue. Every file checked by eye, no overlays, none upscaled.
  //
  "marianna-christmas-in-wonder-land-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps7/marianna-christmas-in-wonder-land-2026/ev_cb76fddb6a282dc3.jpg",
      "credit": "Photo: nigel rudolph via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Downtown+Marianna+%2F+Madison+Street+Park+Marianna+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "pcb-optimist-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps7/pcb-optimist-christmas-parade-2026/ev_2fb4a50775ffe1de.jpg",
      "credit": "Photo: Anaiil Sauri via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Front+Beach+Road+and+Pier+Park+Panama+City+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps7/pcb-optimist-christmas-parade-2026/ev_a32bcabbe38fe2bf.jpg",
      "credit": "Photo: Patrice Janelle Harding via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Front+Beach+Road+and+Pier+Park+Panama+City+Beach+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "lakewood-ranch-holiday-of-the-arts-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps7/lakewood-ranch-holiday-of-the-arts-2026/ev_17bf94e05ffb9d22.jpg",
      "credit": "Photo: Main Street At Lakewood Ranch",
      "href": "https://www.google.com/maps/search/?api=1&query=Main+Street+at+Lakewood+Ranch+Lakewood+Ranch+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "lwr-christmas-on-main-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps7/lwr-christmas-on-main-2026/ev_43e8b3e16a20d7bb.jpg",
      "credit": "Photo: John Tamburro via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lakewood+Ranch+Main+Street+Lakewood+Ranch+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps7/lwr-christmas-on-main-2026/ev_9dcd518b0aa5db14.jpg",
      "credit": "Photo: Kellie Demmler via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Lakewood+Ranch+Main+Street+Lakewood+Ranch+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    }
  ],
  "christmas-classical-candlelight-clearwater-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps7/christmas-classical-candlelight-clearwater-2026/ev_cbe90ea1db44613f.jpg",
      "credit": "Photo: North Bay Community Church",
      "href": "https://www.google.com/maps/search/?api=1&query=North+Bay+Community+Church+Clearwater+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  "wellington-holiday-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps7/wellington-holiday-parade-2026/ev_923f1f238af4b3eb.jpg",
      "credit": "Photo: Richard Gallant via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Forest+Hill+Boulevard+Wellington+Trace+to+Ken+Adams+Way%3B+Holiday+Park+at+Wellington+Amphitheater+Wellington+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-maps7/wellington-holiday-parade-2026/ev_3bc7aeccbe74f34d.jpg",
      "credit": "Photo: Richard Gallant via Google Maps",
      "href": "https://www.google.com/maps/search/?api=1&query=Forest+Hill+Boulevard+Wellington+Trace+to+Ken+Adams+Way%3B+Holiday+Park+at+Wellington+Amphitheater+Wellington+FL",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "context": "venue"
    }
  ],
  //
  // batch-2026-12-05-xmas-cc1 (part 11): openly licensed Wikimedia Commons photos for four
  // street parades that had no photo. Each photo is of the exact street named in the event's
  // own route text (Palafox Street, Main Street Sarasota, Main Street Crestview, Main Street
  // High Springs). The Pensacola cover is a US Navy public domain photo of the parade itself.
  // Credited "Photo: <author> via Wikimedia Commons (<license>)", linked to the Commons file
  // page. CC BY-SA 3.0, CC BY-SA 4.0 or public domain only. Every file viewed, none upscaled.
  //
  "spectrum-pensacola-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-cc1/spectrum-pensacola-christmas-parade-2026/ev_c3e49c866a2490d1.jpg",
      "credit": "Photo: Eric Rowley, U.S. Navy via Wikimedia Commons (Public domain)",
      "href": "https://commons.wikimedia.org/wiki/File:2013_Pensacola_Christmas_Parade_131214-N-LD780-097.jpg",
      "license": "Public domain",
      "license_url": "https://creativecommons.org/publicdomain/mark/1.0/",
      "author": "Eric Rowley, U.S. Navy",
      "photo_year": 2013,
      "subject": "event"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-cc1/spectrum-pensacola-christmas-parade-2026/ev_ed491143885da94d.jpg",
      "credit": "Photo: Infrogmation of New Orleans via Wikimedia Commons (CC BY-SA 3.0)",
      "href": "https://commons.wikimedia.org/wiki/File:PensacolaPalafoxAug2008RexTheater.jpg",
      "license": "CC BY-SA 3.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/3.0/",
      "author": "Infrogmation of New Orleans",
      "photo_year": 2008,
      "subject": "venue",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-cc1/spectrum-pensacola-christmas-parade-2026/ev_0491317690aeddbf.jpg",
      "credit": "Photo: Infrogmation of New Orleans via Wikimedia Commons (CC BY-SA 3.0)",
      "href": "https://commons.wikimedia.org/wiki/File:PensacolaPalafoxAug2008ChurchView.jpg",
      "license": "CC BY-SA 3.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/3.0/",
      "author": "Infrogmation of New Orleans",
      "photo_year": 2008,
      "subject": "venue",
      "context": "venue"
    }
  ],
  "sarasota-holiday-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-cc1/sarasota-holiday-parade-2026/ev_465e30a907da7ea9.jpg",
      "credit": "Photo: Ebyabe via Wikimedia Commons (CC BY-SA 3.0)",
      "href": "https://commons.wikimedia.org/wiki/File:Sarasota_FL_Downtown_HD_Kress_Bldg02.jpg",
      "license": "CC BY-SA 3.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/3.0/",
      "author": "Ebyabe",
      "photo_year": 2011,
      "subject": "venue",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-cc1/sarasota-holiday-parade-2026/ev_ad4f5a7c0219b790.jpg",
      "credit": "Photo: Ebyabe via Wikimedia Commons (CC BY-SA 3.0)",
      "href": "https://commons.wikimedia.org/wiki/File:Sarasota_FL_Downtown_HD_American_Natl_Bank01.jpg",
      "license": "CC BY-SA 3.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/3.0/",
      "author": "Ebyabe",
      "photo_year": 2011,
      "subject": "venue",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-cc1/sarasota-holiday-parade-2026/ev_0de17b6b91c0b7f8.jpg",
      "credit": "Photo: Ebyabe via Wikimedia Commons (CC BY-SA 3.0)",
      "href": "https://commons.wikimedia.org/wiki/File:Sarasota_FL_Downtown_HD_Worths_Block01.jpg",
      "license": "CC BY-SA 3.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/3.0/",
      "author": "Ebyabe",
      "photo_year": 2011,
      "subject": "venue",
      "context": "venue"
    }
  ],
  "crestview-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-cc1/crestview-christmas-parade-2026/ev_69b4c6b002200f35.jpg",
      "credit": "Photo: Ebyabe via Wikimedia Commons (CC BY-SA 3.0)",
      "href": "https://commons.wikimedia.org/wiki/File:Crestview_Main_St_Hist_Dist03.jpg",
      "license": "CC BY-SA 3.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/3.0/",
      "author": "Ebyabe",
      "photo_year": 2008,
      "subject": "venue",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-cc1/crestview-christmas-parade-2026/ev_fd3cc4ed28c857dc.jpg",
      "credit": "Photo: Ebyabe via Wikimedia Commons (CC BY-SA 3.0)",
      "href": "https://commons.wikimedia.org/wiki/File:Crestview_Main_St_Hist_Dist04.jpg",
      "license": "CC BY-SA 3.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/3.0/",
      "author": "Ebyabe",
      "photo_year": 2008,
      "subject": "venue",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-cc1/crestview-christmas-parade-2026/ev_28cd051364c80bac.jpg",
      "credit": "Photo: Ebyabe via Wikimedia Commons (CC BY-SA 3.0)",
      "href": "https://commons.wikimedia.org/wiki/File:Crestview_Main_St_Hist_Dist02.jpg",
      "license": "CC BY-SA 3.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/3.0/",
      "author": "Ebyabe",
      "photo_year": 2008,
      "subject": "venue",
      "context": "venue"
    }
  ],
  "high-springs-christmas-parade-2026": [
    {
      "src": "/place-photos/batch-2026-12-05-xmas-cc1/high-springs-christmas-parade-2026/ev_4128eef5d215d527.jpg",
      "credit": "Photo: Michael Rivera via Wikimedia Commons (CC BY-SA 4.0)",
      "href": "https://commons.wikimedia.org/wiki/File:2014_Christmas_tree_on_US27,_High_Springs.JPG",
      "license": "CC BY-SA 4.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/4.0/",
      "author": "Michael Rivera",
      "photo_year": 2014,
      "subject": "venue",
      "context": "venue"
    },
    {
      "src": "/place-photos/batch-2026-12-05-xmas-cc1/high-springs-christmas-parade-2026/ev_eec7d6ded79f7ca3.jpg",
      "credit": "Photo: Excel23 via Wikimedia Commons (CC BY-SA 4.0)",
      "href": "https://commons.wikimedia.org/wiki/File:HighSpringsFLDowntown.jpg",
      "license": "CC BY-SA 4.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/4.0/",
      "author": "Excel23",
      "photo_year": 2018,
      "subject": "venue",
      "context": "venue"
    }
  ],
  // batch 2026-12-07-events: Commons venue covers for events with no stored photo.
  // Each credit names the author and the licence. No email. No dash.
  "reliaquest-bowl-tampa-2026": [
    {
      "src": "/place-photos/batch-2026-12-07-events/reliaquest-bowl-tampa-2026/ev_e84080c098ccf6cc.jpg",
      "credit": "Bernard Gagnon, CC BY SA 3.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Raymond_James_Stadium02.JPG",
      "license": "CC BY SA 3.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
      "author": "Bernard Gagnon",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Raymond James Stadium"
    }
  ],
  "cosmic-baseball-jacksonville-2027-03-20": [
    {
      "src": "/place-photos/batch-2026-12-07-events/cosmic-baseball-jacksonville-2027-03-20/ev_fedcb7fbfa87c000.jpg",
      "credit": "Michael Rivera, CC BY SA 3.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Baseball_Grounds_of_Jacksonville_looking_over_fence_at_infield_from_East.JPG",
      "license": "CC BY SA 3.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
      "author": "Michael Rivera",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of VyStar Ballpark"
    }
  ],
  "janet-jackson-control-40-sunrise-2026": [
    {
      "src": "/place-photos/batch-2026-12-07-events/janet-jackson-control-40-sunrise-2026/ev_cfcb0b32ecae0f9f.jpg",
      "credit": "Elliot from Castro Valley, California, USA, CC BY 2.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:BankAtlantic_Center.jpg",
      "license": "CC BY 2.0",
      "license_url": "https://creativecommons.org/licenses/by/2.0",
      "author": "Elliot from Castro Valley, California, USA",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Amerant Bank Arena"
    }
  ],
  "beer-bourbon-and-bbq-festival-tampa-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events/beer-bourbon-and-bbq-festival-tampa-2027/ev_c6a6c6e07d64c0c3.jpg",
      "credit": "Michelle Maria, CC BY 3.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Curtis_Hixon_Park_Tampa_Florida_United_States_-_panoramio_(2).jpg",
      "license": "CC BY 3.0",
      "license_url": "https://creativecommons.org/licenses/by/3.0",
      "author": "Michelle Maria",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Curtis Hixon Park"
    }
  ],
  "palm-beach-food-and-wine-festival-2026": [
    {
      "src": "/place-photos/batch-2026-12-07-events/palm-beach-food-and-wine-festival-2026/ev_0c0e03b7b387bf1c.jpg",
      "credit": "Mjrmtg, CC BY 4.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Palm_Beach_County_Convention_Center,_West_Palm_Beach.jpg",
      "license": "CC BY 4.0",
      "license_url": "https://creativecommons.org/licenses/by/4.0",
      "author": "Mjrmtg",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Palm Beach County Convention Center"
    }
  ],
  "galbani-taste-of-little-italy-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events/galbani-taste-of-little-italy-2027/ev_b2ec6c2c65650ce0.jpg",
      "credit": "Formulanone, CC BY SA 3.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:TraditionSquare-Jan2009.jpg",
      "license": "CC BY SA 3.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
      "author": "Formulanone",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Tradition Square"
    }
  ],
  "fiesta-day-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events/fiesta-day-2027/ev_b6d4981198099c9d.jpg",
      "credit": "Pokemonprime, CC BY 4.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Stein_Building,_1619_E_7th_Ave,_Ybor_City,_Florida.jpg",
      "license": "CC BY 4.0",
      "license_url": "https://creativecommons.org/licenses/by/4.0",
      "author": "Pokemonprime",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of 7th Avenue, Ybor City"
    }
  ],
  "taste-of-st-augustine-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events/taste-of-st-augustine-2027/ev_34d9920e0ea5b660.jpg",
      "credit": "Michael Rivera, CC BY SA 4.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:St._Augustine_Amphitheatre_from_Sec_302.jpg",
      "license": "CC BY SA 4.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
      "author": "Michael Rivera",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of St. Augustine Amphitheatre"
    }
  ],
  "community-nutcracker-jacksonville-2026": [
    {
      "src": "/place-photos/batch-2026-12-07-events/community-nutcracker-jacksonville-2026/ev_f9fcffa7ad2c3f43.jpg",
      "credit": "Michael Rivera, CC BY SA 4.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Ceiling,_Florida_Theatre.JPG",
      "license": "CC BY SA 4.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
      "author": "Michael Rivera",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Florida Theatre"
    }
  ],
  "st-george-island-brewfest-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events/st-george-island-brewfest-2027/ev_9499a0e5e4e4f0dc.jpg",
      "credit": "Balon Greyjoy, CC0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:St._George_Lighthouse_Entrance.jpg",
      "license": "CC0",
      "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
      "author": "Balon Greyjoy",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Lighthouse Park"
    }
  ],
  "cure-bowl-orlando-2026": [
    {
      "src": "/place-photos/batch-2026-12-07-events/cure-bowl-orlando-2026/ev_96968b6bcdbb2b69.jpg",
      "credit": "elisfkc from Orlando, FL, United States, CC BY SA 2.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:ECU_at_UCF_(37066103843).jpg",
      "license": "CC BY SA 2.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/2.0",
      "author": "elisfkc from Orlando, FL, United States",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Acrisure Bounce House (UCF)"
    }
  ],
  "olustee-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events/olustee-festival-2027/ev_6060850d4d80a8a8.jpg",
      "credit": "Michael Rivera, CC BY SA 4.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Darby_Pavilion,_Wilson_Park,_Lake_City.jpg",
      "license": "CC BY SA 4.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
      "author": "Michael Rivera",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Darby Pavilion, Downtown Lake City"
    }
  ],
  "lincoln-road-holiday-festival-2026": [
    {
      "src": "/place-photos/batch-2026-12-07-events/lincoln-road-holiday-festival-2026/ev_c2a9ad6c64216028.jpg",
      "credit": "Tamanoeconomico, CC BY SA 4.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Morris_Lapidus_Fountain_(Lincoln_Road_Mall).jpg",
      "license": "CC BY SA 4.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
      "author": "Tamanoeconomico",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Lincoln Road"
    }
  ],
  "florida-craft-brew-and-wingfest-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events/florida-craft-brew-and-wingfest-2027/ev_a21ebce7e3f90f3d.jpg",
      "credit": "Whitecotton1, CC BY SA 4.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Barber_Bridge_from_Royal_Palm_Pointe.jpg",
      "license": "CC BY SA 4.0",
      "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
      "author": "Whitecotton1",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Royal Palm Pointe"
    }
  ],
  // batch 2026-12-07-events2: cover first, then the rest of the gallery.
  // Credits are the manifest lines, unchanged.
  "ignite-broward-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/ignite-broward-2027/ev_0f16b3bb78d4f425.jpg",
      "credit": "Photo: ignitebroward.com",
      "href": "https://www.ignitebroward.com/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Public spaces across Broward County"
    }
  ],
  "turtlefest-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/turtlefest-2027/ev_a5525280d11b0696.jpg",
      "credit": "Photo: marinelife.org",
      "href": "https://marinelife.org/turtlefest/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Loggerhead Marinelife Center"
    },
    {
      "src": "/place-photos/batch-2026-12-07-events2/turtlefest-2027/ev_ab565622a936a743.jpg",
      "credit": "Photo: marinelife.org",
      "href": "https://marinelife.org/turtlefest/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Loggerhead Marinelife Center"
    }
  ],
  "florida-keys-celtic-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/florida-keys-celtic-festival-2027/ev_720de94ba4a56366.jpg",
      "credit": "Photo: floridakeyscelticfestival.com",
      "href": "https://floridakeyscelticfestival.com/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Marathon Community Park"
    }
  ],
  "florida-manatee-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/florida-manatee-festival-2027/ev_9cc45d1e3eff6767.jpg",
      "credit": "Photo: gomanateefest.com",
      "href": "https://www.gomanateefest.com/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Downtown Crystal River"
    }
  ],
  "wings-over-ocala-air-show-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/wings-over-ocala-air-show-2027/ev_41b2abd9d987d3e1.jpg",
      "credit": "Photo: wingsoverocalaflorida.com",
      "href": "https://www.wingsoverocalaflorida.com/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Ocala International Airport"
    }
  ],
  "islamorada-island-fest-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/islamorada-island-fest-2027/ev_b00607068c8d0b0f.jpg",
      "credit": "Photo: islamoradachamber.com",
      "href": "https://islamoradachamber.com/island-fest/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Founders Park"
    }
  ],
  "st-barbara-greek-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/st-barbara-greek-festival-2027/ev_96560f0f4d2b33c0.jpg",
      "credit": "Photo: stbarbarafestival.org",
      "href": "https://stbarbarafestival.org/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of St. Barbara Greek Orthodox Church"
    }
  ],
  "spirit-of-the-buffalo-pow-wow-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/spirit-of-the-buffalo-pow-wow-2027/ev_71f9e9a6b6b2af7f.jpg",
      "credit": "Photo: spiritofthebuffalopowwow.com",
      "href": "https://spiritofthebuffalopowwow.com/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of International Market World Flea and Farmers Market"
    }
  ],
  "emerald-coast-cruizin-car-show-spring-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/emerald-coast-cruizin-car-show-spring-2027/ev_0000332524694d96.jpg",
      "credit": "Photo: emeraldcoastcruizin.com",
      "href": "https://emeraldcoastcruizin.com/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Aaron Bessant Park"
    }
  ],
  "jack-kazanzas-star-orlando-2026": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/jack-kazanzas-star-orlando-2026/ev_464e1612979dfcfd.jpg",
      "credit": "Photo: orlando.gov",
      "href": "https://www.orlando.gov/Events/Jack-Kazanzas-Star-2026",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Orange Avenue at Pine Street"
    }
  ],
  "seminole-heights-sunday-market-2026-12-13": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/seminole-heights-sunday-market-2026-12-13/ev_ecf0642d4fceb039.jpg",
      "credit": "Photo: tampabaymarkets.com",
      "href": "https://www.tampabaymarkets.com/seminole-heights-sunday-market",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of American Legion Post 111"
    }
  ],
  "everglades-seafood-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/everglades-seafood-festival-2027/ev_e6e0c0a2f1c52474.jpg",
      "credit": "Photo: evergladesseafoodfestival.org",
      "href": "https://evergladesseafoodfestival.org/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Downtown Everglades City"
    },
    {
      "src": "/place-photos/batch-2026-12-07-events2/everglades-seafood-festival-2027/ev_10124032b864cc44.jpg",
      "credit": "Photo: evergladesseafoodfestival.org",
      "href": "https://evergladesseafoodfestival.org/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Downtown Everglades City"
    }
  ],
  "jeff-dunham-inappropriate-contact-pensacola-2026": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/jeff-dunham-inappropriate-contact-pensacola-2026/ev_bef0f8ece073c6f0.jpg",
      "credit": "Photo: pensacolabaycenter.com",
      "href": "https://www.pensacolabaycenter.com/events/detail/jeff-dunham-2",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Pensacola Bay Center"
    }
  ],
  "sanford-porchfest-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/sanford-porchfest-2027/ev_7864e0e1d4d9e8e0.jpg",
      "credit": "Photo: sanfordporchfest.org",
      "href": "https://www.sanfordporchfest.org/about",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Historic Downtown Sanford"
    }
  ],
  "formula-1-miami-grand-prix-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/formula-1-miami-grand-prix-2027/ev_b3072ceb0f4c21b9.jpg",
      "credit": "Photo: f1miamigp.com",
      "href": "https://f1miamigp.com/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Miami International Autodrome (Hard Rock Stadium campus)"
    },
    {
      "src": "/place-photos/batch-2026-12-07-events2/formula-1-miami-grand-prix-2027/ev_a3eb7fb6272b2520.jpg",
      "credit": "Photo: f1miamigp.com",
      "href": "https://f1miamigp.com/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Miami International Autodrome (Hard Rock Stadium campus)"
    }
  ],
  "fiddler-crab-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/fiddler-crab-festival-2027/ev_dc3d9763b350fe2b.jpg",
      "credit": "Photo: steinhatcheechamber.com",
      "href": "https://steinhatcheechamber.com/fiddler-crab-festival/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Steinhatchee Community Center"
    },
    {
      "src": "/place-photos/batch-2026-12-07-events2/fiddler-crab-festival-2027/ev_e9f2114f74d4d8d8.jpg",
      "credit": "Photo: steinhatcheechamber.com",
      "href": "https://steinhatcheechamber.com/fiddler-crab-festival/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Steinhatchee Community Center"
    }
  ],
  "downtown-art-fair-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/downtown-art-fair-2027/ev_8c9c9c393aa207c3.jpg",
      "credit": "Photo: naplesart.org",
      "href": "https://www.naplesart.org/downtown-art-fair",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Cambier Park"
    }
  ],
  "westshore-marina-sunday-market-2026-12-27": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/westshore-marina-sunday-market-2026-12-27/ev_1edcdc6ac62b7971.jpg",
      "credit": "Photo: tampabaymarkets.com",
      "href": "https://www.tampabaymarkets.com/sunday-market-at-westshore-marina-district",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Westshore Marina District"
    }
  ],
  "water-street-sunday-market-2026-12-20": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/water-street-sunday-market-2026-12-20/ev_f26674743674e9cc.jpg",
      "credit": "Photo: tampabaymarkets.com",
      "href": "https://www.tampabaymarkets.com/water-street-sunday-market",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Water Street Tampa"
    },
    {
      "src": "/place-photos/batch-2026-12-07-events2/water-street-sunday-market-2026-12-20/ev_31393919333311d1.jpg",
      "credit": "Chiefmiz, CC0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:AsherTampa.jpg",
      "license": "CC0",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Water Street Tampa"
    }
  ],
  "sunshine-market-midtown-2026-12-26": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/sunshine-market-midtown-2026-12-26/ev_3c1c5b72517379d9.jpg",
      "credit": "Photo: tampabaymarkets.com",
      "href": "https://www.tampabaymarkets.com/sunshine-market-at-midtown",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Midtown Commons"
    }
  ],
  "floral-city-strawberry-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/floral-city-strawberry-festival-2027/ev_1c3546f2c686c6ce.jpg",
      "credit": "Photo: gostrawberryfest.com",
      "href": "https://www.gostrawberryfest.com/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Floral Park"
    },
    {
      "src": "/place-photos/batch-2026-12-07-events2/floral-city-strawberry-festival-2027/ev_a28894b63e1ebcf0.jpg",
      "credit": "Photo: gostrawberryfest.com",
      "href": "https://www.gostrawberryfest.com/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Floral Park"
    }
  ],
  "thunder-beach-spring-rally-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/thunder-beach-spring-rally-2027/ev_134dce82886c1a86.jpg",
      "credit": "Photo: thunderbeachproductions.com",
      "href": "https://thunderbeachproductions.com/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Frank Brown Park"
    }
  ],
  "light-up-bsp-2026": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/light-up-bsp-2026/ev_664e1b3b8cd0d09e.jpg",
      "credit": "Photo: bonnetspringspark.com",
      "href": "https://bonnetspringspark.com/event/light-up-bsp-dec-18-2026/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Bonnet Springs Park"
    },
    {
      "src": "/place-photos/batch-2026-12-07-events2/light-up-bsp-2026/ev_20ccd9d4d2f1793c.jpg",
      "credit": "Photo: bonnetspringspark.com",
      "href": "https://bonnetspringspark.com/event/light-up-bsp-dec-18-2026/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Bonnet Springs Park"
    },
    {
      "src": "/place-photos/batch-2026-12-07-events2/light-up-bsp-2026/ev_98a4b072c9862494.jpg",
      "credit": "Photo: bonnetspringspark.com",
      "href": "https://bonnetspringspark.com/event/light-up-bsp-dec-18-2026/",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Bonnet Springs Park"
    }
  ],
  "brooksville-tangerine-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/brooksville-tangerine-festival-2027/ev_d88e9b9b9ed5d347.jpg",
      "credit": "Photo: welovebvl.org",
      "href": "https://www.welovebvl.org/bvl-tangerine-festival",
      "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)",
      "subject": "event",
      "context": "event",
      "alt": "Photo of Historic Downtown Brooksville"
    }
  ],
  "belleview-founders-day-celebration-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/belleview-founders-day-celebration-2027/ev_0f269094b090c094.jpg",
      "credit": "Photo: Kenneth Fey via Google Maps",
      "href": "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1sCIHM0ogKEICAgIDRpqiStQE!2e10!4m2!3m1!1s0x88e7d1c319d6b32f:0x9e18ec2174cf16d8",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Lake Lillian"
    }
  ],
  "central-florida-scottish-highland-games-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/central-florida-scottish-highland-games-2027/ev_9eca63f276b664f0.jpg",
      "credit": "Photo: Central Winds Park via Google Maps",
      "href": "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1sCIHM0ogKEICAgICau66Wcg!2e10!4m2!3m1!1s0x88e76c680c9bbdef:0xf27ffaa7144e1732",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Central Winds Park"
    }
  ],
  "coquina-beach-seafood-and-music-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/coquina-beach-seafood-and-music-festival-2027/ev_07071a182c64260e.jpg",
      "credit": "Photo: Manatee County Parks via Google Maps",
      "href": "https://www.mymanatee.org/connect/locations/location-details/coquina-beach",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Coquina Beach"
    }
  ],
  "florida-keys-seafood-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/florida-keys-seafood-festival-2027/ev_3e3fdab28585a29f.jpg",
      "credit": "Photo: Chloe Zimmerman via Google Maps",
      "href": "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1sCIHM0ogKEICAgIDy5oS8ugE!2e10!4m2!3m1!1s0x88d1b749c7fdaa35:0x4e93ab97d7268d8f",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Truman Waterfront Park"
    }
  ],
  "florida-renaissance-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/florida-renaissance-festival-2027/ev_b3caaa764d4f36c8.jpg",
      "credit": "Photo: Cheniece White via Google Maps",
      "href": "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1sCIHM0ogKEICAgID0m7bzBA!2e10!4m2!3m1!1s0x88d91cfa40775d01:0xa9b495ffa2effbf1",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Quiet Waters Park"
    }
  ],
  "fort-myers-seafood-and-music-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/fort-myers-seafood-and-music-festival-2027/ev_e2e2c8c6347b7e64.jpg",
      "credit": "Photo: Robert Banach via Google Maps",
      "href": "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1sCIHM0ogKEICAgIDC5b6DBA!2e10!4m2!3m1!1s0x88db41e44deb0f85:0xd24609062540cbf6",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Centennial Park"
    }
  ],
  "lauderdale-food-and-wine-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/lauderdale-food-and-wine-festival-2027/ev_80c0f98e8cbc9acd.jpg",
      "credit": "Photo: Lisa P via Google Maps",
      "href": "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1sCIHM0ogKEICAgIDe7JCCpgE!2e10!4m2!3m1!1s0x88d901f4168d9d31:0x66749bcc7909070b",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Las Olas Oceanside Park"
    }
  ],
  "manatee-county-seafood-and-music-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/manatee-county-seafood-and-music-festival-2027/ev_e0c09ca8f0f0d0d9.jpg",
      "credit": "Photo: Manatee County Parks via Google Maps",
      "href": "https://www.mymanatee.org/connect/locations/location-details/gt-bray-park",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of G.T. Bray Park"
    }
  ],
  "miami-beach-pride-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/miami-beach-pride-festival-2027/ev_fd7e68b07e9ae0f4.jpg",
      "credit": "Pietro, CC BY SA 3.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:LummusParkMiamiBeach-Seashore.JPG",
      "license": "CC BY SA 3.0",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Lummus Park"
    }
  ],
  "naples-winter-wine-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/naples-winter-wine-festival-2027/ev_48d89c8e8e8eb233.jpg",
      "credit": "Photo: The Ritz Carlton Naples, Tiburón via Google Maps",
      "href": "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1sCIABIhBX1GMENECk-zdhhqHMcSwp!2e10!4m2!3m1!1s0x88db1c3cbcafd5d5:0x53048b82f91122f7",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of The Ritz-Carlton Naples, Tiburon"
    }
  ],
  "pier-60-sugar-sand-festival-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/pier-60-sugar-sand-festival-2027/ev_b8dc9c4f47464f5f.jpg",
      "credit": "Jana Taylor, CC BY SA 3.0, via Wikimedia Commons",
      "href": "https://commons.wikimedia.org/wiki/File:Pier_60_at_Clearwater,_FL_2016_-_panoramio.jpg",
      "license": "CC BY SA 3.0",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Pier 60 Park"
    }
  ],
  "tampa-fine-art-show-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/tampa-fine-art-show-2027/ev_d2d2f063f1b0b27f.jpg",
      "credit": "Photo: City of Tampa Parks via Google Maps",
      "href": "https://www.tampa.gov/parks-and-recreation/featured-parks/cotanchobee-park",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Cotanchobee Fort Brooke Park"
    }
  ],
  "tampa-taco-fest-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/tampa-taco-fest-2027/ev_c3c08468e185696b.jpg",
      "credit": "Photo: City of Tampa Parks via Google Maps",
      "href": "https://www.tampa.gov/parks-and-recreation/featured-parks/al-lopez",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Al Lopez Park"
    }
  ],
  "wellen-park-festival-of-the-arts-2027": [
    {
      "src": "/place-photos/batch-2026-12-07-events2/wellen-park-festival-of-the-arts-2027/ev_f268a6363cf8f6b0.jpg",
      "credit": "Photo: Andy Hart via Google Maps",
      "href": "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1sCIHM0ogKEICAgMDw2unJNw!2e10!4m2!3m1!1s0x88c357e2424c0525:0x6a4c8443a4023d84",
      "license": "venue photo, used to promote the venue's own event, owner directed Dec 4 2026",
      "subject": "venue",
      "context": "venue",
      "alt": "Photo of Downtown Wellen"
    }
  ],
  // batch 2026-12-14 holiday shelf: verified venue photos so these cards skip the client photo lookup.
  // Commons files were opened and kept only when they show that venue. Official resort photos were already reviewed in batch 2026-11-23.
  "leslie-odom-jr-christmas-tour-sarasota-2026": [
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/leslie-odom-jr-christmas-tour-sarasota-2026/hs_77bc828193077dfd.jpg", "credit": "Murphy, CC BY-SA 4.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Van_Wezel_Performing_Arts_Hall.jpg", "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0", "author": "Murphy", "subject": "venue", "context": "venue", "alt": "Photo of Van Wezel Performing Arts Hall" }
  ],
  "trans-siberian-orchestra-tampa-2026": [
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/trans-siberian-orchestra-tampa-2026/hs_79850cd4fa9a4ce0.jpg", "credit": "Miosotis Jade, CC BY-SA 4.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Amalie_Arena,_Tampa.jpg", "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0", "author": "Miosotis Jade", "subject": "venue", "context": "venue", "alt": "Photo of Benchmark International Arena" }
  ],
  "benchmark-tso-ghosts-of-christmas-eve-2026": [
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/benchmark-tso-ghosts-of-christmas-eve-2026/hs_79850cd4fa9a4ce0.jpg", "credit": "Miosotis Jade, CC BY-SA 4.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Amalie_Arena,_Tampa.jpg", "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0", "author": "Miosotis Jade", "subject": "venue", "context": "venue", "alt": "Photo of Benchmark International Arena" }
  ],
  "seminole-heights-candlelight-carols-2026": [
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/seminole-heights-candlelight-carols-2026/hs_8fdffe211e7184f0.jpg", "credit": "TampAGS, CC BY-SA 3.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Seminole_Heights_United_Methodist_Church.jpg", "license": "CC BY-SA 3.0", "license_url": "https://creativecommons.org/licenses/by-sa/3.0", "author": "TampAGS", "subject": "venue", "context": "venue", "alt": "Photo of Seminole Heights United Methodist Church" }
  ],
  "titusville-pritchard-house-victorian-christmas-2026": [
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/titusville-pritchard-house-victorian-christmas-2026/hs_3306a3da446d6441.jpg", "credit": "Ebyabe, CC BY 2.5, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Titusville_Pritchard_House06.jpg", "license": "CC BY 2.5", "license_url": "https://creativecommons.org/licenses/by/2.5", "author": "Ebyabe", "subject": "venue", "context": "venue", "alt": "Photo of the Pritchard House" }
  ],
  "lakes-park-holiday-express-2026": [
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/lakes-park-holiday-express-2026/hs_daf2ee9321cc80e2.jpg", "credit": "Sanibel sun, CC BY-SA 4.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Lakes_Park_Train_Village_2021.jpg", "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0", "author": "Sanibel sun", "subject": "venue", "context": "venue", "alt": "Photo of the Lakes Park train village" },
    { "src": "/place-photos/batch-2026-12b/ChIJbTdu29E_24gRK68-KIMT5iw/pl_0532bb5ddd343f21.jpg", "credit": "Miosotis Jade, CC BY-SA 4.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Lakes_Regional_Park_01.jpg", "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0", "author": "Miosotis Jade", "subject": "venue", "context": "venue", "alt": "Photo of Lakes Regional Park" }
  ],
  "wakulla-springs-christmas-cruise-2026": [
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/wakulla-springs-christmas-cruise-2026/hs_d80dfe32d2392af9.jpg", "credit": "Ebyabe, CC BY-SA 3.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Wakulla_Springs_SP_lodge05.JPG", "license": "CC BY-SA 3.0", "license_url": "https://creativecommons.org/licenses/by-sa/3.0", "author": "Ebyabe", "subject": "venue", "context": "venue", "alt": "Photo of the Lodge at Wakulla Springs" }
  ],
  "white-tie-christmas-pensacola-2026": [
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/white-tie-christmas-pensacola-2026/hs_800fdb59e6c57bd9.jpg", "credit": "JOE, CC BY-SA 2.5, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Pensacola_Civic_Center_2007.jpg", "license": "CC BY-SA 2.5", "license_url": "https://creativecommons.org/licenses/by-sa/2.5", "author": "JOE", "subject": "venue", "context": "venue", "alt": "Photo of the Pensacola Bay Center" },
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/white-tie-christmas-pensacola-2026/hs_57e679e3cccb68c9.jpg", "credit": "Ebyabe, CC BY-SA 3.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Pensacola_FL_civic_center01.jpg", "license": "CC BY-SA 3.0", "license_url": "https://creativecommons.org/licenses/by-sa/3.0", "author": "Ebyabe", "subject": "venue", "context": "venue", "alt": "Photo of the Pensacola Bay Center" }
  ],
  "boca-raton-gumbo-limbo-aglow-2026": [
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/boca-raton-gumbo-limbo-aglow-2026/hs_9934c76089103176.jpg", "credit": "Infrogmation of New Orleans, CC BY 3.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Gumbo_Limbo_boardwalk_1.JPG", "license": "CC BY 3.0", "license_url": "https://creativecommons.org/licenses/by/3.0", "author": "Infrogmation of New Orleans", "subject": "venue", "context": "venue", "alt": "Photo of the Gumbo Limbo boardwalk" },
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/boca-raton-gumbo-limbo-aglow-2026/hs_1ec540b256b10012.jpg", "credit": "Infrogmation of New Orleans, CC BY 3.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Gumbo_Limbo_tower_view_Intracoastal.JPG", "license": "CC BY 3.0", "license_url": "https://creativecommons.org/licenses/by/3.0", "author": "Infrogmation of New Orleans", "subject": "venue", "context": "venue", "alt": "Photo of Gumbo Limbo Nature Center" }
  ],
  "gulf-breeze-christmas-zoobilee-2026": [
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/gulf-breeze-christmas-zoobilee-2026/hs_20238c315ed6dff3.jpg", "credit": "Britt Reints, CC BY 2.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Two_macaws_-Gulf_Breeze_Zoo,_Gulf_Breeze,_Florida,_USA-8a.jpg", "license": "CC BY 2.0", "license_url": "https://creativecommons.org/licenses/by/2.0", "author": "Britt Reints", "subject": "venue", "context": "venue", "alt": "Photo of macaws at Gulf Breeze Zoo" },
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/gulf-breeze-christmas-zoobilee-2026/hs_e95cd4c753d54021.jpg", "credit": "Britt Reints, CC BY-SA 2.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Gorillas_at_Gulf_Breeze_Zoo.jpg", "license": "CC BY-SA 2.0", "license_url": "https://creativecommons.org/licenses/by-sa/2.0", "author": "Britt Reints", "subject": "venue", "context": "venue", "alt": "Photo of the gorilla habitat at Gulf Breeze Zoo" }
  ],
  "orlando-ballet-nutcracker-2026": [
    { "src": "/place-photos/batch-2026-12g/ChIJ001Ra3p754gRq1bFeHUUxXY/pl_f12eb2e09b76c51b.jpg", "credit": "Farragutful, CC BY-SA 4.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Seneff_Arts_Plaza_at_Christmas.jpg", "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0", "author": "Farragutful", "subject": "venue", "context": "venue", "alt": "Photo of holiday lights at the Dr. Phillips Center" },
    { "src": "/place-photos/batch-2026-12g/ChIJ001Ra3p754gRq1bFeHUUxXY/pl_b6340740f1fc1158.jpg", "credit": "Elisfkc, CC BY-SA 4.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Dr._Phillips_Center_Pics_03.jpg", "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0", "author": "Elisfkc", "subject": "venue", "context": "venue", "alt": "Photo of the Dr. Phillips Center" }
  ],
  "leslie-odom-jr-christmas-tour-west-palm-beach-2026": [
    { "src": "/place-photos/batch-2026-11j/ballet-palm-beach-nutcracker-2026/xmas_03864cb8eca4a98e.jpg", "credit": "Mjrmtg, CC BY 4.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Kravis_Center_for_the_Performing_Arts,_West_Palm_Beach.jpg", "license": "CC BY 4.0", "license_url": "https://creativecommons.org/licenses/by/4.0", "author": "Mjrmtg", "subject": "venue", "context": "venue", "alt": "Photo of the Kravis Center" },
    { "src": "/place-photos/batch-2026-11j/ballet-palm-beach-nutcracker-2026/xmas_ec72566de2177033.jpg", "credit": "Farragutful, CC BY-SA 4.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Kravis_Center_for_the_Performing_Arts.jpg", "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0", "author": "Farragutful", "subject": "venue", "context": "venue", "alt": "Photo of the Kravis Center" }
  ],
  "ChIJg-jF3Ihqw4gRNJ0QhK4Ywsg": [
    { "src": "/place-photos/batch-2026-11-23-allcards/ChIJg-jF3Ihqw4gRNJ0QhK4Ywsg/of_738ce86c8945fd2a.jpg", "credit": "Photo: Lido Beach Resort", "href": "https://lidobeachresort.com/", "license": "venue photo, used to promote the venue, owner directed Dec 4 2026", "author": "Lido Beach Resort", "subject": "venue", "context": "venue", "alt": "Photo of Lido Beach Resort" },
    { "src": "/place-photos/batch-2026-11-23-allcards/ChIJg-jF3Ihqw4gRNJ0QhK4Ywsg/of_3749803af5e1cb43.jpg", "credit": "Photo: Lido Beach Resort", "href": "https://lidobeachresort.com/", "license": "venue photo, used to promote the venue, owner directed Dec 4 2026", "author": "Lido Beach Resort", "subject": "venue", "context": "venue", "alt": "Photo of the Lido Beach Resort lobby" }
  ],
  "ChIJpYzyJX4Tw4gR7Eisirbe6xI": [
    { "src": "/place-photos/batch-2026-11-23-allcards/ChIJpYzyJX4Tw4gR7Eisirbe6xI/of_83ebbc7391cc7351.jpg", "credit": "Photo: Zota Beach Resort", "href": "https://www.zotabeachresort.com/", "license": "venue photo, used to promote the venue, owner directed Dec 4 2026", "author": "Zota Beach Resort", "subject": "venue", "context": "venue", "alt": "Photo of Zota Beach Resort" }
  ],
  "ChIJm6Hgb-Uf24gRnUlaEGL_Rzo": [
    { "src": "/place-photos/batch-2026-11-23-allcards/ChIJm6Hgb-Uf24gRnUlaEGL_Rzo/of_71d21f134cc2818b.jpg", "credit": "Photo: The Oasis", "href": "https://theoasisnaples.com/26523-2/", "license": "venue photo, used to promote the venue, owner directed Dec 4 2026", "author": "The Oasis", "subject": "venue", "context": "venue", "alt": "Photo of The Oasis decorated for Christmas" }
  ],
  "ChIJ9ZH_S2DX5ogRuHT6TGyD3mE": [
    { "src": "/place-photos/batch-2026-11-23-allcards/ChIJ9ZH_S2DX5ogRuHT6TGyD3mE/of_1c3176492b1c1999.jpg", "credit": "Photo: The Shores Resort and Spa", "href": "https://www.shoresresort.com/", "license": "venue photo, used to promote the venue, owner directed Dec 4 2026", "author": "The Shores Resort and Spa", "subject": "venue", "context": "venue", "alt": "Photo of The Shores Resort and Spa" }
  ],
  "enchant-stpete-2026": [
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/enchant-stpete-2026/hs_ad05bb3e93ffd7f8.jpg", "credit": "Photo: Navid Baraty, Enchant Christmas", "href": "https://www.enchantchristmas.com/st-petersburg/", "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)", "author": "Navid Baraty", "subject": "event", "context": "event", "alt": "Photo of the Enchant Christmas light maze inside Tropicana Field" },
    { "src": "/place-photos/batch-2026-12-14-holiday-shelf/enchant-stpete-2026/hs_0f465d954b05c3e3.jpg", "credit": "Photo: Navid Baraty, Enchant Christmas", "href": "https://www.enchantchristmas.com/st-petersburg/", "license": "organizer photo, used to promote the organizer's own event, owner directed (no permission emails)", "author": "Navid Baraty", "subject": "event", "context": "event", "alt": "Photo of the Enchant Christmas maze and skating trail inside Tropicana Field" }
  ],
  "florida-orchestra-classical-christmas-2026": [
    { "src": "/place-photos/batch-2026-11-23-places-c/ChIJ3ZX1ojHhwogRax2BPnPZt8M/cc_f58dc98aa5028890.jpg", "credit": "Taylor Bennett Jordan, CC BY-SA 4.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:Mahaffey_Theater.jpg", "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0", "author": "Taylor Bennett Jordan", "subject": "venue", "context": "venue", "alt": "Photo of the Mahaffey Theater" },
    { "src": "/place-photos/batch-2026-11-23-places-c/ChIJ3ZX1ojHhwogRax2BPnPZt8M/cc_f75d94dabc4a43b0.jpg", "credit": "Ebyabe, CC BY-SA 3.0, via Wikimedia Commons", "href": "https://commons.wikimedia.org/wiki/File:St._Petersburg_FL_Mahaffey_Theater01.jpg", "license": "CC BY-SA 3.0", "license_url": "https://creativecommons.org/licenses/by-sa/3.0", "author": "Ebyabe", "subject": "venue", "context": "venue", "alt": "Photo of the Mahaffey Theater from the lawn" }
  ],
  // batch 2026-12-23 lights: homepage Christmas lights cards whose only image
  // was a dead /api/photo lookup or a blank tile. Official venue/organizer photos.
  "winter-wonder-lights-dover-2026": [
    { "src": "/place-photos/batch-2026-12-23-lights/winter-wonder-lights-dover-2026/ww_cinderella.jpg", "credit": "Photo: Sunkissed Acres", "href": "https://www.thesunkissedacres.com/gallery/", "license": "venue photo, used to promote the venue's own event, owner directed", "author": "Sunkissed Acres", "subject": "event", "context": "event", "alt": "Cinderella carriage and horse outlined in lights at Winter Wonder Lights, Sunkissed Acres" },
    { "src": "/place-photos/batch-2026-12-23-lights/winter-wonder-lights-dover-2026/ww_dragonfly.jpg", "credit": "Photo: Sunkissed Acres", "href": "https://www.thesunkissedacres.com/gallery/", "license": "venue photo, used to promote the venue's own event, owner directed", "author": "Sunkissed Acres", "subject": "event", "context": "event", "alt": "Green dragonfly light sculpture on the Winter Wonder Lights trail at Sunkissed Acres" },
    { "src": "/place-photos/batch-2026-12-23-lights/winter-wonder-lights-dover-2026/ww_onceupon.jpg", "credit": "Photo: Sunkissed Acres", "href": "https://www.thesunkissedacres.com/gallery/", "license": "venue photo, used to promote the venue's own event, owner directed", "author": "Sunkissed Acres", "subject": "event", "context": "event", "alt": "Once upon a time light sign at Winter Wonder Lights, Sunkissed Acres" }
  ],
  "pasco-celebration-of-lights-shady-hills-2026": [
    { "src": "/place-photos/batch-2026-12-23-lights/pasco-celebration-of-lights-shady-hills-2026/pc_arch.jpg", "credit": "Photo: Pasco Celebration of Lights", "href": "https://www.pascocelebrationoflights.com/", "license": "organizer photo, used to promote the organizer's own event, owner directed", "author": "Pasco Celebration of Lights", "subject": "event", "context": "event", "alt": "North Pole entrance arch at Pasco Celebration of Lights" },
    { "src": "/place-photos/batch-2026-12-23-lights/pasco-celebration-of-lights-shady-hills-2026/pc_bus.jpg", "credit": "Photo: Pasco Celebration of Lights", "href": "https://www.pascocelebrationoflights.com/", "license": "organizer photo, used to promote the organizer's own event, owner directed", "author": "Pasco Celebration of Lights", "subject": "event", "context": "event", "alt": "School bus covered in Christmas lights at Pasco Celebration of Lights" },
    { "src": "/place-photos/batch-2026-12-23-lights/pasco-celebration-of-lights-shady-hills-2026/pc_usa.jpg", "credit": "Photo: Pasco Celebration of Lights", "href": "https://www.pascocelebrationoflights.com/", "license": "organizer photo, used to promote the organizer's own event, owner directed", "author": "Pasco Celebration of Lights", "subject": "event", "context": "event", "alt": "God Bless the USA light display at Pasco Celebration of Lights" },
    { "src": "/place-photos/batch-2026-12-23-lights/pasco-celebration-of-lights-shady-hills-2026/pc_pavilion.jpg", "credit": "Photo: Pasco Celebration of Lights", "href": "https://www.pascocelebrationoflights.com/", "license": "organizer photo, used to promote the organizer's own event, owner directed", "author": "Pasco Celebration of Lights", "subject": "event", "context": "event", "alt": "Festive pavilion at Pasco Celebration of Lights" }
  ],
  "babcock-ranch-holiday-lit-path-2026": [
    { "src": "/place-photos/batch-2026-12-23-lights/babcock-ranch-holiday-lit-path-2026/br_lake.jpg", "credit": "Photo: Babcock Ranch", "href": "https://babcockranch.com/gallery/holiday-lights-2024/", "license": "organizer photo, used to promote the organizer's own event, owner directed", "author": "Babcock Ranch", "subject": "event", "context": "event", "alt": "Holiday light sculptures reflecting on Lake Babcock at Founder's Square" },
    { "src": "/place-photos/batch-2026-12-23-lights/babcock-ranch-holiday-lit-path-2026/br_square.jpg", "credit": "Photo: Babcock Ranch", "href": "https://babcockranch.com/gallery/holiday-lights-2024/", "license": "organizer photo, used to promote the organizer's own event, owner directed", "author": "Babcock Ranch", "subject": "event", "context": "event", "alt": "Aerial view of Founder's Square lit for Hometown Holidays at Babcock Ranch" }
  ],
  // batch 2026-12-24 nearby tickets: the Sarasota NUTCRACKER! card on Things
  // to book nearby had only a dead /api/photo venue lookup, so the card
  // painted the Ballet tile. Official production photos from nutcracker.com.
  "van-wezel-nutcracker-magical-christmas-ballet-2026": [
    { "src": "/place-photos/batch-2026-12-24-nearby-tickets/van-wezel-nutcracker-magical-christmas-ballet-2026/nb_snowflakes.jpg", "credit": "Photo: NUTCRACKER! Magical Christmas Ballet", "href": "https://nutcracker.com/gallery/", "license": "organizer photo, used to promote the organizer's own event, owner directed", "author": "NUTCRACKER! Magical Christmas Ballet", "subject": "event", "context": "event", "alt": "Snowflakes dancers in white tutus on the NUTCRACKER! Magical Christmas Ballet stage" },
    { "src": "/place-photos/batch-2026-12-24-nearby-tickets/van-wezel-nutcracker-magical-christmas-ballet-2026/nb_clara_dream.jpg", "credit": "Photo: NUTCRACKER! Magical Christmas Ballet", "href": "https://nutcracker.com/gallery/", "license": "organizer photo, used to promote the organizer's own event, owner directed", "author": "NUTCRACKER! Magical Christmas Ballet", "subject": "event", "context": "event", "alt": "Clara leaping in a white dress during the dream scene of NUTCRACKER! Magical Christmas Ballet" },
    { "src": "/place-photos/batch-2026-12-24-nearby-tickets/van-wezel-nutcracker-magical-christmas-ballet-2026/nb_nutcracker.jpg", "credit": "Photo: NUTCRACKER! Magical Christmas Ballet", "href": "https://nutcracker.com/gallery/", "license": "organizer photo, used to promote the organizer's own event, owner directed", "author": "NUTCRACKER! Magical Christmas Ballet", "subject": "event", "context": "event", "alt": "The Nutcracker in a red uniform saluting on the NUTCRACKER! Magical Christmas Ballet stage" },
    { "src": "/place-photos/batch-2026-12-24-nearby-tickets/van-wezel-nutcracker-magical-christmas-ballet-2026/nb_party_tree.jpg", "credit": "Photo: NUTCRACKER! Magical Christmas Ballet", "href": "https://nutcracker.com/gallery/", "license": "organizer photo, used to promote the organizer's own event, owner directed", "author": "NUTCRACKER! Magical Christmas Ballet", "subject": "event", "context": "event", "alt": "The Christmas party scene with the tree and dancers in NUTCRACKER! Magical Christmas Ballet" }
  ],
});
