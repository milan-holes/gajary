---
title: "Landmarks"
type: place
summary: "Public buildings, shops and pubs: address, map id, what is special about them and how the game draws them."
updated: 2026-12-29
---

# Landmarks

"Data" means walls and roof come from the map file, "front" that a shop front or extra parts are added in `src/world/HeroLandmarks.ts`,
"rooms" that the building [can be entered](enterable-buildings.md).

| Building | Where | Id | Drawn by |
|---|---|---|---|
| Kostol Zvestovania Pána, church | Hlavná 92, origin of the coordinates | 69870508 | `Church.ts`; outline, eaves, ridge from lidar, front and tower after photos |
| Churchyard wall, four corner chapels, gate, Calvary | Around the church | 386539235 to 386539238 | `Church.ts` |
| Obecný úrad; post office behind it | Hlavná 105 (67 in the audit and in mission texts) | 69871598; 7000000532 | `TownHall.ts` |
| COOP Jednota, centre; butcher U Býka | Hlavná | 69871708 | front, rooms |
| COOP Jednota, east | Záhradná 38 | 69871937 | front, rooms, parcel lockers beside it |
| Hostinec U Čermáka | Hlavná 54 | 69871118 | [covered terrace and entrance](enterable-buildings.md#u-čermáka) on Hlavná |
| Pizzeria Kino, former cinema | Gráfova 1A | 904706064 | front, pergola |
| DHZO Gajary, fire station | Skuteckého | 69870151 | front, 19.5 m steel hose tower |
| Spoločenský dom, culture house | Skuteckého 59 | 69871494 | rooms |
| Zdravotné stredisko, health centre | Skuteckého | 308706278 | data and sign; ice-cream kiosk nearby |
| Block of flats | Beside the culture house | 1463401347 | data |
| School, two wings; canteen; gym | Skuteckého | 69870351, 69871633; 1459934438; 69871189 | [School page](school.md); all can be entered |
| Kindergarten ([garden](../architecture/winter-and-night.md#kindergarten)) | Hlavná 147 | 69872187 | data |
| Dom smútku, funeral hall | Levárska 19A | 7000002366 | rooms |
| Stand; shed with tables; Matelko pub | [Stadium](stadium.md) | 69872391; 69872333; 7000001441 | rooms |
| KOVIAN, s.r.o. | North end of Športová | 69872363, 69871286 | [front, flags and red totem](kovian-crossing.md) after pictures of 2026, another totem at Športová 18 |
| Transformer tower Ts-1, red-brown | Záhradná, near 75 | 69871518, estimated | data and `SeenPlaces.ts` |
| Company yard: gabions, digger, solar panels | Továrenská 15 | | `SeenPlaces.ts`, layout estimated |
| Building supplies, store and shop | Levárska 94 | 904706072, 69870857 | data and signs |
| Ponds Habán | Pivovar, west | OSM areas | `Ponds.ts`; gazebo and signpost from OSM |
| [Špek](spek.md) | North of the village | OSM areas | `Ponds.ts` |
| Kaplnka Blahoslavenej Panny Márie | Eastern end of Hlavná | 1154716096 | entirely by hand |

Addresses follow the audit and OSM. The culture house has number 59 in OSM and 440 in the
[audit](../sources/streetview-audit.md); 440 is probably the register number, not confirmed. The same may explain 105 and 67 for the
municipal office.

**Church:** the levels of front and tower are read from a photo with an error of about 5 %. That gives 50 m to the top of the cross; the municipal board says 60 m. Why the photo
holds: [Pictures on the web](../sources/web-pictures.md#how-lengths-were-read). The inside can be [visited](enterable-buildings.md#the-church). Heights of the choir are estimated, the figures of the Calvary much simplified. The churchyard really lies higher than the street; the ground of the game is
flat, so a paved ramp leads down behind the gate.

**Municipal office:** two storeys, yellow with white frames, eight axes, small pediment, brown windows, one small plate beside the door. The large signs of earlier versions were invented and are gone, as
the user noticed. The two short sides follow the pattern of the front (estimated). The post office is a plain grey wing with barred windows and a small yellow sign.

**Library:** OSM still has "Obecná knižnica" at Hlavná 86 (69870721); the [municipality](../sources/municipality-website.md) says it moved to the
culture house. The municipality holds. The game has the library room in the culture house; the builder drops the old name (`NAMES_GONE`).

See also [Streets](streets.md) and [World building](../architecture/world-building.md).
