---
title: "Landmarks"
type: place
summary: "Public buildings, shops and pubs: address, map id, what is special about them and how the game draws them."
updated: 2026-12-25
---

# Landmarks

"Data" means walls and roof come from the map file, "front" that a shop front or extra parts are added in `src/world/HeroLandmarks.ts`,
"rooms" that the building [can be entered](enterable-buildings.md).

| Building | Where | Id | Drawn by |
|---|---|---|---|
| Kostol Zvestovania Pána, church | Hlavná 92, origin of the coordinates | 69870508 | data; tower 60 m, nave 15 m after the municipal information board |
| Churchyard bastions, four chapels | Around the church | 386539235 to 386539238 | data |
| Obecný úrad and post office | Hlavná 105 (67 in the audit and in mission texts) | 69871598 | front, with the flower-skirt figure |
| COOP Jednota, centre | Hlavná | 69871708 | front |
| COOP Jednota, east | Záhradná 47 | 69871937 | front, parcel lockers beside it |
| Hostinec U Čermáka | Hlavná 53 | 69871118 | front, timber pergola |
| Pizzeria Kino, former cinema | Gráfova 1A | 904706064 | front, pergola |
| DHZO Gajary, fire station | Skuteckého | 69870151 | front, 19.5 m steel hose tower |
| Spoločenský dom, culture house | Skuteckého 59 | 69871494 | rooms |
| Zdravotné stredisko, health centre | Skuteckého | 308706278 | data and sign; ice-cream kiosk nearby |
| Block of flats | Beside the culture house | 1463401347 | data |
| School, two wings; canteen; gym | Skuteckého | 69870351, 69871633; 1459934438; 69871189 | data; north wing, lobby and gym: rooms |
| Kindergarten | Hlavná 147 | 69872187 | data |
| Dom smútku, funeral hall | Levárska 19A | 7000002366 | rooms |
| Stand; Matelko pub | [Stadium](stadium.md) | 69872391; 7000001441 | rooms |
| KOVIAN, s.r.o. | North end of Športová | 69872363, 69871286 | front, red and white totem at Športová 18 |
| Transformer tower Ts-1, red-brown | Záhradná, near 75 | 69871518, estimated | data and `SeenPlaces.ts` |
| Company yard: gabions, digger, solar panels | Továrenská 15 | | `SeenPlaces.ts`, layout estimated |
| Building supplies, store and shop | Levárska 94 | 904706072, 69870857 | data and signs |
| Ponds Habán | Pivovar, west | OSM areas | `Ponds.ts`; gazebo and signpost from OSM |
| [Špek](spek.md) | North of the village | OSM areas | `Ponds.ts` |
| Kaplnka Blahoslavenej Panny Márie | Eastern end of Hlavná | 1154716096 | entirely by hand |

Addresses follow the audit and OSM. The culture house has number 59 in OSM and 440 in the
[audit](../sources/streetview-audit.md); 440 is probably the register number, not confirmed. The same may explain 105 and 67 for the
municipal office.

**Library:** OSM still has "Obecná knižnica" at Hlavná 86 (69870721); the [municipality](../sources/municipality-website.md) says it moved to the
culture house. The municipality holds. The game has the library room in the culture house; the builder drops the old name (`NAMES_GONE`).

See also [Streets](streets.md) and [World building](../architecture/world-building.md).
