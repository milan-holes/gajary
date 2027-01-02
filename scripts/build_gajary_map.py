#!/usr/bin/env python3
"""
Compile raw OpenStreetMap Overpass data for Gajary, Slovakia into a compact,
game-ready JSON dataset (public/data/gajary-map.json) with metric local
coordinates centered on Kostol Zvestovania Pána (48.46667, 16.92399).
"""

import json
import math
import os
import sys

import place_looks
import place_windows

HERE = os.path.dirname(os.path.abspath(__file__))
RAW_PATH = os.path.join(HERE, "gajary_osm_raw.json")
WEST_PATH = os.path.join(HERE, "gajary_osm_west.json")   # Pivovar beyond the bus terminus, made by extend_west.py
WATER_PATH = os.path.join(HERE, "gajary_osm_water.json")  # Špek and other water the first extract left out (OpenStreetMap, 2026-12-25)
AERIAL_PATH = os.path.join(HERE, "gajary_aerial_attributes.json")
SUPPLEMENT_PATH = os.path.join(HERE, "gajary_building_supplement.json")
ROAD_ADJUSTMENTS_PATH = os.path.join(HERE, "gajary_road_adjustments.json")
LIDAR_RESULT_PATH = os.path.join(HERE, "gajary_lidar_buildings.json")
PLOT_FENCES_PATH = os.path.join(HERE, "gajary_plot_fences.json")  # made by derive_plot_fences.py
GRAVES_PATH = os.path.join(os.path.dirname(PLOT_FENCES_PATH), "gajary_graves.json")
PARCELS_PATH = os.path.join(HERE, "gajary_parcels.json")
OPENINGS_PATH = os.path.join(HERE, "gajary_fence_openings.json")
SEEN_FENCES_PATH = os.path.join(HERE, "gajary_fences_seen.json")
SEEN_WINDOWS_PATH = os.path.join(HERE, "gajary_windows_seen.json")
WEST_TREES_PATH = os.path.join(HERE, "gajary_trees_west.json")   # derive_aerial_attributes.py on the wider map, x < WEST_EDGE
WAYS_IN_PATH = os.path.join(HERE, "gajary_ways_in.json")   # derive_ways_in.py: paved ground before the walls on a street
WEST_EDGE = -818.0
OUT_PATH = os.path.join(HERE, "../public/data/gajary-map.json")

LAT0 = 48.46667
LON0 = 16.92399
COS_LAT = math.cos(math.radians(LAT0))
METERS_PER_DEG = 111320.0

# Playable bounds in meters around Gajary center
MIN_X, MAX_X = -1280.0, 1120.0
MIN_Z, MAX_Z = -1050.0, 800.0


def to_xz(lat: float, lon: float):
    x = (lon - LON0) * METERS_PER_DEG * COS_LAT
    z = -(lat - LAT0) * METERS_PER_DEG
    return round(x, 2), round(z, 2)


# Individual buildings read off the stored Street View frames (references/streetview/frames).
# Only what is visible in a frame belongs here: wall colour, eave height, roof form.
# "eave" is measured in the frame with the map outlines laid over it and overrides the lidar height.
OBSERVED = {
    # Štúrova 25 & 27 (reality report + July 2026 Street View cFMaAIcPAUL1uppdVOyYmA): 2-storey semi-detached + attic gable + basement garages; front in SeenHouses.ts
    69871402: {"wall": "#e6e5e0", "roofColor": "#b85e3e", "storeys": 2, "door": 0},
    69870414: {"wall": "#e6e5e0", "roofColor": "#b85e3e", "storeys": 2},
    # Crossing on Športová before KOVIAN, four Street View pictures of July 2026 sent by the user; what is on the walls is in src/world/Sportova.ts
    69871286: {"wall": "#55585e", "blank": "all"},                             # KOVIAN, number 40, anthracite cladding
    69871178: {"wall": "#c9c1b1", "blank": "all"},                             # Športová 38, block of flats, grey-beige render
    69871069: {"wall": "#f1efea", "blank": "all", "roofColor": "#b8553a"},     # Športová 36, white and salmon, orange tiles
    308004697: {"wall": "#c9a05e", "blank": "all", "roofColor": "#9a5846"},    # Športová 33, ochre
    69871664: {"wall": "#ecd2c2", "gable": "#ba8b84", "roofColor": "#8b766f", "base": "#b0604a", "bays": 3, "blank": "sides"},   # Športová 42, cream street wall, pink gable
    # Corner of Športová and Skuteckého, three Street View pictures of July 2026 sent by the user; roofs and details in src/world/Fuco.ts
    69872383: {"wall": "#f0eee4", "roofColor": "#c4553a", "blank": "all"},     # FUČO Barber Studio
    7000001997: {"wall": "#ece9df", "roofColor": "#cf6f49"},                   # east part of the same row, under the same ridge
    69870841: {"wall": "#dd938b", "gable": "#b7a9a2", "facade": "wideWhite", "eave": 4.1, "roofColor": "#8b9196"},   # Športová 16A, pink
    309092432: {"wall": "#ebe7dd", "door": 0, "facade": "raisedBrown", "eave": 4.7, "roofColor": "#8a7268"},  # 1. mája 10, white, raised on a dark brick plinth
    # "blank": walls without generated windows, their real openings are in SeenHouses.ts; "sides" leaves the street front alone
    69870262: {"wall": "#dfa892", "eave": 5.4, "storeys": 1, "blank": "sides"},   # 1. mája 8, peach
    309092430: {"wall": "#f1efea", "eave": 5.0},                        # 1. mája 13, white
    69872172: {"wall": "#ece9e1", "eave": 5.0},                         # 1. mája 15, white
    69872188: {"wall": "#ece9e1", "facade": "raisedWhite", "eave": 4.65, "roofColor": "#b8694a"},    # 1. mája 17, white, orange tiles
    69872364: {"wall": "#efe0d8", "dormer": 1, "eave": 5.0, "facade": "wideWhite", "bays": 2},                # Gagarinova 36, pale pink, wide dormer
    69871534: {"wall": "#dcd8cf", "eave": 4.0, "blank": "sides"},                         # Gagarinova 38, weathered white gable
    69872141: {"wall": "#f0e3b6", "blank": "all", "roofColor": "#b98a72"},                              # Mládežnícka 21, cream
    309097108: {"wall": "#d8d4cb", "eave": 3.5, "blank": "sides"},                        # Mládežnícka 23, weathered white
    69872356: {"eave": 6.6, "storeys": 2},                      # Pivovar 52, from the air: wide dormers lift the mean height, so the measured eave comes out a storey too high
    69871999: {"wall": "#e8e4da", "eave": 3.45, "facade": "wideWhite", "bays": 2, "base": "#a39c90"},   # Továrenská 2, two wide white windows, stone plinth
    309186402: {"wall": "#dbe6d0", "roof": "gable", "eave": 3.5, "facade": "wideWhite"},  # Gagarinova 17, pale mint gable, white window
    309186403: {"wall": "#dbb39b", "roof": "gable"},             # Gagarinova 19, salmon render
    69872195: {"wall": "#8fb2cf"},                              # Hlavná 96, light blue gable
    69871966: {"wall": "#e6cdbb"},                              # Gráfova 1, peach
    # The long two-storey block behind it: one roof, beige-pink render
    69871716: {"wall": "#dcc6b8", "storeys": 2, "facade": "wideWhite", "roofColor": "#8a5a4c"},
    69870981: {"wall": "#dcc6b8", "storeys": 2, "facade": "wideWhite", "roofColor": "#8a5a4c"},
    69872057: {"wall": "#dcc6b8", "storeys": 2, "facade": "wideWhite", "roofColor": "#8a5a4c"},
    69870717: {"wall": "#dcc6b8", "storeys": 2, "facade": "wideWhite", "roofColor": "#8a5a4c"},
    69871708: {"wall": "#efe3ce", "roofColor": "#a5857a"},      # COOP on Hlavná, cream, brownish-pink roof
    69871496: {"wall": "#b9b2a6"},                              # Hlavná 109, grey render
    69870939: {"wall": "#b9b2a6"},                              # Hlavná 111, grey render
    307671401: {"wall": "#b8b2a4", "h": 3.4, "roof": "hip", "roofSlope": 0.6}, # Hlavná 107
    69871242: {"wall": "#b4cda8", "door": 0, "eave": 5.8, "storeys": 1, "facade": "wideWhite", "base": "#7d9a76", "balcony": 1, "bays": 3},   # Hlavná 217 / Pivovar corner, mint, dark green base, balcony door in the middle
    69872307: {"wall": "#e3a996", "roof": "hip", "eave": 3.1},          # Pivovar 2, salmon bungalow
    69871860: {"wall": "#c3bab5"},                              # Továrenská 4, bare grey render
    771889763: {"wall": "#ece9e1", "eave": 3.3},                # Levárska 60, white
    309522760: {"wall": "#ece6dc", "eave": 4.3, "roofColor": "#9a7560"},                # Záhradná 64, white
    771889821: {"wall": "#e4e4e1"},                             # Štúrova 66, light grey
    69871820: {"wall": "#ded5bf", "door": 0, "facade": "raisedBrown", "eave": 5.05, "roofColor": "#8d6a5c", "bays": 2, "base": "#a8776a", "skylight": 1, "blank": "sides"}, # Štefánikova 12, brown windows and basement
    69871670: {"wall": "#e7e0d4", "roof": "gable"},             # Štefánikova 15, white render
    69871422: {"wall": "#ece9e1", "eave": 3.65, "roofColor": "#b5553c"},                             # Na Riadku 97B, white
    69871169: {"wall": "#e8e4d9", "h": 3.2, "roofSlope": 0.6},  # Na Riadku 97
    771889831: {"wall": "#eeebe4", "h": 3.0, "roofSlope": 0.6},  # Na Riadku 97A
    308706278: {"wall": "#f0eee9", "h": 3.4, "roof": "gable"},  # Zdravotné stredisko, low, red roof
    1463401347: {"wall": "#eceae6", "h": 11.6, "roof": "gable", "kind": "apartments", "storeys": 4, "base": "#b9b6b0"},  # white block, four rows of windows, grey ground floor
    69871598: {"wall": "#ecd27a", "roofColor": "#a4503c"},     # Obecný úrad, yellow (photo on gajary.sk), red tiles (orthophoto)
    69871494: {"wall": "#e6dec1", "h": 7.2, "roof": "gable"},   # Spoločenský dom, red gabled roof
    69872187: {"wall": "#ece7da", "h": 3.8, "roof": "flat", "kind": "kindergarten"},  # Materská škola
    # Seen from above: white rendered walls, tiled roofs hipped at both ends
    69870351: {"wall": "#f1eee6", "h": 7.8, "roof": "hip"},     # ZŠ, south wing
    69871633: {"wall": "#f1eee6", "h": 7.8, "roof": "hip"},     # ZŠ, north wing
    1459934438: {"wall": "#efece4", "h": 4.6, "roof": "gable"}, # Školská jedáleň
    69871189: {"wall": "#f3f1ec", "h": 7.0, "roof": "flat"},    # Telocvičňa, dark low roof with parapet
    # From the air: flat-roofed offices behind the canal, 13.6 m high in the survey
    308338743: {"kind": "commercial"},                          # Pivovar 71
    # The street photo at Záhradná 47 looks past it: small tower of brick and render. Height estimated.
    69871518: {"wall": "#b0765a", "eave": 6.2, "roofColor": "#6d5a50"},   # transformer Ts-1, number 1063
    # Corner of Skuteckého and Mládežnícka, two street pictures of July 2026 the user put into issue 5; places of the chimneys from the orthophoto
    69870519: {"wall": "#f0efea", "door": 0, "bays": 3, "roofColor": "#8b857d", "skylight": 2, "blank": "sides", "gable": "#7f8380", "chimney": [-167.6, -384.0, "#a4694f"]},   # Skuteckého 90
    309097121: {"wall": "#c9c8bb", "roofColor": "#86827a", "chimney": [-158.1, -391.8, "#a8806a"]},                       # Mládežnícka 2
    309097120: {"wall": "#ece6dd", "roofColor": "#a3614d", "chimney": [-149.0, -401.9, "#d5d5d2"]},                       # Mládežnícka 4
    69872249: {"wall": "#ece9e1", "eave": 6.4, "storeys": 2},    # Skuteckého 46, flat-roofed two-storey cube
    69872334: {"wall": "#ecebe7", "storeys": 1},                 # Pivovar 56, white, wooden gable, one floor under the roof (pano M-4Wd4I0U4bGsLKEL_RaBg)
    308004685: {"wall": "#dedcd5"},                              # Športová 70, grey-white block of three floors
}

# The same for buildings OpenStreetMap does not have, by a point inside them.
OBSERVED_AT = [
    (140.3, -532.0, {"wall": "#3c4046", "blank": "all"}),               # KOVIAN, glazed corner block
    (182.7, -510.7, {"wall": "#55585e", "blank": "all"}),               # KOVIAN, east end of the front
    (127.0, -455.1, {"blank": "all", "door": 0}),                       # yard side of Mládežnícka 37, stands behind the wall on Športová
    (385.4, 189.5, {"kind": "shed", "wall": "#f2efe9", "roofColor": "#a73c42"}),   # covered terrace of U Čermáka: no chimney, red roof like the house (picture of 2024)
    (827.0, 11.5, {"wall": "#dbe6d0", "eave": 3.5, "kind": "house", "blank": "all"}),   # street end of Gagarinova 17, windows in SeenHouses.ts, pale green gable
    (91.9, -500.8, {"wall": "#a87f69"}),                                # brick gable behind the pink wall, Športová
    (-229.1, -345.5, {"wall": "#e6e6e3", "roofColor": "#4a4d50"}),      # white and grey building with a dark roof at the Štúrova fork
    (-6.17, -516.01, {"wall": "#f0e3b6", "roof": "mono", "roofColor": "#b98a72"}),   # lean-to of Mládežnícka 21, hidden behind the wall with the door
    (71.5, 118.6, {"wall": "#b7b1a2", "door": 0}),                      # post office behind the municipal office, grey-beige (photo on gajary.sk)
    (-141.2, -386.5, {"wall": "#ece6dd", "roofColor": "#a3614d"}), (-141.0, -392.5, {"wall": "#ece6dd", "roofColor": "#a3614d"}), (-141.6, -399.0, {"wall": "#ece6dd", "roofColor": "#a3614d"}),   # rear parts of Mládežnícka 4
    (435.1, -11.2, {"wall": "#aba196", "eave": 3.3, "roof": "mono"}),                   # bare concrete garage, Záhorácka 25
]

# Roofs on Mládežnícka the survey cuts up wrongly, drawn after the aerial photos of 2020-08-22 (ridges, 0.25 m per pixel) and 2024-08-23 (colours). Corners are read
# off the photo within about half a metre; heights of ridges stay close to the survey. A wing is four corners, ridge from the middle of the last and first corner to
# the middle of the second and third (a lean-to is low along the first two), the height of the ridge over the eave, and 1 or 2 for an end inside the house.
_REAR_13 = [-85.3, -495.0, -97.0, -506.3, -104.2, -498.8, -92.5, -487.5, 3.1, 1]
_ROOF_32 = [84.5, -454.0, 99.5, -443.2, 93.4, -434.7, 78.4, -445.5, 2.9, 0]
# Štúrova 25 & 27: shared symmetric gabled roof running NNW-SSE, eave 6.4 m + rise 3.6 m = 10.0 m peak (July 2026 Street View cFMaAIcPAUL1uppdVOyYmA)
_STUROVA_25 = [-248.31, -290.76, -242.9, -303.85, -230.08, -298.51, -235.49, -285.42, 3.6, 64]
SEEN_ROOFS = {
    # Pivovar 56: the survey has a flat roof at 9.6 m, the picture a wide gable towards the street over one floor; eave and rise estimated
    69872334: {"roof": "gable", "h": 3.2, "roofColor": "#6f625c", "wings": [[-1135.65, 60.79, -1134.52, 70.43, -1116.49, 68.29, -1117.62, 58.65, 4.3, 64]]},
    69871402: {"roof": "gable", "h": 6.4, "roofColor": "#b85e3e", "wings": [_STUROVA_25]},
    69870414: {"roof": "gable", "h": 6.4, "roofColor": "#b85e3e", "wings": [_STUROVA_25]},
    # FUČO: the gable is 9.45 m wide on the orthophoto, 0.8 m more than the survey gave; the roof itself is drawn in src/world/Fuco.ts. Heights: ridge line and doors in
    # the pictures, which agree with the 8.9 m the survey has for the top of the tower. What the survey took for a shed between the houses is the south end of 16A.
    69872383: {"roof": "gable", "h": 3.8, "pts": [[162.47, -42.72], [175.43, -39.25], [177.61, -47.37], [175.72, -47.88], [175.4, -49.05], [164.91, -51.85]],
               "wings": [[164.91, -51.85, 177.9, -48.35, 175.43, -39.25, 162.47, -42.72, 4.1, 12]]},
    7000001995: None,
    7000001997: {"h": 3.8, "wings": [[182.73, -36.77, 175.35, -38.75, 178.29, -49.77, 185.68, -47.8, 4.1, 72]]},
    69870841: {"h": 4.1, "pts": [[165.37, -51.71], [170.81, -50.26], [174.87, -64.44], [175.17, -64.36], [175.42, -65.37], [169.44, -66.92]],
               "wings": [[175.16, -65.44, 170.81, -50.26, 165.37, -51.71, 169.44, -66.92, 3.1, 40]]},
    7000001268: {"roof": "flat", "h": 2.7, "roofColor": "#d9d8d2"},                                                    # white flat annex of 11
    69870540: {"roof": "gable", "wings": [[-137.2, -447.4, -128.0, -457.0, -120.7, -449.35, -130.4, -440.2, 2.9, 0]]},   # 7: one ridge along the street
    7000001218: {"wings": [[-132.02, -450.32, -146.68, -463.16, -142.01, -468.49, -127.35, -455.65, 2.82, 1]]},         # its rear wing
    69872105: {"wings": [[-98.0, -486.2, -88.0, -496.7, -82.2, -491.3, -92.3, -480.7, 3.3, 0], _REAR_13]},               # 13: wing along the street, wing into the yard
    7000001300: {"roof": "gable", "h": 4.3, "roofColor": "#b3594a", "wings": [_REAR_13]},
    7000001301: {"h": 4.3, "roofColor": "#b3594a", "wings": [_REAR_13]},
    69872338: {"roofColor": "#a5685a"},                                                                                # 14: red-brown, not grey like 12
    69870829: {"roofColor": "#bd7a55", "wings": [[-72.64, -504.97, -89.22, -516.3, -85.63, -521.57, -69.06, -510.24, 2.22, 0],   # 15: orange house ...
                                                 [-81.16, -507.66, -77.91, -512.43, -70.84, -507.61, -74.09, -502.84, 2.22, 2]],
               "pts": [[-89.22, -516.3], [-79.74, -509.9], [-80.62, -507.31], [-74.09, -502.84], [-69.06, -510.24], [-85.63, -521.57]],
               "rest": {"kind": "shed", "roof": "mono", "h": 2.7, "roofColor": "#a4545b", "wings": [[-98.3, -514.7, -85.6, -505.7, -81.4, -511.7, -94.1, -520.7, 1.9, 0]]}},   # ... and its wide dark red lean-to
    69870409: {"roof": "gable", "wings": [[-50.08, -517.89, -45.91, -504.63, -57.28, -501.06, -61.16, -514.09, 2.85, 0],   # 17: ridge towards the street, lower wing beside it
                                          [-51.6, -509.1, -42.27, -511.97, -40.5, -506.33, -49.8, -503.4, 1.6, 1]],
               "pts": [[-61.16, -514.09], [-50.08, -517.89], [-47.75, -510.29], [-42.27, -511.97], [-40.5, -506.33], [-57.28, -501.06]]},
    771889844: {"wings": [_ROOF_32]}, 771889843: {"wings": [_ROOF_32]},                                                # 32 and 34 under one roof with what stands behind
    7000002459: {"h": 4.13, "roofColor": "#555658", "wings": [_ROOF_32], "pts": [[84.5, -454.0], [99.5, -443.2], [93.4, -434.7], [78.4, -445.5]], "without": [771889844, 771889843]},
    7000002460: None,
    771889841: {"wings": [[58.0, -508.2, 65.18, -521.6, 77.07, -515.35, 69.9, -502.0, 3.0, 0]]},                         # Športová 33A: one hipped roof
    69872313: {"roofColor": "#7c6158", "roof": "mono", "wings": [[104.9, -452.9, 116.2, -445.8, 119.2, -450.9, 107.9, -458.0, 0.9, 0]]},   # brown building beside 37
    7000002474: {"roof": "mono", "wings": [[104.3, -483.1, 101.2, -478.5, 107.3, -474.6, 110.3, -479.2, 1.0, 0]]},
    69871214: {"roofColor": "#ae7560"},                                                                                # 40
    # Crossing before KOVIAN, pictures of July 2026: the front was rebuilt after the survey. Roofs of 36 and 33 are drawn in src/world/Sportova.ts
    7000002501: {"roof": "flat", "h": 6.3, "roofColor": "#9a9da1", "pts": [[136.3, -525.6], [142.5, -526.7], [144.3, -537.5], [138.2, -538.6]]},
    7000002504: None,
    7000002507: {"h": 7.7},
    308004697: {"h": 3.1, "roof": "gable"},
    69871664: {"wings": [[106.92, -523.62, 118.32, -517.1, 113.8, -509.14, 102.4, -515.66, 3.0, 0], [100.31, -521.12, 105.1, -518.4, 103.3, -515.2, 98.48, -517.89, 2.0, 2]]},   # 42: one ridge along the street up to the gable
    69871069: {"h": 2.4},
    69871178: {"pts": [[172.55, -474.6], [183.23, -473.5], [184.3, -484.71], [186.78, -484.44], [187.05, -487.08], [184.57, -487.33], [185.69, -498.04], [175.12, -499.15]],
               "rest": {"h": 4.2, "wall": "#f1efea", "roofColor": "#cfcfca", "blank": "all"}},   # the white annex with a flat roof belongs to 36
}

# The satellite looks slightly from the south, so south walls show as a bright strip whose width
# grows with height (~0.33 m per metre; the 7.8 m school measures 2.5-3.0 m, bungalows ~1.0 m).
# These houses measure 1.9-3.4 m and were confirmed by eye as two full storeys.
TWO_STOREY = {
    308706269, 69870217, 69872200, 69870414, 69871054, 308706282, 69872027, 69872355,
    69870727, 69871836, 69870646, 69871647, 308856273, 69870873,
}

# Plaster shades that recur in the frames. Buildings no frame shows get one of these.
PLASTER = ["#ebe7dd", "#e6dfcf", "#efe6c4", "#ddd0b4", "#d8d4cb", "#ece9e1", "#e9cdb4", "#f0e3b6", "#c9c4ba", "#e4e4e1", "#dfe0c8", "#e2bba4"]

# Wall colours read from the aerial images, and how to spread them over the houses that show no wall
WALLS_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gajary_wall_colours.json")

# One lidar outline, two different houses in the photo: (id, z of the party wall, look of the northern part)
SPLITS = [
    (69871422, -610.5, {"wall": "#b5b0a8", "roofColor": "#8d7f74", "h": 3.65}),   # Na Riadku 97B is only the white south end
]

# Street View frames: poles and trees placed where the photo rays meet the ground (within about a metre).
# Poles: x, z, 1 = low brown steel post with a loudspeaker instead of a wooden or concrete line pole.
STREET_POLES = [
    [132.7, -467.9, 0], [124.2, -503.2, 0],                    # Športová before KOVIAN
    [160.2, -37.1, 0],                                         # corner at FUČO, with a loudspeaker (src/world/Fuco.ts)
    [-66.1, -19.9, 0], [-88.7, 2.1, 0], [73.8, 79.0, 0], [65.6, 96.6, 0], [766.5, -206.7, 0], [-632.6, -160.0, 0],
    [-224.9, -346.8, 0], [525.3, -460.7, 1], [510.8, -451.3, 0], [-39.8, -338.3, 0], [483.6, -196.2, 0],
    [-171.35, -390.4, 1], [-164.35, -395.85, 0],               # corner of Mládežnícka, pictures in issue 5
]

# Trees: x, z, crown radius, kind (0 broadleaf, 1 conifer, 2 thuja), height
SEEN_TREES = [
    [169.0, -486.6, 2.3, 1, 9], [169.0, -461.2, 0.95, 0, 3.0], [123.2, -487.6, 1.3, 0, 4.4],                  # crossing before KOVIAN: spruce at 38, clipped balls at 36 and 33
    [127.4, -472.8, 0.6, 2, 3], [126.7, -475.4, 0.65, 2, 3.2], [126.0, -478.6, 0.6, 2, 2.9], [125.4, -480.6, 0.6, 2, 2.9],   # thujas behind the grey wall
    [176.6, -36.4, 1.1, 2, 2.4], [179.4, -35.6, 1.2, 2, 2.6],   # two round thujas beside FUČO, places estimated from the picture
    [77.5, -1.5, 3.2, 1, 14],
    [101.2, -34.7, 3.3, 1, 12], [109.2, -29.6, 3.1, 1, 11],    # north of the culture house: places from the orthophoto, heights estimated
    [60.1, 174.0, 5.2, 1, 11], [76.4, 164.5, 3.4, 1, 9],       # yard and verge on Športová: places and width from the orthophoto, heights estimated
    [466.9, -196.0, 3.2, 1, 12], [90.3, -520.0, 2.4, 1, 10.7], [94.5, -519.3, 1.8, 1, 7],
    [-201.4, -603.3, 0.9, 2, 5.1], [-201.3, -602.1, 1.0, 2, 5.4], [-200.4, -607.7, 1.0, 2, 5.9],
    [-624.1, -152.8, 1.1, 2, 7.4], [-624.9, -149.8, 1.1, 2, 7.2], [-625.3, -146.8, 1.1, 2, 7.5], [-625.7, -143.7, 1.1, 2, 7.4],
    [-626.6, -140.6, 1.1, 2, 7.3], [-627.5, -137.6, 1.1, 2, 7.5], [-628.4, -134.6, 1.1, 2, 7.2], [-629.3, -131.6, 1.1, 2, 7.4],
    [-46.5, -50.1, 4.6, 0, 11.7], [64.3, 94.4, 1.5, 0, 4], [5.1, -502.9, 4.0, 0, 10], [-3.5, -494.1, 3.4, 0, 8.5],
    [-4.2, -493.0, 2.8, 0, 7], [-216.2, -334.2, 5.5, 0, 15],
]

# Lockers by COOP on Záhradná stand back to back, as the orthophoto and the frame show.
# (kind, x, z) of the map point: exact place and the way the front looks, in radians.
SEEN_LOCKERS = {("alzabox", 455.26, -174.43): (455.65, -174.45, 1.45), ("zbox", 454.37, -174.79): (454.8, -174.55, -1.69)}

# Small things in the frames: x, z, yaw, kind
PROPS = [
    [454.2, -172.6, -0.77, "pricePillar"],    # red and white pillar by the lockers, Záhradná
    [63.5, 55.0, 0.36, "greenCabinet"],       # white cabinet with green doors beside COOP, Hlavná
    [34.3, 59.3, 0.38, "statue"],             # statue on its little square in the park, orthophoto
    [-32.6, 21.9, 0.38, "column"],            # yellow wayside column by the churchyard wall, photo on gajary.sk
    [261.6, -346.0, 0.6, "cross"],            # white cross on the cemetery forecourt, orthophoto
]

# Bus stops as rebuilt in 2024: photos on gajary.sk ("Zlepsenie verejnej infrastruktury zastavok"), places from the orthophoto.
# (name, has shelter): x, z of the shelter, point it faces, whether a bike shelter, planter and notice board stand beside it
STOP_LOOKS = {
    ("Gajary, Garáže", True): {"x": -836.3, "z": 10.5, "face": [-824, 0]},
    ("Gajary, Na Riadku", True): {"x": -622.4, "z": -205.6, "face": [-610, -200], "extras": 1},
    ("Gajary, Kostol", True): {"x": -134.6, "z": 4.4, "extras": 1},
}

# Ways as the orthophoto shows them where OpenStreetMap runs them through a building
WAY_LINES = {
    # Lane between the halls in the south: ends where the row of lean-tos closes it
    1393087950: lambda pts: [[p[0] + 1.6, p[1]] if p[0] < 428.5 and p[1] > 620 else p for p in pts if not (p[0] > 445 and p[1] > 642)],
    # Pavement north of the churchyard: drawn along the house walls, moved out by their width
    1463401346: lambda pts: [[round(p[0] + 0.9, 2), round(p[1] + 1.3, 2)] if -55 < p[0] < 10 and p[1] > -81 else p for p in pts],
    # Farm lane in the north-east: passes south-west of the roofless shed
    1306254167: lambda pts: [q for p in pts for q in ([p, [444.5, -721.6], [431.0, -731.6], [423.0, -740.6]] if p[1] == -717.27 else [p])],
}
WAY_WIDTH = {1306254167: 3.6}

# Špek, read from the orthophoto (GKÚ/NLC 2020) on top of the OpenStreetMap outlines: a fire-water basin and an overgrown pond, divided
# by a narrow grass dam from the channel of the Zohorský kanál. Nothing here is wide enough for a car, although the map calls it a track.
DAM = [[-174.4, -790.0], [-166.5, -791.6], [-155.0, -793.4], [-145.4, -799.0], [-136.99, -805.83], [-92.52, -839.79], [-83.38, -846.93], [-77.1, -851.93],
       [-72.44, -857.53], [-51.93, -887.0], [-50.4, -889.2]]
CHANNEL = [[-190.0, -795.2], [-175.0, -797.2], [-165.0, -797.6], [-155.7, -800.4], [-144.1, -806.4], [-92.6, -845.4], [-82.3, -854.3],
           [-75.9, -861.6], [-46.5, -902.5]]
SPEK = {
    "dam": DAM,
    # Gaps in the dam, [middle line, width]: the sluice in the west is on the photo, the eastern one is half hidden by trees
    "gaps": [[[-178.9, -796.0], [-178.9, -786.0]], [[-51.6, -900.0], [-43.2, -886.6]]],
    # Footbridges: from, to, width. The first two are on the photo; the third is a guess, the path goes on behind the gap.
    "bridges": [[-183.6, -787.5, -174.6, -789.7, 2.2], [-173.8, -793.0, -173.8, -802.6, 1.7], [-50.6, -889.0, -41.6, -894.7, 1.7]],
    # Concrete panels of the promenade: middle line and width
    "slabs": [
        {"pts": [[-220.0, -762.6], [-196.4, -783.2]], "width": 3.4},
        {"pts": [[-196.2, -784.4], [-186.4, -774.8], [-173.6, -757.0]], "width": 5.0},
        {"pts": [[-211.0, -760.8], [-187.4, -769.4]], "width": 2.2},
        {"pts": [[-174.6, -757.0], [-177.3, -735.3], [-178.0, -727.8], [-178.4, -717.2], [-178.6, -707.6]], "width": 2.7},
    ],
}
# The ways there: (points, width, surface), walkers only
SPEK_WAYS = {
    1024002179: [(DAM, 1.5, "gravel"), ([[18.34, -928.92], [13.13, -926.55], [8.13, -922.42], [2.7, -916.64], [-6.86, -908.12], [-15.14, -901.65],
                                         [-22.2, -898.21], [-29.44, -896.83], [-38.66, -895.01], [-42.0, -894.4]], 2.0, "gravel")],
    1024002180: [([[-211.0, -760.8], [-187.4, -769.4]], 1.0, "concrete")],
    1024002181: [([[-195.24, -784.04], [-182.74, -775.51], [-174.81, -756.46], [-177.32, -735.27], [-178.35, -717.18], [-178.61, -706.4]], 1.0, "concrete")],
    1428845533: [([[-195.24, -784.04], [-220.39, -763.4], [-226.47, -764.09]], 1.0, "concrete")],
}

# Closed woods round Špek on the orthophoto. The crown detection finds only every third tree there; the rest are spread evenly, so the
# edge of the wood is measured and the single trunks are not.
WOODS = [
    [[-196, -806], [-176, -806], [-150, -813], [-130, -827], [-95, -855], [-64, -888], [-61, -918], [-46, -965], [-44, -1000], [-52, -1040], [-76, -1040],
     [-76, -960], [-110, -920], [-150, -872], [-196, -832]],
    [[-38, -888], [-22, -876], [3, -862], [12, -880], [12, -918], [0, -911], [-12, -899], [-24, -893]],
    [[24, -938], [58, -984], [58, -1042], [20, -1042], [21, -1010], [18, -960]],
]
# Shores and woods where the cadastral lines carry no fence
# The garden of the kindergarten is one open lawn on the orthophoto; the cadastral lines across it carry nothing
NO_FENCES = [[[-275.0, 36.5], [-252.0, 27.5], [-236.5, 31.5], [-227.0, 38.0], [-222.0, 53.0], [-231.0, 65.0], [-244.0, 58.5]]]

NO_FENCES += [[[-203, -789.5], [-186, -783], [-60, -848], [20, -860], [30, -935], [62, -1000], [62, -1050], [-120, -1050], [-120, -905], [-203, -845]]]

# ŠK Gajary: pitch with its surroundings. The plot lines there are no fences; what stands is built in src/world/Stadium.ts.
NO_FENCES.append([[-196.0, -603.0], [-143.0, -665.0], [-40.0, -589.0], [-46.0, -574.0], [-83.0, -520.0], [-87.4, -522.4]])

# Plots of the new estate in the south-west, still open meadow in the orthophoto: only on paper
NO_FENCES += [
    [[-300.0, 12.0], [-268.0, 20.0], [-290.0, 45.0], [-303.0, 64.0], [-323.0, 87.0], [-340.0, 95.0], [-352.0, 82.0], [-322.0, 57.0], [-306.0, 41.0]],
    [[-500.0, 30.0], [-496.0, 14.0], [-470.0, 12.0], [-440.0, 10.0], [-392.0, 4.0], [-380.0, 8.0], [-392.0, 30.0], [-425.0, 44.0], [-452.0, 50.0], [-476.0, 53.0], [-492.0, 60.0], [-508.0, 62.0]],
]

# Named places without a building: name, kind, x, z
PLACES = [("Špek", "water", -120.0, -790.0)]

# Named in OpenStreetMap but something else by now, told by the user on 2026-12-29: name there -> name today, kind
CHANGED = {
    "Krtek": ("FUČO Barber Studio", "barber"),      # grocery on Skuteckého; name read off the gable in the user's pictures of July 2026
}

# Aerial detections that are no buildings
NOT_BUILDINGS = {
    1617992964716,   # Továrenská 15: a pale heap in the yard, where the street photo shows baskets of stone
    7000000247,      # Pivovar 2: the caravan of the street photo (SeenHouses.ts)
}

# Pulled down between the laser survey (2018-2021) and the orthophoto (2023): a point inside each. Found on 2026-12-25 by laying the
# whole map over the orthophoto, square by square.
GONE_AT = [
    (-47.0, -290.8), (-46.6, -286.1), (-41.3, -295.4), (-37.5, -289.5), (-35.7, -282.7), (-49.9, -300.9), (-43.6, -290.3),   # 1. mája 8A, sheds where there is lawn now
    (-1009.8, 86.3),                                       # Pivovar 87, grass
    (298.6, 155.0), (303.0, 139.0), (287.0, 148.3), (306.5, 129.7),   # Hlavná 68, 70 and 72, building land with a new street
    (742.0, 232.1),                                        # Gagarinova 8, grass
    (256.1, 189.2), (245.1, 208.1),                        # Hlavná 67, the old farmhouse; the new one is in EXTRA_BUILDINGS
    (-434.5, 58.3),                                        # half of a house, whole in EXTRA_BUILDINGS
    (610.3, 19.7),                                         # Záhorácka 20, concrete floor
    (-371.5, -212.0),                                      # Hlavná 154, shed replaced by a bigger one
    (-379.8, -371.5), (70.0, -376.6), (876.8, 195.6),      # grass: Skuteckého 74, 1. mája 29, east of the sawmill
    (267.2, 219.5), (242.1, 217.0),                        # Hlavná 67, now a driveway and weeds
]

# Built after the laser survey: outlines from the orthophoto, +-0.5 m. Heights are estimates from storeys and shadows, walls a guess.
# Houses that were still shells in the picture stand finished here.
WHITE, SLATE, BROWN = "#eceae4", "#4a5058", "#5a5054"
EXTRA_BUILDINGS = [
    # kind, roof, roof colour, wall, eaves, outline[, street, number]
    ("house", "flat", "#dcdcd0", WHITE, 3.5, [[434.8, -779.5], [454.6, -764.1], [451.5, -760.3], [450.4, -761.6], [445.6, -755.1], [440.7, -758.4], [442.8, -761.3], [428.8, -771.5]]),
    ("house", "flat", "#e6e8ea", WHITE, 3.5, [[-529.1, 6.3], [-521.6, 7.8], [-524.4, 20.6], [-528.2, 19.8], [-528.7, 22.8], [-532.1, 22.0], [-533.2, 26.5], [-536.6, 25.9],
                                              [-537.3, 28.7], [-540.8, 27.8], [-537.4, 11.5], [-530.4, 12.9]]),
    ("house", "flat", "#e6e8ea", WHITE, 3.5, [[-350.1, 7.3], [-338.1, 18.0], [-347.2, 28.6], [-359.6, 17.7]]),            # shell in 2023
    ("house", "flat", "#e6e8ea", WHITE, 3.5, [[-372.4, 37.6], [-365.3, 46.8], [-378.8, 57.4], [-386.3, 48.3], [-381.0, 45.0], [-379.7, 43.0]]),   # shell in 2023
    ("house", "flat", "#b9b7b0", WHITE, 3.5, [[306.9, 98.0], [316.2, 101.5], [308.6, 121.5], [299.2, 118.3]]),            # row of four, shell in 2023
    ("house", "hip", "#6b5a50", WHITE, 3.1, [[488.5, -572.8], [505.1, -570.2], [504.4, -564.1], [487.6, -565.4]]),        # brick walls without a roof in 2023
    ("house", "hip", SLATE, WHITE, 3.1, [[-446.7, 54.8], [-431.1, 52.4], [-429.2, 62.2], [-436.4, 63.4], [-436.7, 65.1], [-444.1, 66.9]]),
    ("house", "hip", SLATE, WHITE, 3.2, [[256.1, 191.7], [271.0, 200.0], [262.6, 215.0], [253.3, 211.6], [249.4, 205.3]], "Hlavná", "67"),
    ("industrial", "gable", BROWN, "#d9d5cc", 3.8, [[292.7, 73.3], [303.9, 77.3], [295.1, 99.0], [283.7, 94.3]]),         # long building behind the school field
    ("house", "gable", "#50565e", WHITE, 3.0, [[604.5, 25.0], [618.6, 29.4], [615.4, 39.4], [602.2, 35.0]]),              # behind Záhorácka 20
    ("shed", "gable", BROWN, "#cfc8bc", 2.6, [[623.6, 26.6], [629.5, 28.4], [626.3, 40.1], [620.0, 38.3]]),
    ("shed", "gable", "#5f7180", WHITE, 2.6, [[-429.9, 75.1], [-425.7, 73.8], [-421.4, 83.6], [-426.2, 85.4]]),
    ("shed", "mono", "#d38f45", WHITE, 2.5, [[-337.8, -557.0], [-333.9, -551.8], [-337.3, -549.4], [-341.2, -555.1]]),
    ("shed", "gable", SLATE, WHITE, 2.3, [[-213.4, -592.9], [-209.7, -587.0], [-213.9, -585.0], [-216.8, -591.0]]),       # Na Riadku 95, carport
    ("shed", "gable", SLATE, "#8a6f55", 2.3, [[-153.2, -547.0], [-150.2, -544.6], [-153.8, -539.6], [-157.7, -542.2]]),   # pavilion by a pool
    ("industrial", "gable", "#3f9f8b", "#c9cfcd", 3.4, [[422.4, -439.6], [432.3, -432.6], [428.3, -427.1], [418.9, -433.9]]),   # builders' merchant on Levárska
    ("shed", "gable", "#5f7180", WHITE, 2.6, [[422.7, -219.6], [428.9, -217.7], [426.6, -210.0], [420.4, -212.4]]),       # Záhradná 38A
    ("shed", "mono", BROWN, WHITE, 2.8, [[596.3, -214.9], [601.9, -212.9], [595.5, -193.7], [589.9, -195.6]]),            # Štefánikova, long yard sheds
    ("shed", "flat", "#e6e8ea", WHITE, 2.6, [[603.6, -224.8], [608.1, -223.1], [603.9, -212.1], [600.0, -213.9]]),
    ("shed", "mono", "#5b5f63", WHITE, 2.6, [[599.6, -198.3], [602.5, -197.1], [598.3, -185.3], [594.9, -185.6]]),
    ("shed", "gable", "#5f7180", WHITE, 2.5, [[697.6, -223.6], [702.5, -220.5], [699.4, -214.3], [694.9, -216.7]]),       # Záhorácka 21B
    ("shed", "gable", SLATE, WHITE, 2.7, [[-491.5, -21.6], [-484.3, -20.0], [-485.6, -10.8], [-492.7, -11.8]]),
    ("shed", "mono", "#5f7180", "#c9cfcd", 2.6, [[-85.2, -52.8], [-79.6, -50.4], [-82.6, -42.5], [-88.2, -44.8]]),
    ("shed", "gable", "#8e3a3f", "#7a5a40", 2.3, [[-875.0, 40.5], [-871.7, 45.1], [-876.8, 49.3], [-879.9, 45.0]]),       # shelter by the bike track, Garáže
    ("shed", "mono", "#a33a3f", "#8a3338", 2.4, [[749.5, 226.0], [759.8, 226.2], [759.7, 229.8], [749.2, 229.7]]),
    ("shed", "mono", "#a9b0b4", "#c9cfcd", 3.6, [[-378.1, -222.6], [-370.0, -219.8], [-375.5, -203.4], [-384.2, -206.0]]),   # Hlavná 154, roof timbers in 2023
]

# Streets of the newest estates, missing from OpenStreetMap: name, surface, width, middle line from the orthophoto
EXTRA_ROADS = [
    ("concrete", 4.8, [[297.0, 170.2], [300.1, 158.9], [305.8, 142.0], [311.8, 125.1], [321.2, 105.0], [324.6, 92.9], [327.6, 81.5], [326.0, 73.6], [316.5, 71.6]]),   # Hlavná 68, to the houses 68D-68G
    ("asphalt", 4.6, [[-428.62, 68.37], [-422.5, 63.0], [-407.5, 56.8], [-396.6, 50.5], [-393.8, 41.8], [-388.8, 36.1], [-380.1, 29.0], [-368.2, 17.7], [-361.4, 8.8]]),
    ("gravel", 4.6, [[-511.5, 66.0], [-493.0, 50.5], [-475.6, 43.3], [-452.7, 39.7], [-435.0, 36.1], [-410.0, 30.5], [-397.5, 24.3], [-387.0, 13.6], [-385.2, 5.0]]),
    ("gravel", 4.4, [[-413.06, 127.52], [-408.0, 121.0], [-393.0, 109.0], [-376.4, 97.6], [-352.4, 80.5], [-333.5, 65.0], [-314.6, 46.9], [-302.5, 31.5], [-298.0, 20.0]]),
]

# Children's traffic ground of the kindergarten: middle lines of the little streets, orthophoto. Drawn in Decorations.ts.
TRAFFIC_GROUND = {
    "roads": [
        [[-257.2, 77.2], [-259.4, 77.1], [-261.6, 75.6], [-262.4, 73.4], [-261.8, 71.6], [-257.6, 65.8], [-252.2, 58.6], [-250.4, 57.2], [-248.2, 57.2], [-244.4, 59.8],
         [-238.6, 63.3], [-236.6, 65.0], [-236.4, 67.4], [-241.4, 74.4], [-246.8, 81.8], [-249.0, 83.8], [-251.4, 83.4], [-253.2, 81.6], [-253.6, 79.4]],
        [[-243.6, 60.3], [-252.4, 74.4]],
        [[-255.4, 63.0], [-240.8, 73.4]],
    ],
    "ring": [-254.6, 76.9, 2.9],
}

# The library moved into the culture house; OpenStreetMap still has it at Hlavná 86
NAMES_GONE = {69870721}
# Streets of houses whose entrance is known to be on another one than the address register of 2021 says. U Čermáka: the register has Záhorácka 54, but its neighbours
# are Hlavná 50 and 52, no other house on Záhorácka there has such a number, Waze gives "54 Hlavná", and the user (2026-12-27) says one goes in from the other street.
STREETS = {69871118: "Hlavná"}

# Bus standing at the Garáže terminus in the orthophoto: x, z, yaw
PARKED_BUS = [-837.6, 26.0, 2.75]

# Planted beds: outlines from the orthophoto, planting from the photos of finished projects on gajary.sk
BEDS = [
    {"kind": "perennials", "pts": [[-622.6, -156.6], [-612.4, -154.6], [-611.6, -158.4], [-621.6, -160.6]]},                 # Hlavná 217, garden on the corner of Pivovar, street photo
    {"kind": "juniper", "pts": [[843.2, 21.6], [845.2, 22.2], [848.6, 13.2], [846.4, 12.6]]},                                 # Gagarinova 36, juniper before the house, street photo
    {"kind": "juniper", "pts": [[830.6, 15.2], [831.8, 15.4], [832.8, 12.2], [831.6, 11.8]]},                                 # Gagarinova 17
    {"kind": "flowers", "pts": [[-611.2, -196], [-610, -200.4], [-606.4, -202.6], [-602.2, -200.4], [-599.9, -195.5], [-600.2, -190.6], [-603.4, -188.2], [-607.6, -189], [-610.4, -192]]},   # Na Riadku island
    {"kind": "shrubs", "pts": [[-827.3, -1.4], [-826.1, -2.1], [-823, -5], [-820.6, -7.1], [-818.2, -8.6], [-817.7, -8.1], [-818.6, -6.4], [-821.5, -0.6], [-824.6, 1.8]]},   # island at Garáže
    # Round the Spoločenský dom, measured again on the orthophoto on 2026-12-25: the bed at the crossing had lain on the carriageway of Skuteckého
    {"kind": "perennials", "pts": [[80.7, -40.2], [81.4, -41.1], [87.5, -39.9], [89, -37.4], [92.6, -35.9], [97.6, -36.1], [97.6, -33.8], [90.4, -34.5], [85.4, -35.6], [81, -35.4]]},
    {"kind": "perennials", "pts": [[112, -33.4], [114.2, -33.8], [116.3, -32.3], [118.6, -29.4], [118.3, -27.3], [115.2, -29.4], [112.7, -30.2]]},
    {"kind": "perennials", "pts": [[121.2, -28.7], [125, -30.5], [130.7, -32], [135, -31.2], [137.1, -28], [137.0, -24.6], [132.9, -24.6], [129.3, -26.6], [123.5, -24.8], [120.4, -25]]},
    {"kind": "shrubs", "pts": [[77.4, -11.6], [79.4, -12.4], [84.4, -10.4], [83.8, -8.6], [79, -9.4]]},
    {"kind": "perennials", "pts": [[95.6, -7.6], [103, -5.9], [111.6, -3.9], [111.4, -2.6], [102.6, -4.4], [95.4, -6.2]]},
    {"kind": "perennials", "pts": [[114.6, -5.6], [117.2, -16.4], [119.6, -15.8], [117, -5]]},
    {"kind": "mulch", "pts": [[73.6, 93.4], [77, 92.7], [84.2, 95.9], [82.6, 100.9], [75.2, 97.8]]},                            # verge by the municipal office
    {"kind": "mulch", "pts": [[86.6, 97.2], [92.4, 99.8], [92, 103], [85.2, 101.4]]},
    {"kind": "shrubs", "pts": [[-31.6, 19.6], [-12.4, 27.3], [-13, 28.7], [-32.2, 21]]},                                        # along the churchyard wall
    {"kind": "shrubs", "pts": [[-8.8, 28.9], [9.4, 36.3], [8.8, 37.7], [-9.4, 30.3]]},
    {"kind": "perennials", "pts": [[-26, 28.4], [-17.6, 31.8], [-18, 33.2], [-26.4, 29.8]]},
    {"kind": "perennials", "pts": [[-14.6, 33.4], [-3, 38], [-3.4, 39.4], [-15, 34.8]]},
    {"kind": "perennials", "pts": [[257.6, -309], [266, -335.6], [267.8, -334.8], [259.6, -308]]},                              # car park of the cemetery
    {"kind": "flowers", "pts": [[259.2, -280.6], [286.2, -302], [287.8, -300.2], [261, -278.6]]},
    {"kind": "perennials", "pts": [[269.8, -329.6], [297.4, -308.6], [296.2, -307.2], [268.8, -328]]},
]

# Paved ground outside the carriageways, seen in the frames; outlines from the orthophoto.
SURFACES = [
    # Crossing before KOVIAN, pictures of July 2026: the carriageway widened round the new island (edges within about a metre), the car park now of asphalt
    {"kind": "asphalt", "pts": [[149.0, -455.0], [147.4, -472.2], [146.7, -480.4], [146.5, -486.0], [145.7, -490.2], [144.5, -493.6], [142.3, -497.1], [140.5, -500.6], [139.0, -503.8], [138.3, -507.0],
                                [137.6, -513.0], [133.2, -514.0], [128.2, -512.0], [127.6, -503.5], [125.6, -501.6], [121.0, -502.6], [119.0, -499.9], [128.2, -494.5], [131.3, -487.8], [132.6, -482.4], [133.8, -477.0], [135.2, -471.4], [137.4, -465.0], [141.0, -457.6], [146.0, -450.0]]},
    {"kind": "asphalt", "pts": [[174.21, -501.54], [138.4, -506.0], [137.6, -513.0], [138.0, -519.0], [142.18, -518.32], [142.97, -521.56], [175.88, -515.49]]},
    {"kind": "concrete", "pts": [[121.3, -490.8], [122.3, -486.2], [126.7, -487.5], [127.4, -489.6], [126.0, -492.2], [122.8, -493.2]]},   # drive of 33
    {"kind": "open", "pts": [[142.5, -501.8], [142.0, -488.0], [146.5, -470.0], [150.5, -455.0], [165.0, -455.0], [171.7, -468.0], [171.7, -499.0]]},   # the trees of 2020 are gone
    {"kind": "open", "pts": [[120.3, -492.6], [125.5, -491.8], [133.0, -469.0], [125.0, -466.5], [120.8, -488.0]]},   # wall instead of the fences of 33
    {"kind": "open", "pts": [[131.4, -459.0], [134.6, -460.4], [138.2, -447.6], [137.0, -444.0], [131.0, -443.5]]},   # clipped hedge, not single trees
    {"kind": "open", "pts": [[171.0, -496.8], [179.5, -496.8], [179.5, -507.5], [171.0, -507.5]]},   # open ground between 38 and KOVIAN
    {"kind": "open", "pts": [[113.0, -514.0], [122.0, -511.0], [125.5, -506.0], [123.0, -502.0], [113.0, -508.5]]},   # walls of 42
    # FUČO: concrete slabs between the gable and Športová, grass pavers on the corner side (pictures of July 2026, extent estimated)
    {"kind": "concrete", "pts": [[162.3, -42.0], [164.95, -52.0], [160.2, -53.2], [157.4, -42.6]]},
    {"kind": "open", "pts": [[162.6, -53.2], [164.4, -53.2], [164.4, -54.5], [162.6, -54.5]]},     # no fence before 16A
    {"kind": "concrete", "pts": [[162.77, -42.6], [170.6, -40.5], [169.5, -36.7], [161.7, -38.8]]},
    # Kindergarten: the way behind the building and the one along its side to Hlavná
    {"kind": "concrete", "pts": [[-248.6, 15.0], [-242.0, 20.6], [-232.0, 28.8], [-216.7, 40.9], [-220.0, 44.4], [-232.7, 34.9], [-242.0, 28.8], [-246.5, 26.0], [-252.5, 16.7]]},
    {"kind": "concrete", "pts": [[-220.6, 36.3], [-212.5, 25.8], [-204.1, 13.2], [-199.1, 8.5], [-197.5, 10.1], [-201.9, 14.0], [-210.4, 26.6], [-218.2, 38.4]]},
    # School: ways of concrete on the orthophoto of 2020 (gate to lobby, round the corner of the south wing, caretaker's drive, along Hlavná 86)
    {"kind": "concrete", "pts": [[206.4, -13.1], [208.9, -12.5], [207.4, -4.3], [208.3, -1.5], [203.9, -2.7], [204.9, -4.9]]},
    {"kind": "concrete", "pts": [[193.4, 45.9], [195.0, 46.3], [192.4, 53.6], [190.8, 55.8], [188.2, 56.8], [184.6, 56.3], [184.9, 55.0], [187.9, 55.3], [189.6, 54.6], [190.9, 52.9]]},
    {"kind": "gravel", "pts": [[130.4, 37.2], [133.2, 36.6], [135.4, 39.2], [143.0, 43.4], [151.0, 45.6], [159.0, 49.4], [163.6, 53.6], [161.2, 55.4], [157.4, 51.6], [150.2, 48.0], [142.2, 45.8], [133.6, 41.8], [129.6, 41.6]]},
    {"kind": "concrete", "pts": [[164.2, 51.2], [165.6, 51.7], [154.6, 85.6], [153.2, 85.1]]},
    # ... and its running track with pit and run-up: whatever the tree detection found there is the shadow of a crown
    {"kind": "open", "pts": [[262.0, 8.0], [272.0, 8.0], [283.0, 12.2], [292.0, 16.5], [297.5, 26.0], [297.0, 38.0], [290.5, 52.0], [283.5, 61.0], [274.0, 63.6], [266.0, 60.6], [258.0, 53.0], [252.5, 48.0], [256.5, 34.0]]},
    {"kind": "asphalt", "pts": [[-55, -56], [-47, -56], [-49, -46], [-43.5, -36], [-38, -30], [-57, -20], [-65, -20], [-61.5, -35], [-56.5, -52]]},   # Gráfova 1
    {"kind": "gravel", "pts": [[452, -179], [459, -202], [464, -197], [463, -171], [445, -171]]},                       # beside COOP, Záhradná
    {"kind": "asphalt", "pts": [[415, -176], [440, -171], [465, -170], [495, -174], [495, -166], [455, -160], [452, -155], [419, -155], [421, -161], [415, -165]]},
    {"kind": "concrete", "pts": [[442.5, -181.5], [448.5, -179.5], [444.5, -171], [440.5, -171]]},                       # COOP entrance
    {"kind": "grassPaver", "pts": [[40.0, -53.8], [59.1, -45.0], [57.6, -41.9], [38.6, -50.8]]},                         # parking strip, Skuteckého
    # Paved ground of 200 m² and more that no list had, found on 2026-12-27 by comparing the whole village with the orthophoto of 2020
    {"kind": "concrete", "pts": [[387, -487], [391, -484], [407.5, -476], [423, -467.5], [440.6, -451], [450, -446], [450, -430], [439.5, -421], [420, -438], [392.5, -451], [370, -455], [370, -471]]},   # yard with stacked building material on Levárska
    {"kind": "asphalt", "pts": [[463.5, -444.4], [493.6, -463.6], [497.4, -459.2], [495.8, -452.6], [479.4, -443.9], [454.2, -426.4], [451, -426.4], [453.7, -434]]},   # strip along the road before it
    {"kind": "asphalt", "pts": [[-419.2, -385], [-394, -406.9], [-391.9, -396.5], [-406.1, -381.7], [-405, -376.8], [-395.1, -366.4], [-414.8, -374]]},   # forecourt round a flat hall
    {"kind": "gravel", "pts": [[52.8, 143.9], [59.6, 146.5], [70.4, 126.3], [81.5, 129.3], [72.1, 152.5], [70, 155], [58.4, 183], [37.7, 180], [44.2, 166.2], [50.2, 152.5]]},   # yard with a big tree
    {"kind": "concrete", "pts": [[20, 582], [84.6, 588.6], [77.5, 651], [20, 645]]},                                     # gas well south of the village
    {"kind": "concrete", "pts": [[750, 469.7], [814, 478], [812.6, 500.6], [816.8, 510.5], [816, 516], [806.3, 519.6], [800.6, 555.5], [750, 547]]},   # gas station in the fields
    # Bus turning places: Garáže and the triangle round the flower bed at Na Riadku, orthophoto
    {"kind": "asphalt", "pts": [[-817.0, -18.0], [-811.2, -12.0], [-811.6, 0.0], [-814.6, 12.0], [-816.0, 20.0], [-822.0, 18.6], [-831.0, 13.6], [-839.6, 6.0], [-838.0, 0.0]]},
    {"kind": "concrete", "pts": [[-838.0, 11.6], [-830.6, 15.4], [-836.4, 32.6], [-846.4, 28.6]]},
    {"kind": "asphalt", "pts": [[-629.0, -172.0], [-616.4, -200.0], [-610.6, -212.0], [-603.0, -212.0], [-585.0, -188.0], [-590.0, -182.0], [-606.0, -179.0]]},
    # Cemetery: paths and forecourt
    {"kind": "asphalt", "pts": [[199.0, -392.6], [200.6, -395.0], [233.4, -375.0], [251.8, -360.2], [256.4, -353.4], [252.6, -344.6], [246.4, -345.4], [247.2, -348.6], [251.0, -348.0], [250.0, -356.0], [231.6, -372.4]]},
    {"kind": "asphalt", "pts": [[250.0, -356.6], [254.0, -342.6], [263.8, -342.2], [267.6, -341.4], [303.0, -313.4], [301.2, -316.8], [271.4, -340.6], [272.6, -345.4], [285.6, -363.0], [283.0, -364.4], [269.0, -346.6], [256.6, -356.0], [252.6, -360.6]]},
    {"kind": "asphalt", "pts": [[285.8, -363.4], [342.0, -439.6], [339.6, -441.2], [283.0, -364.6]]},
    {"kind": "asphalt", "pts": [[263.8, -342.2], [257.6, -327.0], [253.4, -306.0], [250.0, -299.0], [253.6, -298.4], [257.4, -305.0], [261.8, -326.4], [267.4, -341.4]]},
    {"kind": "asphalt", "pts": [[248.4, -342.4], [254.0, -342.6], [249.4, -326.0], [244.0, -323.4]]},
    {"kind": "asphalt", "pts": [[249.6, -326.6], [258.0, -326.4], [257.6, -324.0], [248.4, -324.2]]},
    {"kind": "concrete", "pts": [[232.4, -375.8], [285.2, -438.0], [283.8, -438.8], [231.4, -376.6]]},
    {"kind": "gravel", "pts": [[-16.6, -511.7], [-9.6, -510.8], [-3.3, -507.8], [-3.6, -504.6], [-11.6, -507.2], [-18.0, -507.6]]},   # Mládežnícka 21, bare ground up to the wall
    {"kind": "asphalt", "pts": [[-37.8, -357.6], [-30.9, -358.6], [-24.4, -358.3], [-24.6, -350.2], [-37.6, -348.9]]},   # 1. mája 15 / 17, driveways
    {"kind": "concrete", "pts": [[-24.4, -357.9], [-20.6, -357.8], [-20.8, -350.0], [-24.6, -350.2]]},   # 1. mája 17
    # "open" draws nothing: the frame shows bare grass there, so no fence, pole or tree is generated
    {"kind": "open", "pts": [[-236.5, -332.1], [-224.9, -331.2], [-223.9, -319.6], [-234.8, -312.7]]},      # Štúrova 64, verge at the fork
    {"kind": "open", "pts": [[-237.1, -338.6], [-225.2, -340.6], [-226.0, -349.6], [-237.9, -348.5]]},      # Štúrova 64, lawn by the white house
    # Turning place at Garáže: the cadastral line runs through the island, the orthophoto shows no fence on it
    {"kind": "open", "pts": [[-831.6, 5.8], [-825.8, -0.4], [-817.6, 4.2], [-819.0, 7.4], [-825.4, 4.4], [-829.6, 7.8]]},
    # ŠK Gajary, strip between the pitch and the court: the row of trees found there is the ball net and its shadow
    {"kind": "open", "pts": [[-86.0, -529.0], [-59.5, -565.0], [-54.0, -562.6], [-79.6, -527.0]]},
    # Plot boundaries without a fence in the photos
    {"kind": "open", "pts": [[277.0, 152.0], [297.0, 152.0], [297.0, 173.0], [277.0, 167.0]]},              # Hlavná 72, building land
    {"kind": "open", "pts": [[46.5, -59], [50, -55.5], [59.5, -54.2], [61, -60], [54, -63.5]]},             # Skuteckého 64, terrace of the pub
    {"kind": "open", "pts": [[-171.2, -388.0], [-163.0, -394.2], [-157.0, -398.0], [-150.4, -401.0], [-151.2, -405.6], [-163.9, -397.0], [-172.5, -390.3]]},   # corner of Mládežnícka, see EXTRA_BARRIERS and SEEN_FENCES
    {"kind": "concrete", "pts": [[-173.6, -388.0], [-172.4, -388.2], [-170.3, -372.2], [-171.5, -372.0]]},   # path along Skuteckého 90, orthophoto
    {"kind": "open", "pts": [[-34.0, -367.5], [-36.4, -367.5], [-36.4, -370.4], [-34.0, -370.4]]},           # 1. mája 15, brown pickets instead (EXTRA_BARRIERS)
    {"kind": "open", "pts": [[-3.0, -506.6], [-10.6, -510.8], [-11.4, -508.6], [-4.0, -505.0]]},            # Mládežnícka 21, see EXTRA_BARRIERS
    {"kind": "open", "pts": [[-203.4, -602.4], [-199.8, -602.4], [-199.6, -599], [-201.8, -590], [-206.0, -588.3], [-206.0, -590.4], [-203.4, -592.4], [-201.8, -600]]},   # Na Riadku 95
    {"kind": "open", "pts": [[-622.2, -153.6], [-625.6, -154.8], [-623.2, -165.8], [-604.0, -164.2], [-604.4, -161.4], [-621.2, -162.8]]},   # Pivovar 4, flower garden
    {"kind": "open", "pts": [[-622.5, -155.6], [-609.5, -153.5], [-609.5, -158.0], [-622.5, -160.5]]},      # Hlavná 217, flowers up to the road
    {"kind": "open", "pts": [[534.0, -466.5], [536.0, -465.0], [528.6, -459.8], [527.0, -461.4]]},          # Levárska, sheet fence instead (EXTRA_BARRIERS)
    {"kind": "open", "pts": [[-634.4, -151.2], [-629.8, -149.8], [-632.6, -139.6], [-635.6, -139.8]]},      # Pivovar, driveway
    {"kind": "open", "pts": [[321.6, 290.6], [323.8, 290.6], [322.6, 267.6], [320.2, 267.6]]},              # Továrenská 2, trees beside the house
    {"kind": "open", "pts": [[363.5, 443.5], [374.6, 443.5], [374.6, 463.0], [363.5, 463.0]]},              # Továrenská 15, baskets of stone instead (SeenPlaces.ts)
]

# Block of flats by the community hall, built after the orthophoto. Its parking spaces are plots of their own in the cadastre, one to a flat, and until
# 2026-12-30 each had a fence round it; the user knows the place without any. What the older photo shows on the lawn before the hall is open as well.
# Places and sizes of the spaces are measured (cadastre); the asphalt between them is a guess.
FLATS_YARD = [[67.9, 25.1], [92.0, 35.3], [111.3, 42.2], [110.1, 46.2], [93.0, 40.2], [88.4, 44.6], [86.9, 49.3], [70.0, 50.0], [65.4, 52.4], [64.7, 55.1], [59.1, 56.2], [64.6, 34.2], [66.1, 30.2]]
SURFACES += [
    {"kind": "asphalt", "pts": FLATS_YARD},
    {"kind": "open", "pts": [[52.0, 66.5], [56.0, 56.0], [60.0, 47.0], [64.0, 31.0], [67.0, 24.0], [121.0, 25.0], [121.0, 35.0], [114.0, 60.0], [95.0, 53.5], [67.5, 56.5], [62.0, 57.0], [58.0, 61.0], [55.0, 67.5]]},
    {"kind": "open", "pts": [[76.0, 75.0], [89.0, 75.5], [89.0, 81.5], [76.0, 79.0]]},
]


def parking_stalls():
    """Plots of 2.2 to 3.7 by 4.2 to 6.2 m in the yard of the flats, as outlines."""
    from shapely.geometry import Point, Polygon
    yard = Polygon(FLATS_YARD).buffer(1.5)
    with open(PARCELS_PATH, "r", encoding="utf-8") as f:
        plots = [Polygon(p["rings"][0]) for p in json.load(f) if len(p["rings"][0]) > 3]
    stalls = []
    for plot in plots:
        if not 9 < plot.area < 20 or not yard.contains(Point(plot.centroid)):
            continue
        ring = list(plot.minimum_rotated_rectangle.exterior.coords)[:4]
        if plot.area > 0.93 * plot.minimum_rotated_rectangle.area:
            stalls.append([[round(x, 2), round(z, 2)] for x, z in ring])
    return stalls


# Garages and gates read by eye off the aerial photo, where the ground before the wall does not tell (a drive that bends, a car or a tree in the way):
# building -> [side, middle in metres from its first corner, width, kind]. Whether a door hangs there is estimated, that one drives there is seen.
WAYS_SEEN = {
    69871402: [],                                              # Štúrova 25: twin basement garages modelled in SeenHouses.ts
    7000001268: [[1, 3.2, 2.7, "garage"]],                     # Mládežnícka 11, white annex, paved drive before it
    7000001259: [[2, 2.95, 2.7, "garage"]],                    # Mládežnícka 29, flat grey annex at the corner to the street
    7000002473: [[3, 2.35, 2.7, "garage"]],                    # between Mládežnícka 33 and 35
    7000001211: [[4, 3.3, 2.7, "garage"]],                     # north end of Mládežnícka 28, wide pale apron
    69872313: [[2, 1.9, 2.7, "garage"]],                       # building beside Mládežnícka 35 and 37, apron at its west end
    309097120: [],                                             # Mládežnícka 4: gate beside the house
    69872137: [[16, 2.2, 2.7, "gate"]],                        # Mládežnícka 8, closed to the street, yard behind
    309097106: [[1, 14.14, 2.7, "gate"]],                      # Mládežnícka 1: the garage is the annex 7000001190
    69872338: [[27, 23.96, 2.7, "gate"]],                      # Mládežnícka 14: at the end towards 12
}
# Garage doors seen in the photos
GARAGE_DOORS = {7000001917: "#9c3b30"}   # Záhorácka 25


def spek_water():
    """The channel beside the dam and the two gaps in the dam, as outlines."""
    from shapely.geometry import LineString
    dam = LineString(DAM).buffer(2.3)
    basin_side = [LineString(CHANNEL).buffer(3.3, cap_style="flat").difference(dam)] + [LineString(g).buffer(1.6, cap_style="flat") for g in SPEK["gaps"]]
    out = []
    for shape, name in zip(basin_side, ("Zohorský kanál", "", "")):
        shape = max(getattr(shape, "geoms", [shape]), key=lambda s: s.area)
        out.append({"name": name, "kind": "water", "cx": round(shape.centroid.x, 2), "cz": round(shape.centroid.y, 2),
                    "pts": [[round(x, 2), round(z, 2)] for x, z in shape.exterior.simplify(0.15).coords[:-1]]})
    return out


# Structures missing from OSM, traced from the aerial image.
# Fences with a gate that opens, seen in a street picture (`gate`: its middle along the line)
SEEN_FENCES = [
    {"pts": [[118.5, -506.9], [121.3, -505.55]], "s": "Športová", "front": "high", "gate": 1.55, "colour": "#cc4a3c"},   # Športová 42, red gate
    {"pts": [[-155.75, -401.8], [-151.9, -404.25]], "s": "Mládežnícka", "front": "high", "gate": 2.28, "colour": "#6d4a35"},   # Mládežnícka 2 and 4, issue 5
]

EXTRA_BARRIERS = [
    # Crossing before KOVIAN, pictures of July 2026. The old grey wall gets its stains in src/world/Sportova.ts
    {"kind": "panel", "color": "#a39d92", "h": 2.05, "pts": [[131.3, -469.5], [126.85, -487.0], [122.4, -485.2]]},
    {"kind": "panel", "color": "#7a3f30", "h": 1.65, "pts": [[133.5, -461.8], [133.9, -460.2]]},
    {"kind": "panel", "color": "#cfcdc6", "h": 1.6, "frame": "slabs", "pts": [[133.9, -460.2], [137.6, -448.4]]},
    {"kind": "hedge", "h": 3.4, "pts": [[133.1, -459.6], [136.7, -448.2]]},
    {"kind": "panel", "color": "#ecd2c2", "h": 1.8, "pts": [[113.95, -509.07], [118.5, -506.9]]},
    {"kind": "panel", "color": "#ecd2c2", "h": 1.8, "pts": [[121.3, -505.55], [124.5, -504.0], [124.7, -505.2]]},
    {"kind": "panel", "color": "#d6d0c7", "h": 2.0, "frame": "steel", "pts": [[124.7, -505.2], [125.95, -513.0], [126.1, -524.5]]},
    {"kind": "panel", "color": "#5a3a30", "h": 2.0, "pts": [[126.1, -524.5], [126.2, -527.0]]},
    {"kind": "panel", "color": "#a8693f", "h": 1.9, "ribs": 1, "pts": [[126.2, -527.0], [126.3, -531.1]]},
    {"kind": "hedge", "h": 1.1, "pts": [[160.2, -494.0], [159.9, -480.4]]}, {"kind": "hedge", "h": 1.1, "pts": [[159.9, -479.0], [159.4, -463.0]]},
    # Corner of Mládežnícka: line from the orthophoto, kind and height from the pictures in issue 5
    {"kind": "panel", "color": "#a3a6a5", "h": 2.0, "frame": "slabs", "pts": [[-171.4, -387.6], [-171.86, -389.6], [-163.5, -395.54]]},
    {"kind": "hedge", "h": 2.7, "pts": [[-170.2, -389.75], [-164.3, -394.0]]},
    {"kind": "panel", "color": "#a4583a", "h": 0.42, "pts": [[-163.3, -395.7], [-155.9, -401.68]]},
    {"kind": "railing", "color": "#4a4038", "h": 1.25, "pts": [[-163.3, -395.7], [-155.9, -401.68]]},
    {"kind": "hedge", "h": 1.7, "pts": [[-162.4, -395.4], [-159.6, -397.65]]},
    {"kind": "panel", "color": "#ece6dd", "h": 1.8, "pts": [[-151.75, -404.4], [-151.25, -405.35]]},
    {"kind": "wall", "color": "#ffffff", "pts": [[-179.6, -606.5], [-179.6, -551.0]]},   # ŠK Gajary stadium wall, Na Riadku side
    {"kind": "wall", "color": "#ece9e4", "pts": [[-179.4, -612.3], [-135.8, -654.4]]},   # ŠK Gajary stadium wall, north-west side
    {"kind": "wall", "color": "#ffffff", "pts": [[-172.5, -586.6], [-179.4, -590.4]]},   # ŠK Gajary, from the brown fence to the wall
    {"kind": "mesh", "pts": [[-43.6, -579.2], [-55.2, -562.2]]},                         # ŠK Gajary, posts between the pitch and the lawn by the court, orthophoto
    # Long pink rendered wall on Športová, placed from the Street View frame
    {"kind": "wall", "color": "#dfc9c0", "pts": [[97.6, -503.9], [104.4, -498.9], [110.4, -494.7]]},
    # Fences and gates in the Street View frames, placed by projecting the photo onto the ground
    {"kind": "panel", "color": "#93a0b0", "h": 2.2, "ribs": 1, "pts": [[526.9, -457.7], [521.0, -453.9]]},   # Levárska 60
    {"kind": "panel", "color": "#5d6772", "h": 2.2, "pts": [[521.0, -453.9], [515.6, -449.9]]},
    {"kind": "panel", "color": "#93a0b0", "h": 2.1, "ribs": 1, "pts": [[534.5, -465.2], [528.05, -461.0], [526.9, -457.7]]},   # the sheets go on towards the camera
    {"kind": "panel", "color": "#9aa0a6", "h": 1.9, "ribs": 1, "pts": [[851.4, 13.2], [853.5, 6.7]]},        # Gagarinova 36 / 38, grey slatted gate
    {"kind": "railing", "color": "#7a5344", "h": 0.95, "pts": [[320.6, 299.6], [321.6, 299.0], [324.4, 290.5]]},   # Továrenská 2
    {"kind": "panel", "color": "#a0553a", "h": 2.4, "frame": "steel", "pts": [[781.9, -202.2], [788.8, -199.2]]},              # Štefánikova 12
    {"kind": "panel", "color": "#e6e0da", "h": 2.1, "pts": [[323.8, 304.1], [321.6, 302.3]]},                # Továrenská 4
    {"kind": "panel", "color": "#5b3a30", "h": 2.1, "pts": [[321.6, 302.3], [321.5, 300.4]]},
    {"kind": "panel", "color": "#e6e0da", "h": 2.1, "pts": [[321.5, 300.4], [319.4, 298.2]]},
    # Mládežnícka 21: wall, door, pillar and gate run from the corner of the house to the next one (SeenHouses.ts has door and pillars)
    {"kind": "panel", "color": "#f0e3b6", "h": 2.5, "pts": [[-9.78, -510.62], [-9.51, -510.5]]},
    {"kind": "panel", "color": "#7b4a30", "h": 2.1, "pts": [[-9.51, -510.5], [-8.53, -510.01]]},
    {"kind": "panel", "color": "#f0e3b6", "h": 2.5, "from": 2.1, "pts": [[-9.51, -510.5], [-8.53, -510.01]]},
    {"kind": "panel", "color": "#efece6", "h": 2.5, "pts": [[-8.53, -510.01], [-7.81, -509.64]]},
    {"kind": "panel", "color": "#8f979c", "h": 0.95, "pts": [[-7.81, -509.64], [-4.68, -508.08]]},
    {"kind": "panel", "color": "#c0622f", "h": 1.9, "from": 0.95, "pts": [[-7.81, -509.64], [-4.68, -508.08]]},
    {"kind": "panel", "color": "#8f979c", "h": 0.95, "pts": [[-4.34, -507.91], [-3.68, -507.58]]},
    {"kind": "panel", "color": "#c0622f", "h": 1.9, "from": 0.95, "pts": [[-4.34, -507.91], [-3.68, -507.58]]},
    {"kind": "panel", "color": "#7a4a30", "h": 1.3, "ribs": 1, "pts": [[-34.94, -367.2], [-36.47, -379.5]]},   # 1. mája 15, brown pickets
    {"kind": "panel", "color": "#b9c0c4", "h": 2.6, "ribs": 1, "pts": [[442.0, -12.9], [438.6, -13.2]]},     # Záhorácka 25
    {"kind": "panel", "color": "#a39a92", "h": 2.5, "frame": "pillars", "pts": [[433.0, -14.0], [430.6, -14.4], [420.6, -16.3]]},
    {"kind": "panel", "color": "#a9a59c", "h": 0.5, "pts": [[-630.3, -157.0], [-631.3, -160.2], [-637.0, -155.3]]},   # Pivovar, low stone wall
    # Clipped hedges south of the church
    {"kind": "hedge", "h": 1.2, "pts": [[-42.1, 23.1], [-27.9, 26.9], [-30.7, 39.2], [-45.5, 34.0], [-42.1, 23.1]]},
    {"kind": "hedge", "h": 1.2, "pts": [[-65.9, 6.5], [-47.8, 15.0]]},
    {"kind": "hedge", "h": 1.0, "pts": [[14.3, 45.7], [0.7, 40.0], [-4.3, 50.3], [19.3, 60.7]]},             # park between the church and Hlavná
    {"kind": "hedge", "h": 0.9, "pts": [[40.7, 58.3], [37.0, 67.0], [45.0, 70.7], [46.4, 61.4]]},
    {"kind": "gate", "pts": [[251.0, -346.2], [253.8, -342.4]]},                                               # cemetery gates
    {"kind": "gate", "pts": [[263.6, -341.4], [267.6, -340.8]]},
    # Štúrova fork: tall hedge and grey plank fence
    {"kind": "hedge", "h": 2.9, "pts": [[-224.5, -331.4], [-223.9, -325.3]]},
    {"kind": "panel", "color": "#8a7d6e", "h": 1.6, "ribs": 1, "pts": [[-224.5, -331.4], [-211.1, -339.0]]},
    # School grounds with the running track, along the fence lines the lidar survey and orthophoto show.
    # The fence type is assumed.
    {"kind": "mesh", "pts": [[140.6, -3.5], [146.0, -25.6], [158.0, -25.2], [173.9, -21.6], [205.5, -13.4]]},
    {"kind": "gate", "pts": [[205.5, -13.4], [209.5, -12.4]]},
    {"kind": "mesh", "pts": [[209.5, -12.4], [262.0, 1.2], [278.8, 5.6], [306.5, 13.4], [305.6, 18.0], [288.0, 63.3], [285.0, 71.0], [269.0, 65.5], [266.5, 73.0], [242.0, 65.5], [246.5, 56.5]]},
    {"kind": "mesh", "pts": [[221.5, 49.0], [215.7, 83.0], [201.0, 79.6]]},
    {"kind": "mesh", "pts": [[177.0, 71.0], [163.0, 104.0]]},
    {"kind": "mesh", "pts": [[134.0, 23.8], [131.2, 36.0]]},
    {"kind": "gate", "pts": [[131.2, 36.0], [129.8, 42.0]]},
    {"kind": "mesh", "pts": [[129.8, 42.0], [121.5, 73.0]]},
    # Tennis court cage
    {"kind": "mesh_tall", "pts": [[211.5, 27.4], [251.5, 38.4], [246.5, 56.5]]},
    {"kind": "mesh_tall", "pts": [[243.0, 55.4], [205.0, 43.0], [211.5, 27.4]]},
    # Kindergarten garden, from the street past the children's traffic ground to the field
    {"kind": "mesh", "pts": [[-231.5, -17.5], [-235.8, -18.6]]},
    {"kind": "mesh", "pts": [[-196.0, -4.5], [-193.5, -2.2]]},
    {"kind": "gate", "pts": [[-193.5, -2.2], [-190.0, 1.2]]},
    {"kind": "mesh", "pts": [[-226.0, -31.0], [-251.0, 0.3], [-280.2, 42.8], [-301.5, 65.0], [-258.6, 104.6]]},
    # Dark concrete panels round the new houses in the north, orthophoto; their height is estimated from the shadows
    {"kind": "panel", "color": "#5a5d60", "h": 1.8, "frame": "pillars", "pts": [[419.1, -862.0], [436.6, -851.6], [425.4, -838.0], [411.5, -848.5]]},   # 1385
    {"kind": "panel", "color": "#5a5d60", "h": 1.8, "frame": "pillars", "pts": [[340.0, -812.8], [349.1, -805.4]]},   # 1376
    {"kind": "panel", "color": "#5a5d60", "h": 1.8, "frame": "pillars", "pts": [[369.3, -814.1], [384.6, -803.0], [403.2, -792.0], [410.0, -787.7]]},   # 1378, 1379
    {"kind": "panel", "color": "#5a5d60", "h": 1.8, "frame": "pillars", "pts": [[384.6, -803.0], [369.3, -784.4]]},   # 1378
    {"kind": "panel", "color": "#5a5d60", "h": 1.8, "frame": "pillars", "pts": [[399.4, -793.7], [391.7, -785.5]]},   # 1379 / 1380
    {"kind": "panel", "color": "#5a5d60", "h": 1.8, "frame": "pillars", "pts": [[413.2, -785.6], [417.6, -782.8]]},   # 1380
    {"kind": "panel", "color": "#5a5d60", "h": 1.8, "frame": "pillars", "pts": [[431.5, -785.6], [463.4, -760.6], [454.7, -745.6]]},   # beside 1352
    {"kind": "panel", "color": "#5a5d60", "h": 1.8, "frame": "pillars", "pts": [[421.0, -773.3], [451.5, -748.3]]},   # 1351, 1352
    {"kind": "panel", "color": "#5a5d60", "h": 1.8, "frame": "pillars", "pts": [[456.4, -809.6], [482.0, -788.9], [491.0, -804.7], [476.8, -815.1]]},   # 1356
    # Village cemetery: solid pale wall, open at the approach from Dom smútku
    {"kind": "wall", "pts": [[261.5, -305.0], [269.5, -332.5], [298.0, -311.0], [345.0, -355.5], [398.5, -409.5], [410.5, -431.5], [270.0, -508.5], [260.0, -499.0], [194.5, -393.0], [230.5, -366.0], [231.5, -353.0]]},
]

# The four fortified corner chapels of the churchyard wall, clockwise from the west corner.
BASTION_IDS = (386539235, 386539236, 386539237, 386539238)


def in_bounds(x: float, z: float, pad: float = 120.0):
    return (MIN_X - pad) <= x <= (MAX_X + pad) and (MIN_Z - pad) <= z <= (MAX_Z + pad)


def polygon_area(pts):
    if len(pts) < 3:
        return 0.0
    area = 0.0
    for i in range(len(pts)):
        x1, z1 = pts[i]
        x2, z2 = pts[(i + 1) % len(pts)]
        area += x1 * z2 - x2 * z1
    return abs(area) * 0.5


def road_width(hw: str) -> float:
    widths = {
        "primary": 8.6,
        "secondary": 8.2,
        "tertiary": 7.6,
        "unclassified": 6.4,
        "residential": 6.0,
        "living_street": 5.2,
        "service": 4.4,
        "track": 3.6,
        "cycleway": 2.4,
        "footway": 2.0,
        "path": 1.8,
        "pedestrian": 3.0,
    }
    return widths.get(hw, 5.2)


# Carriageways that differ from the default for their OSM class, judged from Street View and aerial imagery.
STREET_WIDTH = {"Hlavná": 7.0, "Záhorácka": 4.5, "Pivovar": 4.5, "Mládežnícka": 4.5, "Továrenská": 4.5, "Levárska": 6.0}


def tagged_width(tags):
    try:
        value = float(tags.get("width", "").removesuffix("m").strip().replace(",", "."))
        return value if 0.5 <= value <= 30 else None
    except ValueError:
        return None


def classify_building(tags: dict, area: float) -> str:
    b = tags.get("building", "yes")
    am = tags.get("amenity", "")
    name = (tags.get("name") or "").lower()
    if b == "kindergarten":
        return "kindergarten"
    if b == "church" or am == "place_of_worship" or "kostol" in name:
        return "church"
    if b == "chapel" or "kaplnka" in name:
        return "chapel"
    if am == "fire_station" or "dhzo" in name:
        return "fire_station"
    if am == "school" or "zš" in name or "škol" in name or "jedáleň" in name:
        return "school"
    if am == "community_centre" or "spoločenský" in name or "kultúrny" in name:
        return "community"
    if am == "library" or "knižnica" in name or "pošta" in name or "obecný" in name:
        return "municipal"
    if am in ("doctors", "pharmacy") or "zdravotn" in name or "harmónia" in name:
        return "clinic"
    if tags.get("leisure") == "sports_centre" or "telocvičňa" in name:
        return "gym"
    if am == "funeral_hall" or "dom smútku" in name:
        return "chapel"
    if b in ("industrial", "warehouse", "farm_auxiliary", "barn") or "kovian" in name or area > 950:
        return "industrial"
    if b in ("commercial", "retail", "supermarket") or tags.get("shop"):
        return "commercial"
    if b in ("apartments",):
        return "apartments"
    if b in ("garage", "garages", "shed", "roof", "outbuilding") or area < 42:
        return "shed"
    return "house"


def estimate_height(kind: str, tags: dict, area: float, pts) -> float:
    if "height" in tags:
        try:
            return float(str(tags["height"]).replace("m", "").strip())
        except ValueError:
            pass
    if "building:levels" in tags:
        try:
            return max(3.2, float(tags["building:levels"]) * 3.1 + 1.2)
        except ValueError:
            pass
    if kind == "church":
        return 14.5
    if kind == "chapel":
        return 5.5
    if kind == "school":
        return 8.5
    if kind == "community":
        return 7.8
    if kind == "municipal":
        return 7.2
    if kind == "gym":
        return 8.0
    if kind == "fire_station":
        return 6.8
    if kind == "clinic":
        return 6.4
    if kind == "apartments":
        return 10.5
    if kind == "industrial":
        return 6.5
    if kind == "commercial":
        return 5.0
    if kind == "shed":
        return 2.6
    # No open dataset has eave heights for Gajary. Street View shows one-storey houses nearly
    # everywhere: long old farmhouses with low eaves, squarish 1960s-80s ones on a raised basement.
    return 4.0 if squareness(pts) < 1.6 and area > 70 else 3.2


def squareness(pts) -> float:
    """Length / width of the tightest edge-aligned box."""
    best = None
    for i, (x1, z1) in enumerate(pts):
        x2, z2 = pts[(i + 1) % len(pts)]
        ln = math.hypot(x2 - x1, z2 - z1)
        if ln < 0.2:
            continue
        ux, uz = (x2 - x1) / ln, (z2 - z1) / ln
        u = [px * ux + pz * uz for px, pz in pts]
        v = [pz * ux - px * uz for px, pz in pts]
        w, d = max(u) - min(u), max(v) - min(v)
        if best is None or w * d < best[0]:
            best = (w * d, max(w, d) / max(min(w, d), 0.1))
    return best[1] if best else 1.0


def roof_colour(hexstr: str) -> str:
    """Undo aerial haze, and the blue-green cast it leaves on dark roofs."""
    c = [int(hexstr[i:i + 2], 16) for i in (1, 3, 5)]
    lum = sum(c) / 3
    if c[1] >= c[0]:
        c = [lum + (v - lum) * 0.25 for v in c]
    else:
        c = [lum + (v - lum) * 1.3 for v in c]
    lift = max(0.0, 58 - lum)
    return "#%02x%02x%02x" % tuple(max(0, min(255, round(v + lift))) for v in c)


def roof_form(kind, area, pts, air, tags=None):
    tagged = (tags or {}).get("roof:shape")
    if tagged in ("flat", "gabled", "hipped", "pyramidal"):
        return {"flat": "flat", "gabled": "gable", "hipped": "hip", "pyramidal": "hip"}[tagged]
    if air["flat"]:
        return "flat"
    if air["ridge"]:
        return "cross"
    if kind == "house" and squareness(pts) < 1.2 and area > 70:
        return "hip"
    return "gable"


def estimated_eaves(kind, roof, area, pts, mean_height):
    """Microsoft's height is the estimated *mean* above ground, including the roof."""
    ratio = squareness(pts)
    span = math.sqrt(area / ratio) / 2
    if roof == "cross":
        span *= ratio
    slope = {"house": 0.84, "shed": 0.55, "industrial": 0.2}.get(kind, 0.55)
    rise = min(4.4 if kind == "house" else 3.6, span * slope)
    if roof == "hip":
        rise *= 0.7
    average_roof = 0 if roof == "flat" else rise * (0.33 if roof == "hip" else 0.5)
    minimum, maximum = {"house": (2.5, 8.5), "shed": (1.5, 4.5), "industrial": (2.5, 12)}.get(kind, (2.5, 14))
    return round(max(minimum, min(maximum, mean_height - average_roof)), 1)


def dist_to_roads(x: float, z: float, roads) -> float:
    best = 1e9
    for r in roads:
        for (x1, z1), (x2, z2) in zip(r["pts"], r["pts"][1:]):
            dx, dz = x2 - x1, z2 - z1
            l2 = dx * dx + dz * dz or 1e-9
            t = max(0.0, min(1.0, ((x - x1) * dx + (z - z1) * dz) / l2))
            best = min(best, math.hypot(x - x1 - dx * t, z - z1 - dz * t))
    return best


def apply_seen(buildings):
    """Wall colours and photo details on the finished buildings."""
    with open(WALLS_PATH, "r", encoding="utf-8") as f:
        measured = json.load(f)["walls"]
    mix = list(measured.values())
    at = {}
    for x, z, seen in OBSERVED_AT:
        hit = [b for b in buildings if inside(x, z, b["pts"])]
        if hit:
            at[id(hit[0])] = seen
        else:
            print(f"  OBSERVED_AT: no building at {x}, {z}")
    for b in buildings:
        # The pairs on the north side of 1. mája are one series. The photo shows the gable of number 15; that the others look the same is an estimate.
        if b["street"] == "1. mája" and b["num"].isdigit() and int(b["num"]) % 2:
            b["blank"] = "sides"
        seen = at.get(id(b)) or OBSERVED.get(b["id"])
        if not seen:
            if b["kind"] == "house":
                b["wall"] = measured.get(str(b["id"])) or mix[(b["id"] * 2654435761 >> 7) % len(mix)]
            continue
        if "wall" not in seen and b["kind"] == "house":
            b["wall"] = measured.get(str(b["id"])) or b["wall"]
        for key in ("wall", "facade", "dormer", "kind", "storeys", "roofColor", "door", "bays", "gable", "chimney", "base", "balcony", "skylight", "blank"):
            if key in seen:
                b[key] = seen[key]
        if seen.get("roof") == "mono" and b["roof"] != "mono" and (b.get("wings") or len(b["pts"]) == 4):
            b["roof"] = "mono"
            if len(b["pts"]) == 4:
                b["wings"] = [[v for p in b["pts"] for v in p] + [0.7, 0]]
            else:
                b["wings"] = [over_all(b["wings"][0], b["pts"])]
        if "eave" in seen and b["h"] != seen["eave"]:
            # The ridge stays where the survey has it
            wings = b.get("wings", [])
            top = max((w[8] for w in wings), default=0)
            if top:
                k = max(0.4, top + b["h"] - seen["eave"]) / top
                for w in wings:
                    w[8] = round(w[8] * k, 2)
            b["h"] = seen["eave"]
            b["heightSource"] = "observed-estimate"


def seen_roofs(buildings):
    """Outlines and roofs drawn by hand (SEEN_ROOFS). What a new outline leaves of the old one can become a building of its own."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    at = {b["id"]: b for b in buildings}
    for ident in SEEN_ROOFS:
        if ident not in at:
            print(f"  SEEN_ROOFS: no building {ident}")

    def shape(b, p):
        p = p.simplify(0.15)
        b["pts"] = [[round(x, 2), round(z, 2)] for x, z in p.exterior.coords[:-1]]
        b["cx"], b["cz"], b["area"] = round(p.centroid.x, 2), round(p.centroid.y, 2), round(p.area, 1)

    largest = lambda g: max(getattr(g, "geoms", [g]), key=lambda q: q.area)
    for ident, seen in SEEN_ROOFS.items():
        b = at.get(ident)
        if not b:
            continue
        if seen is None:
            buildings.remove(b)
            continue
        if "pts" in seen:
            old, new = Polygon(b["pts"]).buffer(0), Polygon(seen["pts"]).buffer(0)
            if "without" in seen:
                new = largest(new.difference(unary_union([Polygon(at[k]["pts"]).buffer(0.02) for k in seen["without"]])).buffer(-0.3).buffer(0.3, join_style="mitre"))
            if "rest" in seen:
                part = {**b, "id": max(x["id"] for x in buildings if 7000000000 <= x["id"] < 7100000000) + 1, "num": "", "reg": "", "name": "", **seen["rest"]}
                part = {k: v for k, v in part.items() if v != "" or k in ("num", "name", "street") }
                shape(part, largest(old.difference(new.buffer(0.02)).buffer(-0.2).buffer(0.2, join_style="mitre")))
                buildings.append(part)
            shape(b, new)
        for key in ("roof", "h", "roofColor", "wings"):
            if key in seen:
                b[key] = seen[key]


def paint_annexes(buildings):
    """The survey sees a house and its wing as two roofs. An unnumbered part leaning on a house gets its render, and one as
    tall as a second storey also its windows. That such a part belongs to the house is estimated from the shared wall."""
    from shapely.geometry import Polygon
    from shapely.strtree import STRtree
    shapes = [Polygon(b["pts"]).buffer(0) for b in buildings]
    tree = STRtree(shapes)
    at = {id(b) for x, z, _ in OBSERVED_AT for b in buildings if inside(x, z, b["pts"])}
    done = 0
    for b, p in zip(buildings, shapes):
        if b["kind"] != "shed" or b["num"] or b["name"] or b["area"] > 130 or id(b) in at or b["id"] in OBSERVED or b["id"] in GARAGE_DOORS:
            continue
        hosts = [(p.buffer(0.45).intersection(shapes[k]).area / 0.45, k) for k in tree.query(p.buffer(0.45)) if buildings[k]["kind"] == "house" and buildings[k]["num"]]
        shared, k = max(hosts, default=(0, 0))
        if shared < 2.5 or buildings[k]["street"] == "1. mája":
            continue
        b["wall"] = buildings[k]["wall"]
        done += 1
        if b["h"] >= 5 and buildings[k]["h"] >= 5:
            b["kind"], b["door"] = "house", 0
    print(f"  {done} annexes in the colour of their house")


def close_yards(fences, buildings, barriers, roads):
    """Where the lawn before a house is open, the yard still closes at the house line, from the corner to the neighbour.

    Seen in the stored photos of Gagarinova 36, Štefánikova 12, 1. mája 15 and Mládežnícka 21; for all other houses it is
    estimated. The end points are measured: house corners (lidar), plot boundaries (cadastre), neighbours."""
    from shapely.geometry import LineString, Point, Polygon
    from shapely.ops import nearest_points
    from shapely.strtree import STRtree
    with open(PARCELS_PATH, "r", encoding="utf-8") as f:
        plots = [LineString(r["rings"][0]) for r in json.load(f) if len(r["rings"][0]) > 3]
    streets = [(LineString(r["pts"]), r) for r in roads if r["drivable"] and r["name"] and len(r["pts"]) > 1]
    st = STRtree([g for g, _ in streets])
    shapes = [Polygon(b["pts"]).buffer(0) for b in buildings]
    bt, pt = STRtree(shapes), STRtree(plots)
    lines = [LineString(f["pts"]) for f in fences] + [LineString(b["pts"]) for b in barriers if len(b["pts"]) > 1]
    lt = STRtree(lines)
    placed = [LineString(b["pts"]) for b in EXTRA_BARRIERS]
    ways = [LineString(r["pts"]).buffer(1.2 if not r["drivable"] else r["width"] / 2 + 0.6) for r in roads if len(r["pts"]) > 1]
    wt = STRtree(ways)
    out = []
    crosses = lambda g, tree, geoms: [geoms[k].intersection(g) for k in tree.query(g, predicate="intersects")]
    for b, p in zip(buildings, shapes):
        # Houses in the photos have their fences in EXTRA_BARRIERS
        if b["kind"] != "house" or not b["num"] or b["area"] < 40 or b["id"] in OBSERVED:
            continue
        c = Point(b["cx"], b["cz"])
        near = [k for k in st.query(c.buffer(45)) if streets[k][1]["name"] == b["street"]] or list(st.query(c.buffer(35)))
        if not near:
            continue
        k = min(near, key=lambda k: streets[k][0].distance(c))
        line, road = streets[k]
        s = line.project(c)
        a, e = line.interpolate(max(0, s - 2)), line.interpolate(s + 2)
        ln = a.distance(e) or 1
        ux, uz = (e.x - a.x) / ln, (e.y - a.y) / ln
        foot = line.interpolate(s)
        nx, nz = -uz, ux
        if (foot.x - c.x) * nx + (foot.y - c.y) * nz < 0:
            nx, nz = -nx, -nz
        deep = [x * nx + z * nz for x, z in b["pts"]]
        # A metre behind the front corner
        v = max(deep) - 1.0
        if foot.x * nx + foot.y * nz - v > 32:
            continue
        for sign in (1, -1):
            dx, dz = ux * sign, uz * sign
            u0 = b["cx"] * dx + b["cz"] * dz
            at = lambda t: (dx * (u0 + t) + nx * v, dz * (u0 + t) + nz * v)
            along = lambda x, z: x * dx + z * dz - u0
            ray = LineString([at(-30), at(45)])
            spans = []
            for j in bt.query(ray, predicate="intersects"):
                for g in getattr(shapes[j].intersection(ray), "geoms", [shapes[j].intersection(ray)]):
                    if g.length > 0.05:
                        t = sorted(along(*q) for q in g.coords)
                        spans.append((t[0], t[-1], j))
            own = [t for t in spans if shapes[t[2]] is p]
            if not own:
                continue
            start = max(t[1] for t in own)
            end = None
            for t0, t1, _ in sorted(spans):
                if t1 <= start:
                    continue
                if t0 - start < 0.8:
                    start = max(start, t1)   # wing or neighbour standing against it
                else:
                    end = t0
                    break
            reach = min(end if end is not None else 99, start + 16)
            gap = LineString([at(start + 0.02), at(reach)])
            stops = [along(*q) for g in crosses(gap, lt, lines) for h in getattr(g, "geoms", [g]) for q in h.coords]
            tail = None
            if stops:
                reach = min(stops)
            elif end is None or end > start + 16:
                # Nothing to lean on: up to the plot boundary, and on to the side fence if that begins a little further back
                edge = [t for g in crosses(gap, pt, plots) for h in getattr(g, "geoms", [g]) for q in h.coords for t in [along(*q)] if t > start + 0.8]
                if not edge:
                    continue
                reach = min(edge)
                tip = Point(at(reach))
                close = min((lines[j] for j in lt.query(tip.buffer(3.2))), key=lambda g: g.distance(tip), default=None)
                if close is not None and 0.3 < close.distance(tip) < 3.2:
                    q = nearest_points(close, tip)[0]
                    tail = (q.x, q.y)
            length = reach - start
            if not 0.8 <= length <= 16:
                continue
            path = LineString([at(start), at(reach)])
            # Running along a slanting house wall, or doubling a fence that is there
            spots = [path.interpolate(t, normalized=True) for t in (0.3, 0.6, 0.95)]
            beside = [lines[j] for j in lt.query(path.buffer(1.3), predicate="intersects")]
            if length > 1.6 and any(all(g.distance(q) < 1.2 for q in spots) for g in beside + [p]):
                continue
            if any(all(g.distance(q) < 5 for q in spots) for g in placed):
                continue
            middle = path.interpolate(0.5, normalized=True)
            # Already closed towards the street, or a way leads through
            out_there = line.interpolate(line.project(middle))
            sight = [LineString([q, out_there]) for q in (middle, path.interpolate(0.25, normalized=True), path.interpolate(0.75, normalized=True))]
            if any(len(lt.query(q, predicate="intersects")) for q in sight) or len(wt.query(path, predicate="intersects")):
                continue
            if any(shapes[j].intersection(sight[0]).length > 0.5 for j in bt.query(sight[0], predicate="intersects")):
                continue
            pts = [list(at(start)), list(at(reach))] + ([list(tail)] if tail else [])
            fence = {"pts": [[round(x, 2), round(z, 2)] for x, z in pts], "front": "high", "s": road["name"]}
            if length > 3.2:
                fence["gate"] = round(min(length / 2, 2.4), 1)   # the drive runs along the house
            out.append(fence)
            lines.append(LineString(pts))
        if len(lines) != len(lt.geometries):
            lt = STRtree(lines)
    print(f"  {len(out)} yards closed at the house line, {sum(LineString(f['pts']).length for f in out):.0f} m")
    return fences + out


def over_all(wing, pts):
    """One lean-to roof, stretched from its own rectangle over the whole outline and cut to the walls (64)."""
    x, z = wing[0], wing[1]
    ln = math.hypot(wing[2] - x, wing[3] - z)
    ux, uz = (wing[2] - x) / ln, (wing[3] - z) / ln
    side = 1 if -(wing[6] - x) * uz + (wing[7] - z) * ux > 0 else -1
    u = [(p[0] - x) * ux + (p[1] - z) * uz for p in pts]
    v = [(-(p[0] - x) * uz + (p[1] - z) * ux) * side for p in pts]
    at = lambda a, b: (round(x + ux * a - uz * b * side, 2), round(z + uz * a + ux * b * side, 2))
    corners = [at(min(u), min(v)), at(max(u), min(v)), at(max(u), max(v)), at(min(u), max(v))]
    return [c for p in corners for c in p] + [wing[8], 64]


def split_houses(buildings):
    """Cut one outline in two where the photo shows two houses under the same ridge."""
    for ident, z0, look in SPLITS:
        b = next(b for b in buildings if b["id"] == ident)
        halves = []
        for sign in (1, -1):
            out = []
            for (x1, z1), (x2, z2) in zip(b["pts"], b["pts"][1:] + b["pts"][:1]):
                if sign * (z1 - z0) >= 0:
                    out.append([x1, z1])
                if (z1 - z0) * (z2 - z0) < 0:
                    out.append([round(x1 + (x2 - x1) * (z0 - z1) / (z2 - z1), 2), z0])
            halves.append(out)
        north = {**b, "id": 7_100_000_000 + ident % 1_000_000, "num": "", "street": "", "name": ""}
        for part, pts in ((b, halves[0]), (north, halves[1])):
            part["pts"], part["area"] = pts, round(polygon_area(pts), 1)
            part["cx"], part["cz"] = (round(sum(p[i] for p in pts) / len(pts), 2) for i in (0, 1))
            # 64: each part keeps only the roof above its own walls
            part["wings"] = [w[:9] + [w[9] | 64] for w in b["wings"]]
        north.update({k: v for k, v in look.items() if k != "h"})
        buildings.append(north)
        OBSERVED[north["id"]] = {**{k: v for k, v in look.items() if k != "h"}, "eave": look["h"]}


def inside(x, z, pts):
    hit = False
    for (x1, z1), (x2, z2) in zip(pts, pts[1:] + pts[:1]):
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1:
            hit = not hit
    return hit


def garage_doors(buildings):
    for b in buildings:
        if b["id"] in GARAGE_DOORS:
            b["garage"] = GARAGE_DOORS[b["id"]]
    return buildings


def with_lidar(buildings, named):
    """Measured roofs, heights and outlines instead of the hand-drawn ones (see lidar_buildings.py)."""
    if "--stored" in sys.argv:
        # Roofs as fitted last time: for changes that touch neither OSM buildings, OBSERVED "h"/"roof" nor lidar data
        with open(LIDAR_RESULT_PATH, "r", encoding="utf-8") as f:
            return garage_doors(json.load(f))
    try:
        import lidar_buildings
    except ImportError as e:
        print(f"  {e.name} is not installed: using the stored lidar result. After changing buildings, run\n"
              "  uv run --with shapely --with numpy scripts/build_gajary_map.py")
        with open(LIDAR_RESULT_PATH, "r", encoding="utf-8") as f:
            return garage_doors(json.load(f))
    merged = lidar_buildings.merge(buildings, lambda x, z: dist_to_roads(x, z, named))
    with open(LIDAR_RESULT_PATH, "w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False, separators=(",", ":"))
    return garage_doors(merged)


def by_square(buildings, size=25):
    """Buildings by the squares of the map their outline touches."""
    cells = {}
    for b in buildings:
        xs, zs = [p[0] for p in b["pts"]], [p[1] for p in b["pts"]]
        for i in range(int(min(xs) // size), int(max(xs) // size) + 1):
            for j in range(int(min(zs) // size), int(max(zs) // size) + 1):
                cells.setdefault((i, j), []).append(b)
    return lambda x, z: any(inside(x, z, b["pts"]) for b in cells.get((int(x // size), int(z // size)), []))


def newer_than_the_survey(buildings):
    """Takes out what is gone and puts in what was built since."""
    gone = set()
    for x, z in GONE_AT:
        hit = [b["id"] for b in buildings if inside(x, z, b["pts"])]
        if not hit:
            print(f"  GONE_AT: no building at {x}, {z}")
        gone.update(hit)
    out = [b for b in buildings if b["id"] not in gone]
    for i, (kind, roof, colour, wall, h, pts, *address) in enumerate(EXTRA_BUILDINGS):
        street, num = address or ("", "")
        out.append({
            "id": 7100000001 + i, "name": "", "street": street, "num": num, "kind": kind, "wall": wall, "roof": roof, "roofColor": colour, "h": h,
            "source": "orthophoto", "heightSource": "aerial-estimate",
            "cx": round(sum(p[0] for p in pts) / len(pts), 2), "cz": round(sum(p[1] for p in pts) / len(pts), 2), "area": round(polygon_area(pts), 1), "pts": pts,
        })
    print(f"  {len(gone)} buildings gone since the survey, {len(EXTRA_BUILDINGS)} new")
    return out


def drop_doubles(buildings):
    """An unnamed shed lying mostly inside another building is the same thing seen twice, by two surveys."""
    from shapely.geometry import Polygon
    from shapely.strtree import STRtree
    shapes = [Polygon(b["pts"]).buffer(0) for b in buildings]
    tree = STRtree(shapes)
    gone = set()
    for i in sorted(range(len(buildings)), key=lambda i: shapes[i].area):
        b = buildings[i]
        if b["num"] or b["name"] or b["kind"] != "shed":
            continue
        if any(j != i and j not in gone and shapes[i].intersection(shapes[j]).area > 0.5 * shapes[i].area for j in tree.query(shapes[i])):
            gone.add(i)
    left = [(b, shapes[i]) for i, b in enumerate(buildings) if i not in gone]
    # Neighbours traced a little too large: the bigger one gives way, its roof is cut to the new outline
    tree = STRtree([p for _, p in left])
    for i, (b, p) in enumerate(left):
        for j in tree.query(p):
            c, q = left[j]
            if j == i or q.area > p.area or (q.area == p.area and j > i) or p.intersection(q).area <= 1:
                continue
            rest = p.difference(q.buffer(0.02, join_style="mitre"))
            rest = max(getattr(rest, "geoms", [rest]), key=lambda g: g.area).simplify(0.05)
            if rest.area < 0.6 * p.area or rest.interiors:
                continue
            p = rest
            left[i] = (b, p)
            b["pts"] = [[round(x, 2), round(z, 2)] for x, z in p.exterior.coords[:-1]]
            b["area"] = round(p.area, 1)
            b["wings"] = [w[:9] + [w[9] | 64] for w in b.get("wings", [])]
            if not b["wings"]:
                del b["wings"]
    return [b for b, _ in left]


def open_ways(fences, roads, openings=()):
    """No fence stands across a mapped way: cut an opening as wide as the way. `openings` are single points left open."""
    from shapely.geometry import LineString, Point
    from shapely.strtree import STRtree
    ways = [LineString(r["pts"]) for r in roads]
    spots = [Point(p) for p in openings]
    doors = STRtree(spots)
    tree = STRtree(ways)
    out, cuts = [], 0
    for f in fences:
        line = LineString(f["pts"])
        rest = line
        for k in tree.query(line):
            if ways[k].crosses(line):
                rest = rest.difference(ways[k].buffer(roads[k]["width"] / 2 + 0.4, cap_style="flat"))
        for k in doors.query(line, predicate="dwithin", distance=0.3):
            rest = rest.difference(spots[k].buffer(0.72))
        if rest.equals(line):
            out.append(f)
            continue
        cuts += 1
        for g in getattr(rest, "geoms", [rest]):
            if g.length < 0.6:
                continue
            part = {**f, "pts": [[round(x, 2), round(z, 2)] for x, z in g.coords]}
            if "gate" in f:
                at = f["gate"] - line.project(g.interpolate(0))
                part.pop("gate")
                if 1.7 < at < g.length - 1.7:
                    part["gate"] = round(at, 1)
            out.append(part)
    print(f"  {cuts} fences opened for a way or a house")
    return out


def cut_fence(f, line, rest):
    """The pieces of a fence that are left, each with the gate if it still has room for it."""
    out = []
    for g in getattr(rest, "geoms", [rest]):
        if g.geom_type != "LineString" or g.length < 0.6:
            continue
        part = {**f, "pts": [[round(x, 2), round(z, 2)] for x, z in g.coords]}
        if "gate" in f:
            at = f["gate"] - line.project(g.interpolate(0))
            part.pop("gate")
            if 1.7 < at < g.length - 1.7 or (g.length > 1.2 and g.length > 0.9 * line.length):
                part["gate"] = round(max(0.6, min(g.length - 0.6, at)), 1)
        out.append(part)
    return out


def tidy_fences(fences, buildings, barriers):
    """No fence runs through a house, along its wall, beside another fence or across one.

    The cadastre and the lidar outlines differ by up to a metre, so one real boundary can appear twice or cut a corner of a house."""
    from shapely.geometry import LineString, Polygon
    from shapely.ops import unary_union
    from shapely.strtree import STRtree
    shapes = [Polygon(b["pts"]).buffer(0) for b in buildings]
    houses = STRtree(shapes)
    tight, wide = [p.buffer(0.04, join_style="mitre") for p in shapes], [p.buffer(0.6, quad_segs=2) for p in shapes]
    out = []
    for f in fences:
        line = LineString(f["pts"])
        hit = houses.query(line, predicate="dwithin", distance=0.7)
        if not len(hit):
            out.append(f)
            continue
        rest = line.difference(unary_union([tight[k] for k in hit]))
        beside = unary_union([wide[k] for k in hit])
        parts = [f] if rest.equals(line) else cut_fence(f, line, rest)
        out += [q for q in parts if LineString(q["pts"]).intersection(beside).length < 0.75 * LineString(q["pts"]).length]
    through = len(fences) - len(out)

    # Beside a longer one, or beside a barrier placed from a photo
    lines = [LineString(f["pts"]) for f in out]
    fixed = [LineString(b["pts"]) for b in barriers if len(b["pts"]) > 1]
    tree, seen = STRtree(lines), STRtree(fixed)
    # Street fronts first: they carry the gates
    rank = lambda i: ("front" in out[i], lines[i].length, i)
    bands, fixed_bands = ([g.buffer(0.9, cap_style="flat", quad_segs=2) for g in gs] for gs in (lines, fixed))
    gone = set()
    for i in sorted(range(len(out)), key=rank):
        band = [bands[j] for j in tree.query(lines[i], predicate="dwithin", distance=0.9) if j != i and j not in gone and rank(j) > rank(i)]
        band += [fixed_bands[j] for j in seen.query(lines[i], predicate="dwithin", distance=0.9)]
        if band and lines[i].intersection(unary_union(band)).length > 0.7 * lines[i].length:
            gone.add(i)
    out = [f for i, f in enumerate(out) if i not in gone]

    # What sticks out beyond a crossing fence is a stub of a boundary, not a fence
    lines = [LineString(f["pts"]) for f in out] + fixed
    tree = STRtree(lines)
    left, stubs = [], 0
    for i, f in enumerate(out):
        others = [lines[j] for j in tree.query(lines[i], predicate="crosses")]
        if not others:
            left.append(f)
            continue
        pieces = cut_fence(f, lines[i], lines[i].difference(unary_union([g.buffer(0.02) for g in others])))
        keep = [q for q in pieces if LineString(q["pts"]).length > 3]
        stubs += len(pieces) - len(keep)
        left += keep
    print(f"  fences tidied: {through} at house walls, {len(gone)} doubles, {stubs} stubs dropped, {len(left)} left")
    return left


def clear_barriers(barriers, buildings):
    """Fences and hedges placed by hand end at the walls of buildings."""
    from shapely.geometry import LineString, Polygon
    from shapely.ops import unary_union
    out = []
    for b in barriers:
        if b["kind"] not in ("mesh", "hedge", "fence", "panel"):
            out.append(b)
            continue
        line = LineString(b["pts"])
        hit = [p for p in (Polygon(q["pts"]).buffer(0) for q in buildings if abs(q["cx"] - b["pts"][0][0]) < 160 and abs(q["cz"] - b["pts"][0][1]) < 160) if p.intersects(line)]
        out += [{**b, "pts": q["pts"]} for q in cut_fence(b, line, line.difference(unary_union(hit)))] if hit else [b]
    return out


def properties(plots, buildings, shapes, streets):
    """Which plots belong together, one number per plot; `None` for streets and other common land.

    In the cadastre a house usually stands on a plot of its own, cut out of its yard, so the outline of the house is a plot boundary although nobody
    else lives behind it. Owners are not in the data. A plot with a numbered house is the core of a property; every other one joins the property it
    has the longest border with, step by step from the house to the garden. The borders are measured, that they tell the owner is estimated."""
    import heapq
    from shapely.strtree import STRtree
    tree, bt, st = STRtree(plots), STRtree(shapes), STRtree(streets)
    owner = [None] * len(plots)
    common = [p.area > 6000 or sum(p.intersection(streets[k]).length for k in st.query(p, predicate="intersects")) > 12 for p in plots]
    for n, p in enumerate(plots):
        homes = [int(k) for k in bt.query(p, predicate="intersects") if buildings[k]["num"] and p.intersection(shapes[k]).area > 0.4 * shapes[k].area]
        if homes:
            owner[n], common[n] = homes[0], False
    # One house over two plots, or two numbers on one: the bigger share decided above
    queue, shared = [], {}

    def border(n):
        for k in tree.query(plots[n], predicate="dwithin", distance=0.05):
            k = int(k)
            if k == n or owner[k] is not None or common[k]:
                continue
            gain = shared.setdefault(k, {})
            gain[owner[n]] = gain.get(owner[n], 0) + plots[n].boundary.intersection(plots[k].boundary.buffer(0.05)).length
            heapq.heappush(queue, (-gain[owner[n]], k, owner[n]))

    for n in [n for n, o in enumerate(owner) if o is not None]:
        border(n)
    while queue:
        long, k, o = heapq.heappop(queue)
        if owner[k] is not None or -long < shared[k][o] or -long < 1.5:
            continue
        owner[k] = o
        border(k)
    return owner, common


def wall_sides(buildings, roads):
    """Which walls look on a street and which stand on the boundary to a neighbour, as numbers of the outline's sides.

    `front`: a named street lies straight ahead within 26 m with nothing built between. `cold`: less than 0.8 m
    in front of the wall somebody else's property begins (see `properties`); such walls have no windows (building rules, and so in the photos of
    Mládežnícka 23, Gagarinova 38 and Štefánikova 12)."""
    from shapely.geometry import LineString, Point, Polygon
    from shapely.strtree import STRtree
    with open(PARCELS_PATH, "r", encoding="utf-8") as f:
        plots = [Polygon(r["rings"][0], [h for h in r["rings"][1:] if len(h) > 3]).buffer(0) for r in json.load(f) if len(r["rings"][0]) > 3]
    streets = [LineString(r["pts"]) for r in roads if r["drivable"] and r["name"] and len(r["pts"]) > 1]
    shapes = [Polygon(b["pts"]).buffer(0) for b in buildings]
    st, pt, bt = STRtree(streets), STRtree(plots), STRtree(shapes)
    owner, common = properties(plots, buildings, shapes, streets)
    fronts = colds = lit = more = 0
    for b, p in zip(buildings, shapes):
        under = max(pt.query(p, predicate="intersects"), key=lambda k: plots[k].intersection(p).area, default=None)
        mine = owner[under] if under is not None else None
        pts = b["pts"]
        turn = 1 if sum(a[0] * q[1] - q[0] * a[1] for a, q in zip(pts, pts[1:] + pts[:1])) > 0 else -1
        front, cold = [], []
        for i, (a, q) in enumerate(zip(pts, pts[1:] + pts[:1])):
            ln = math.dist(a, q)
            if ln < 2.2:
                continue
            nx, nz = (q[1] - a[1]) / ln * turn, -(q[0] - a[0]) / ln * turn
            mx, mz = (a[0] + q[0]) / 2, (a[1] + q[1]) / 2
            ray = LineString([(mx + nx * 0.3, mz + nz * 0.3), (mx + nx * 26, mz + nz * 26)])
            at = min((Point(ray.coords[0]).distance(ray.intersection(streets[k])) for k in st.query(ray, predicate="intersects")), default=None)
            if at is not None:
                way = LineString([ray.coords[0], ray.interpolate(at)])
                if not any(shapes[k] is not p for k in bt.query(way, predicate="intersects")):
                    front.append(i)
                    continue
            # Survey and cadastre differ by some decimetres, so look a little past the line
            beyond = [int(k) for k in pt.query(Point(mx + nx * 0.9, mz + nz * 0.9), predicate="intersects")]
            if beyond and not any(k == under or common[k] or (mine is not None and owner[k] == mine) for k in beyond):
                cold.append(i)
        # Nobody lives in a house without a window: where every wall came out cold, the one with the most free ground before it has them
        if b["kind"] not in ("shed", "industrial", "bastion"):
            free, foot = {}, {}
            for i, (a, q) in enumerate(zip(pts, pts[1:] + pts[:1])):
                ln = math.dist(a, q)
                if ln < 2.6:
                    continue
                nx, nz = (q[1] - a[1]) / ln * turn, -(q[0] - a[0]) / ln * turn
                mx, mz = (a[0] + q[0]) / 2, (a[1] + q[1]) / 2
                foot[i] = Point(mx + nx * 0.45, mz + nz * 0.45)
                look = LineString([(mx + nx * 0.3, mz + nz * 0.3), (mx + nx * 15, mz + nz * 15)])
                free[i] = min((Point(look.coords[0]).distance(shapes[k].intersection(look)) for k in bt.query(look, predicate="intersects") if shapes[k] is not p), default=15)
            # The outlines of annexes may overlap their house, and then stand nought metres away
            seen = [i for i in free if free[i] > 0.4 and not any(shapes[k] is not p for k in bt.query(foot[i], predicate="intersects"))]
            # And one goes in through the yard: a house with nothing but its street front and cold walls has its door in the most open of the others
            back = [i for i in seen if i not in front and math.dist(pts[i], pts[(i + 1) % len(pts)]) > 3]
            if back and all(i in cold for i in back) or seen and all(i in cold for i in seen):
                cold.remove(max(back or seen, key=lambda i: free[i] * min(math.dist(pts[i], pts[(i + 1) % len(pts)]), 9)))
                lit += 1
            # Three blind sides of a whole house are more likely a boundary drawn wrong: open walls get windows until a third of the free wall has them
            size = lambda i: math.dist(pts[i], pts[(i + 1) % len(pts)])
            for i in sorted((i for i in seen if i in cold and free[i] > 3), key=lambda i: -free[i] * min(size(i), 9)) if b["num"] else []:
                if sum(size(k) for k in seen if k not in cold) >= sum(map(size, seen)) / 3:
                    break
                cold.remove(i)
                more += 1
        if front:
            b["front"] = front
        if cold:
            b["cold"] = cold
        fronts, colds = fronts + len(front), colds + len(cold)
    print(f"  {fronts} walls on a street, {colds} on the boundary to a neighbour, {lit} houses got windows and door on their most open wall, {more} open walls of nearly blind houses got windows")
    return [owner[k] if k is not None else None for k in (max(pt.query(p, predicate="intersects"), key=lambda k: plots[k].intersection(p).area, default=None) for p in shapes)], owner, plots


def ways_in(buildings, fences, roads, homes, owner, plots):
    """Garage doors, gates through the house and front doors in the walls on a street, as [side, middle in metres from the corner, width, kind].

    What is measured is the ground before the wall (derive_ways_in.py): a drive needs something to drive into, a garden path a door, and where only grass
    grows there is neither. The rest is estimated: a yard no gate leads into is entered through the house, as usual in rows of houses closed to the street."""
    from shapely.geometry import LineString, Point
    from shapely.strtree import STRtree
    with open(WAYS_IN_PATH, "r", encoding="utf-8") as f:
        measured = json.load(f)
    gates = [LineString(f["pts"]).interpolate(f["gate"]) for f in fences if "gate" in f] if fences else []
    gt = STRtree(gates)
    open_yards = {owner[k] for k in range(len(plots)) if owner[k] is not None and len(gt.query(plots[k], predicate="dwithin", distance=0.9))}
    streets = [(LineString(r["pts"]), r["width"]) for r in roads if r["drivable"] and r["name"] and len(r["pts"]) > 1]
    st = STRtree([g for g, _ in streets])

    def away(b, i):
        (x, z), (dx, dz), _, ln = outwards(b, i)
        m = Point(x + dx * ln / 2, z + dz * ln / 2)
        return min((streets[k][0].distance(m) - streets[k][1] / 2 for k in st.query(m, predicate="dwithin", distance=30)), default=30)

    through = {}   # property -> building with the best place for a gate
    count = {"garage": 0, "gate": 0, "door": 0, "grass": 0}
    for n, b in enumerate(buildings):
        if b["kind"] not in ("house", "shed") or b["id"] in OBSERVED or b.get("blank"):
            continue
        annex = b["kind"] == "shed" or not b["num"]
        ways, known, pts = [], [], b["pts"]
        for i, share, runs in measured.get(str(b["id"]), []):
            a, q = pts[i], pts[(i + 1) % len(pts)]
            ln = math.dist(a, q)
            at = lambda t: Point(a[0] + (q[0] - a[0]) * t / ln, a[1] + (q[1] - a[1]) * t / ln)
            # Paved from end to end tells nothing: a pavement, or a yard open to the street
            if share > 0.75 and ln > 4.5:
                # A small flat annex of a house, paved up to its wall: estimated to be the garage
                if b["kind"] == "house" and annex and ln < 8 and b["area"] < 75 and b["h"] < 3.6 and b["roof"] in ("flat", "mono"):
                    ways.append([i, round(ln / 2, 2), 2.7, "garage"])
                if ln > 5 and homes[n] is not None and not annex:
                    through.setdefault(homes[n], []).append((0, n, i, ln))
                continue
            known.append(i)
            for c, e in runs:
                m, wide = (c + e) / 2, e - c
                # The drive to the gate beside the house often reaches a little past its corner
                spill = (c < 0.6 and len(gt.query(at(0), predicate="dwithin", distance=5))) or (ln - e < 0.6 and len(gt.query(at(ln), predicate="dwithin", distance=5)))
                # The front of a house keeps room for a window beside its gate
                if wide >= 2.2 and ln >= (2.8 if annex else 6.4) and b["h"] > 2 and not (spill and not annex):
                    # In a tall house it is the garage on the ground floor; a low one has a gate only where it closes the yard to the street:
                    # no other gate leads in, and the house stands on the street
                    kind = "garage" if annex or b["h"] >= 5 else "gate"
                    if kind == "gate" and (homes[n] in open_yards or away(b, i) > 6):
                        continue
                    leaves = 2 if annex and wide >= 5.4 else 1
                    w = min(2.7, wide / leaves + 0.3, (ln - 0.4) / leaves - 0.2)
                    if not annex and max(m - w / 2, ln - m - w / 2) < 2.2:
                        m = w / 2 + 0.2 if m < ln / 2 else ln - w / 2 - 0.2
                    for k in range(leaves):
                        mid = m + (k - (leaves - 1) / 2) * (w + 0.35)
                        ways.append([i, round(min(max(mid, w / 2 + 0.2), ln - w / 2 - 0.2), 2), round(w, 2), kind])
                elif 1 <= wide <= 2 and c > 0.5 and ln - e > 0.5 and not annex and b["h"] > 2.4 and len(runs) <= 3:
                    ways.append([i, round(m, 2), 1.1, "door"])
        # One front door, the one with the clearest path; the narrower ones are bare spots
        doors = sorted((w for w in ways if w[3] == "door"), key=lambda w: -next(e - c for i, _, r in measured[str(b["id"])] if i == w[0] for c, e in r if abs((c + e) / 2 - w[1]) < 0.02))
        widest = max((w for w in ways if w[3] != "door" and not annex), key=lambda w: w[2], default=None)
        ways = [w for w in ways if w[3] == "garage" and annex or w is widest or (doors and w is doors[0])]
        if ways:
            b["ways"] = ways
        if known:
            b["seen"] = known
            count["grass"] += not ways
    for b in buildings:
        if b["id"] in WAYS_SEEN:
            b.pop("ways", None)
            b["seen"] = b.get("front", [])
            if WAYS_SEEN[b["id"]]:
                b["ways"] = WAYS_SEEN[b["id"]]
    for home, found in through.items():
        if home in open_yards or any(w[3] in ("gate", "garage") for n, h in enumerate(homes) if h == home for w in buildings[n].get("ways", [])):
            continue
        _, n, i, ln = max(found, key=lambda f: f[3])
        if buildings[n]["id"] not in WAYS_SEEN and ln > 8 and buildings[n]["h"] > 2.7 and away(buildings[n], i) < 6:
            buildings[n].setdefault("ways", []).append([i, 1.7, 2.7, "gate"])
    for b in buildings:
        for w in b.get("ways", []):
            count[w[3]] += 1
    print(f"  {count['garage']} garage doors, {count['gate']} gates through houses, {count['door']} front doors; {count['grass']} buildings with grass before their street walls")


def outwards(b, i):
    """First corner, direction and outward normal of side i, and its length."""
    pts = b["pts"]
    a, q = pts[i], pts[(i + 1) % len(pts)]
    turn = 1 if sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(pts, pts[1:] + pts[:1])) > 0 else -1
    ln = math.dist(a, q)
    return a, ((q[0] - a[0]) / ln, (q[1] - a[1]) / ln), ((q[1] - a[1]) / ln * turn, -(q[0] - a[0]) / ln * turn), ln


def clear_fronts(fences, buildings):
    """No street fence runs along the front of a house within 1.9 m: cadastre and lidar put the same line there twice, and the fence hid door and windows."""
    from shapely.geometry import LineString, Polygon
    from shapely.strtree import STRtree
    strips = []
    for b in buildings:
        for i in b.get("front", []):
            (x, z), (dx, dz), (nx, nz), ln = outwards(b, i)
            strips.append(Polygon([(x + dx * s + nx * o, z + dz * s + nz * o) for s, o in ((0.05, -0.3), (ln - 0.05, -0.3), (ln - 0.05, 1.9), (0.05, 1.9))]))
    tree, out, cuts = STRtree(strips), [], 0
    for f in fences:
        line = rest = LineString(f["pts"])
        for k in tree.query(line, predicate="intersects") if "front" in f else []:
            # A fence that only meets the wall stays
            if line.intersection(strips[k]).length > 2.3:
                rest = rest.difference(strips[k])
        if rest.equals(line):
            out.append(f)
        else:
            cuts += 1
            out += cut_fence(f, line, rest)
    print(f"  {cuts} street fences cut where they ran along the front of a house")
    return out


def keep_ways_free(fences, buildings, roads):
    """No garage opens into a wall, and no closed fence runs along a lane or stands in the drive before a gate."""
    from shapely.geometry import LineString, MultiLineString, Polygon
    from shapely.strtree import STRtree
    outlines = [Polygon(b["pts"]).buffer(0) for b in buildings]
    houses = STRtree(outlines)
    shut, taken = 0, [LineString(r["pts"]).buffer(r["width"] / 2 - 0.4, cap_style=2) for r in roads if r["drivable"] and len(r["pts"]) > 1]
    for n, b in enumerate(buildings):
        kept = []
        for w in b.get("ways", []):
            (x, z), (dx, dz), (nx, nz), _ = outwards(b, w[0])
            c = (x + dx * w[1], z + dz * w[1])
            drive = LineString([(c[0] + nx * k, c[1] + nz * k) for k in (0.3, 3.2)]).buffer(w[2] / 2 - 0.25, cap_style=2)
            if any(k != n and outlines[k].intersection(drive).area > 0.4 for k in houses.query(drive)):
                shut += 1
                continue
            kept.append(w)
            taken.append(drive)
        if "ways" in b:
            b["ways"] = kept
            if not kept:
                del b["ways"]
    tree, out, cut = STRtree(taken), [], 0
    for f in fences:
        line = LineString(f["pts"]) if len(f["pts"]) > 1 else None
        hit = [taken[k] for k in tree.query(line) if taken[k].intersection(line).length > 0.5] if line is not None and "gate" not in f else []
        if not hit:
            out.append(f)
            continue
        cut += 1
        for h in hit:
            line = line.difference(h)
        for part in line.geoms if isinstance(line, MultiLineString) else [line]:
            if part.length > 0.8:
                out.append({**f, "pts": [[round(x, 2), round(z, 2)] for x, z in part.coords]})
    print(f"  {cut} fences cut where they ran along a lane or stood in a drive, {shut} ways in dropped that led into a wall")
    return out


def gates_before(fences, buildings, roads):
    """A gate in the fence before every garage, gate and front door. A fence whose gate is somewhere else is parted, so that each piece has its own."""
    from shapely.geometry import LineString, Point
    from shapely.ops import substring
    from shapely.strtree import STRtree
    streets = [(LineString(r["pts"]), r["width"]) for r in roads if r["drivable"] and r["name"] and len(r["pts"]) > 1]
    st = STRtree([g for g, _ in streets])
    moved = added = 0
    for b in buildings:
        for i, at, _, kind in b.get("ways", []):
            (x, z), (dx, dz), (nx, nz), _ = outwards(b, i)
            c = (x + dx * at, z + dz * at)
            ray = LineString([(c[0] + nx * 0.2, c[1] + nz * 0.2), (c[0] + nx * 26, c[1] + nz * 26)])
            far = min((ray.intersection(streets[k][0]).distance(Point(c)) - streets[k][1] / 2 for k in st.query(ray, predicate="intersects")), default=0)
            if far < 0.5:
                continue
            ray = substring(ray, 0, far)
            for n, f in enumerate(fences):
                if not any(min(abs(p[0] - c[0]), abs(p[1] - c[1])) < 60 for p in f["pts"]):
                    continue
                line = LineString(f["pts"])
                if not line.intersects(ray):
                    continue
                s = line.project(line.intersection(ray).centroid)
                if "gate" in f and abs(f["gate"] - s) < (1.2 if kind != "door" else 6):
                    continue
                s = round(max(0.6, min(line.length - 0.6, s)), 1)
                front = {"front": f.get("front", "low")}
                if "gate" not in f or abs(f["gate"] - s) < 5:
                    moved += "gate" in f
                    added += "gate" not in f
                    fences[n] = {**f, **front, "gate": s}
                    continue
                half = (f["gate"] + s) / 2
                for lo, hi in ((0, half), (half, line.length)):
                    g = substring(line, lo, hi)
                    part = {**f, **front, "pts": [[round(u, 2), round(v, 2)] for u, v in g.coords], "gate": round(next(t for t in (s, f["gate"]) if lo <= t <= hi) - lo, 1)}
                    if lo:
                        fences.append(part)
                    else:
                        fences[n] = part
                added += 1
    print(f"  gates before garages and doors: {added} new, {moved} moved")
    return fences


def yards_reached(fences, buildings, homes, owner):
    """Every house has a way into its yard: where a property has neither a gate nor a door, garage or gate in a wall, its street fence gets a gate. Estimated."""
    from shapely.geometry import LineString, Point, Polygon
    from shapely.strtree import STRtree
    with open(PARCELS_PATH, "r", encoding="utf-8") as f:
        plots = [Polygon(r["rings"][0], [h for h in r["rings"][1:] if len(h) > 3]).buffer(0) for r in json.load(f) if len(r["rings"][0]) > 3]
    tree = STRtree(plots)
    beside = lambda g: {owner[k] for k in tree.query(g, predicate="dwithin", distance=0.9) if owner[k] is not None}
    done = {h for h, b in zip(homes, buildings) if h is not None and b.get("ways")}
    for f in fences:
        if "gate" in f:
            done |= beside(LineString(f["pts"]).interpolate(f["gate"]))
    best = {}
    for n, f in enumerate(fences):
        line = LineString(f["pts"])
        if "front" in f and "gate" not in f and line.length > 1.3:
            for h in beside(line.interpolate(0.5, normalized=True)) - done:
                if line.length > best.get(h, (0,))[0]:
                    best[h] = (line.length, n)
    for long, n in best.values():
        fences[n]["gate"] = round(min(long / 2, 2.4), 1)
    left = [b for k, b in enumerate(buildings) if b["num"] and b["kind"] == "house" and homes[k] == k and k not in done and k not in best]
    fenced = STRtree([LineString(f["pts"]) for f in fences if "front" in f])
    shut = [b for b in left if len(fenced.query(Point(b["cx"], b["cz"]), predicate="dwithin", distance=9))]
    print(f"  {len(best)} yards without a way in got a gate; {len(left)} houses are open to the street or stand wall to wall, {len(shut)} of them near a street fence")


def prune_phantom_fences(fences, buildings, areas, seen):
    """Drop cadastral fences that Street View shows do not exist: lines in farmland/meadow/water,
    on unbuilt parcels far from any building, giant field-edge lines, or verified open zones."""
    from shapely.geometry import LineString, Polygon
    from shapely.strtree import STRtree

    with open(PARCELS_PATH, "r", encoding="utf-8") as f:
        parcels = [Polygon(r["rings"][0], r["rings"][1:]).buffer(0) for r in json.load(f) if len(r["rings"][0]) >= 4]
    b_polys = [Polygon(b["pts"]).buffer(0) for b in buildings]
    h_polys = [Polygon(b["pts"]).buffer(0) for b in buildings if b.get("kind") == "house" and b.get("area", 0) > 35]
    bt, ht, pt = STRtree(b_polys), STRtree(h_polys), STRtree(parcels)
    has_bldg = [any(parcels[i].intersection(b_polys[k]).area > 8 for k in bt.query(parcels[i])) for i in range(len(parcels))]
    bad_areas = [Polygon(a["pts"]).buffer(0) for a in areas if a.get("kind") in ("farmland", "meadow", "water") and len(a.get("pts", [])) >= 3]
    at = STRtree(bad_areas) if bad_areas else None
    removes = seen.get("remove", [])

    kept, dropped = [], {"area": 0, "unbuilt": 0, "field": 0, "seen": 0}
    for f in fences:
        ln = LineString(f["pts"])
        mid = ln.interpolate(0.5, normalized=True)
        # 1. Verified open zones from July 2026 Street View
        if any(
            (not r.get("frontOnly") or f.get("front"))
            and (not r.get("street") or f.get("s") == r["street"])
            and math.hypot(mid.x - r["x"], mid.y - r["z"]) <= r["r"]
            for r in removes
        ):
            dropped["seen"] += 1
            continue
        # 2. Fences cutting through farmland, meadow, or water
        if at is not None and any(bad_areas[k].intersects(ln) and bad_areas[k].intersection(ln).length > 1.0 for k in at.query(ln)):
            dropped["area"] += 1
            continue
        # 3. Unbuilt parcels far from any building
        near_p = [k for k in pt.query(mid.buffer(1.2)) if parcels[k].distance(mid) < 1.2]
        if not any(has_bldg[k] for k in near_p):
            d_b = min((b_polys[k].distance(ln) for k in bt.query(ln.buffer(25))), default=99.0)
            if d_b > 12.0:
                dropped["unbuilt"] += 1
                continue
        # 4. Giant field/industrial-edge front lines (> 45 m) far from any house
        if f.get("front") and ln.length > 45.0:
            d_h = min((h_polys[k].distance(ln) for k in ht.query(ln.buffer(30))), default=99.0)
            if d_h > 14.0:
                dropped["field"] += 1
                continue
        kept.append(f)
    print(f"  pruned phantom fences: {dropped['area']} in farmland/meadow/water, {dropped['unbuilt']} on unbuilt lots, {dropped['field']} field-edge, {dropped['seen']} Street View verified open")
    return kept


def apply_seen_fences(fences, seen):
    """Apply July 2026 Street View verified fence materials, colours, gates, and yard doors."""
    from shapely.geometry import LineString, Point

    applied = 0
    for ov in seen.get("overrides", []):
        target = Point(ov["x"], ov["z"])
        best_i, best_d = None, ov.get("r", 10.0)
        for i, f in enumerate(fences):
            if ov.get("street") and f.get("s") != ov["street"]:
                continue
            if not f.get("front"):
                continue
            d = LineString(f["pts"]).distance(target)
            if d < best_d:
                best_i, best_d = i, d
        if best_i is not None:
            for k in ("kind", "wallColor", "h", "gate", "gateW", "colour", "door", "doorColor"):
                if k in ov:
                    fences[best_i][k] = ov[k]
            applied += 1
    added = 0
    for item in seen.get("add", []):
        fences.append({k: v for k, v in item.items() if k not in ("panoId", "date", "note")})
        added += 1
    print(f"  applied Street View fence specs: {applied} updated, {added} added")
    return fences


def main():
    from shapely.geometry import LineString, Point, Polygon, box
    from shapely.ops import unary_union
    with open(RAW_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
    with open(WEST_PATH, "r", encoding="utf-8") as f:
        data["elements"] += json.load(f)["elements"]
    with open(WATER_PATH, "r", encoding="utf-8") as f:
        data["elements"] += json.load(f)["elements"]
    with open(AERIAL_PATH, "r", encoding="utf-8") as f:
        aerial = json.load(f)
    with open(SUPPLEMENT_PATH, "r", encoding="utf-8") as f:
        supplement = json.load(f)
    with open(ROAD_ADJUSTMENTS_PATH, "r", encoding="utf-8") as f:
        road_adjustments = json.load(f)["roads"]

    nodes = {}
    ways = []
    for el in data["elements"]:
        if el["type"] == "node":
            # Overpass repeats a node without tags when a way uses it: never let that copy win.
            if el.get("tags") or el["id"] not in nodes:
                nodes[el["id"]] = el
        elif el["type"] == "way":
            ways.append(el)

    roads = []
    buildings = []
    areas = []
    waterways = []
    barriers = []
    parkings = []
    crossings = []
    power_poles = []
    pois = []
    benches = []
    bus_stops = []

    drivable_types = {
        "primary", "secondary", "tertiary", "unclassified",
        "residential", "living_street", "service", "track"
    }
    walk_types = {"footway", "path", "cycleway", "pedestrian", "steps"}

    for w in ways:
        tags = w.get("tags", {})
        raw_pts = [nodes[nid] for nid in w.get("nodes", []) if nid in nodes]
        if len(raw_pts) < 2:
            continue
        pts = [to_xz(p["lat"], p["lon"]) for p in raw_pts]

        if "highway" in tags:
            hw = tags["highway"]
            if hw not in drivable_types and hw not in walk_types:
                continue
            if not any(in_bounds(x, z, 200.0) for x, z in pts):
                continue
            adjustment = road_adjustments.get(str(w["id"]), {})
            for pts_, width_, surface_ in SPEK_WAYS.get(w["id"], []):
                roads.append({"id": w["id"], "name": "", "type": "path", "drivable": False, "width": width_, "lanes": 0, "surface": surface_,
                              "pts": pts_, "widthSource": "aerial-estimate"})
            if w["id"] in SPEK_WAYS:
                continue
            width = tagged_width(tags) or adjustment.get("width", STREET_WIDTH.get(tags.get("name", ""), road_width(hw)))
            roads.append({
                "id": w["id"],
                "name": tags.get("name", ""),
                "type": hw,
                "drivable": hw in drivable_types,
                "width": WAY_WIDTH.get(w["id"], width),
                "lanes": int(tags["lanes"]) if str(tags.get("lanes", "")).isdigit() else 0,
                "surface": tags.get("surface", "asphalt" if hw in drivable_types and hw != "track" else "gravel"),
                "pts": WAY_LINES.get(w["id"], list)([list(p) for p in adjustment.get("pts", pts)]),
                "widthSource": "osm" if tagged_width(tags) else "aerial-estimate" if adjustment else "default",
            })
        elif "barrier" in tags:
            if any(in_bounds(x, z, 80.0) for x, z in pts):
                barriers.append({
                    "kind": tags["barrier"],
                    "pts": pts,
                })
        elif tags.get("amenity") == "parking" and "building" not in tags:
            if len(pts) >= 3:
                if pts[0] == pts[-1]:
                    pts = pts[:-1]
                cx = sum(p[0] for p in pts) / len(pts)
                cz = sum(p[1] for p in pts) / len(pts)
                if in_bounds(cx, cz, 80.0):
                    parkings.append({"cx": round(cx, 2), "cz": round(cz, 2), "pts": pts})
        elif "building" in tags:
            if len(pts) < 3:
                continue
            if pts[0] == pts[-1]:
                pts = pts[:-1]
            if len(pts) < 3:
                continue
            cx = sum(p[0] for p in pts) / len(pts)
            cz = sum(p[1] for p in pts) / len(pts)
            if not in_bounds(cx, cz, 40.0):
                continue
            area = polygon_area(pts)
            if area < 6.0:
                continue
            kind = classify_building(tags, area)
            seen = OBSERVED.get(w["id"], {})
            kind = seen.get("kind", kind)
            if w["id"] in BASTION_IDS:
                kind = "bastion"
            height = seen.get("h") or (6.2 if w["id"] in TWO_STOREY else estimate_height(kind, tags, area, pts))
            air = aerial["roofs"].get(str(w["id"]), {"c": "#8a7a6c", "flat": 0, "ridge": 0})
            roof = seen.get("roof") or roof_form(kind, area, pts, air, tags)
            mean_height = supplement["meanHeights"].get(str(w["id"]))
            height_source = "estimate"
            if seen.get("h") or w["id"] in TWO_STOREY:
                height_source = "observed-estimate"
            elif "height" in tags or "building:levels" in tags:
                height_source = "osm"
            elif mean_height and kind in ("house", "shed", "industrial"):
                height = estimated_eaves(kind, roof, area, pts, mean_height)
                height_source = "aerial-height-estimate"
            elif tags.get("addr:street") == "1. mája" and kind == "house" and roof == "gable":
                height = 4.4  # raised-basement houses visible on this street
            buildings.append({
                "id": w["id"],
                "name": "" if w["id"] in NAMES_GONE else tags.get("name") or tags.get("addr:housename", ""),
                "street": tags.get("addr:street", ""),
                "num": tags.get("addr:streetnumber") or tags.get("addr:conscriptionnumber", ""),
                "wall": seen.get("wall", PLASTER[(w["id"] * 2654435761 >> 7) % len(PLASTER)]),
                "roof": roof,
                "roofColor": roof_colour(air["c"]),
                "kind": kind,
                "h": height,
                "source": "osm",
                "heightSource": height_source,
                "cx": round(cx, 2),
                "cz": round(cz, 2),
                "area": round(area, 1),
                "pts": pts,
            })
            for key in ("roofSlope", "facade"):
                if key in seen:
                    buildings[-1][key] = seen[key]
        elif "waterway" in tags:
            if tags.get("tunnel") != "culvert" and any(in_bounds(x, z, 150.0) for x, z in pts):
                waterways.append({
                    "name": tags.get("name", ""),
                    "type": tags["waterway"],
                    "pts": pts,
                })
        elif any(k in tags for k in ("leisure", "landuse")) or tags.get("natural") in ("water", "wetland"):
            lu = tags.get("landuse", "") or tags.get("natural", "")
            le = tags.get("leisure", "")
            if lu in ("residential",):
                continue
            if len(pts) < 3:
                continue
            if pts[0] == pts[-1]:
                pts = pts[:-1]
            cx = sum(p[0] for p in pts) / len(pts)
            cz = sum(p[1] for p in pts) / len(pts)
            if lu == "wetland":
                # Only the reeds at the edge of the map can be seen
                part = Polygon(pts).buffer(0).intersection(box(MIN_X, MIN_Z - 60, MAX_X, MAX_Z))
                part = max(getattr(part, "geoms", [part]), key=lambda g: g.area)
                pts = [[round(x, 2), round(z, 2)] for x, z in part.exterior.coords[:-1]]
                cx, cz = (sum(p[k] for p in pts) / len(pts) for k in (0, 1))
            if not in_bounds(cx, cz, 120.0):
                continue
            if lu == "industrial" and cx < -840:
                continue  # oil wells and yards behind the village: the aerial photo shows them better than a grey sheet
            kind = le if le else lu
            if tags.get("sport"):
                kind = f"pitch_{tags['sport']}"
            areas.append({
                "name": tags.get("name", ""),
                "kind": kind,
                "cx": round(cx, 2),
                "cz": round(cz, 2),
                "pts": pts,
            })

    for i, (surface, width, pts) in enumerate(EXTRA_ROADS):
        roads.append({"id": 7200000001 + i, "name": "", "type": "service" if surface != "gravel" else "track", "drivable": True, "width": width, "lanes": 0,
                      "surface": surface, "pts": pts, "widthSource": "aerial-estimate"})

    # Unaddressed buildings standing well back from every street are barns and outbuildings.
    named = [r for r in roads if r["drivable"] and r["name"]]
    for bd in buildings:
        if bd["kind"] == "house" and not bd["num"] and not bd["name"] and bd["heightSource"] == "estimate" and dist_to_roads(bd["cx"], bd["cz"], named) > 26:
            bd["kind"] = "shed"
            bd["h"] = 2.6

    # Independent aerial footprint detections that have no matching OSM building.
    # These are screened against the orthophoto and carry no inferred address or name.
    for candidate in supplement["buildings"]:
        if candidate["id"] in NOT_BUILDINGS:
            continue
        ident = candidate["id"]
        pts = candidate["pts"]
        area = polygon_area(pts)
        cx = sum(p[0] for p in pts) / len(pts)
        cz = sum(p[1] for p in pts) / len(pts)
        mean = candidate["meanHeight"]
        is_home = area >= 65 and mean >= 3.5 and dist_to_roads(cx, cz, named) < 25
        kind = "industrial" if area > 500 else "house" if is_home else "shed"
        air = aerial["roofs"].get(str(ident), {"c": "#8a7a6c", "flat": int(mean < 2), "ridge": 0})
        roof = roof_form(kind, area, pts, air)
        buildings.append({
            "id": ident, "name": "", "street": "", "num": "", "kind": kind,
            "wall": PLASTER[(ident * 2654435761 >> 7) % len(PLASTER)],
            "roof": roof, "roofColor": roof_colour(air["c"]),
            "h": estimated_eaves(kind, roof, area, pts, mean),
            "source": "aerial-detection", "heightSource": "aerial-height-estimate",
            "cx": round(cx, 2), "cz": round(cz, 2), "area": round(area, 1), "pts": pts,
        })

    buildings = with_lidar(buildings, named)
    split_houses(buildings)
    apply_seen(buildings)
    seen_roofs(buildings)
    place_looks.lower_masts(buildings, 230, 16, set(OBSERVED) | set(SEEN_ROOFS))

    buildings = newer_than_the_survey([b for b in buildings if b["id"] not in NOT_BUILDINGS])
    buildings = drop_doubles(buildings)
    paint_annexes(buildings)
    covered = by_square(buildings)
    city_limits = []

    # Process POI nodes
    for nid, n in nodes.items():
        tags = n.get("tags", {})
        if not tags:
            continue
        x, z = to_xz(n["lat"], n["lon"])
        if not in_bounds(x, z, 60.0):
            continue
        if tags.get("amenity") == "bench":
            benches.append([x, z])
            continue
        if tags.get("highway") == "crossing":
            crossings.append([x, z])
            continue
        if tags.get("traffic_sign") == "city_limit":
            city_limits.append([x, z])
            continue
        if tags.get("power") == "pole":
            power_poles.append([x, z])
            continue
        if tags.get("highway") == "bus_stop":
            bus_stops.append({
                "name": tags.get("name", "Zastávka Gajary"),
                "x": x,
                "z": z,
                "shelter": tags.get("shelter") == "yes",
                "route": tags.get("route_ref", "260"),
            })
            continue

        poi_kind = None
        label = tags.get("name", "")
        if tags.get("amenity") == "ice_cream":
            label = label or "Zmrzlina"
        if tags.get("shop") == "car_repair":
            poi_kind = "car_repair"
        elif tags.get("brand") == "COOP Jednota" or tags.get("shop") in ("convenience", "supermarket"):
            poi_kind = "shop"
        elif tags.get("amenity") in ("pub", "bar", "restaurant", "cafe", "ice_cream"):
            poi_kind = tags["amenity"]
        elif tags.get("amenity") == "post_office":
            poi_kind = "post_office"
            label = "Slovenská pošta / Obecný úrad"
        elif tags.get("amenity") == "parcel_locker":
            poi_kind = "alzabox" if "alza" in (tags.get("brand", "") + tags.get("operator", "")).lower() else "zbox"
            label = tags.get("brand") or tags.get("name") or "Z-Box"
        elif tags.get("military") == "bunker":
            poi_kind = "bunker"
            label = f"Bunker {tags.get('name', 'LO vz.37')}"
        elif tags.get("historic") in ("wayside_cross", "memorial"):
            poi_kind = tags["historic"]
            label = label or ("Kríž" if poi_kind == "wayside_cross" else "Pamätník")
        elif tags.get("shop") in ("florist", "trade"):
            poi_kind = "shop"
        elif tags.get("amenity") == "veterinary":
            poi_kind = "clinic"
            label = label or "Veterina Gajary"

        if label in CHANGED:
            label, poi_kind = CHANGED[label]
        locker = SEEN_LOCKERS.get((poi_kind, x, z))
        if locker:
            x, z = locker[:2]
        if poi_kind:
            pois.append({
                "name": label or poi_kind.title(),
                "kind": poi_kind,
                "x": x,
                "z": z,
                "lat": round(n["lat"], 6),
                "lon": round(n["lon"], 6),
                **({"yaw": locker[2]} if locker else {}),
            })

    # Also add named landmark buildings as POIs for GPS / minimap / missions
    for b in buildings:
        if b["name"] and b["kind"] in ("church", "fire_station", "school", "kindergarten", "community", "municipal", "clinic", "gym", "chapel", "industrial"):
            pois.append({
                "name": b["name"],
                "kind": b["kind"],
                "x": b["cx"],
                "z": b["cz"],
                "lat": round(LAT0 - b["cz"] / METERS_PER_DEG, 6),
                "lon": round(LON0 + b["cx"] / (METERS_PER_DEG * COS_LAT), 6),
            })

    areas += spek_water()
    for name, kind, x, z in PLACES:
        pois.append({"name": name, "kind": kind, "x": x, "z": z, "lat": round(LAT0 - z / METERS_PER_DEG, 6), "lon": round(LON0 + x / (METERS_PER_DEG * COS_LAT), 6)})

    # Add ŠK Gajary football pitch POI
    for a in areas:
        if a["kind"] == "pitch_soccer":
            pois.append({
                "name": "ŠK Gajary – Futbalové ihrisko",
                "kind": "stadium",
                "x": a["cx"],
                "z": a["cz"],
                "lat": round(LAT0 - a["cz"] / METERS_PER_DEG, 6),
                "lon": round(LON0 + a["cx"] / (METERS_PER_DEG * COS_LAT), 6),
            })

    with open(WEST_TREES_PATH, "r", encoding="utf-8") as f:
        aerial["trees"] = [t for t in aerial["trees"] if t[0] >= WEST_EDGE] + json.load(f)["trees"]
    with open(PLOT_FENCES_PATH, "r", encoding="utf-8") as f:
        plot_fences = json.load(f)
    # Duckweed and lily pads look like crowns from the air; and nothing grows on the dam
    wet = unary_union([Polygon(a["pts"]).buffer(0.4) for a in areas if a["kind"] == "water"] + [LineString(DAM).buffer(2.6)]
                      + [LineString([b[:2], b[2:4]]).buffer(2.4) for b in SPEK["bridges"]] + [LineString(s["pts"]).buffer(s["width"] / 2 + 0.6) for s in SPEK["slabs"]])
    before = len(aerial["trees"])
    aerial["trees"] = [t for t in aerial["trees"] if not wet.covers(Point(t[0], t[1]))]
    print(f"  {before - len(aerial['trees'])} trees standing in water dropped")
    lanes = unary_union([LineString(r["pts"]).buffer(r["width"] / 2 + 1.6) for r in roads if len(r["pts"]) > 1 and in_bounds(*r["pts"][0])])
    for wood in WOODS:
        shape, crowns = Polygon(wood), [t for t in aerial["trees"]]
        x0, z0, x1, z1 = shape.bounds
        for i in range(int((x1 - x0) / 5.2) + 1):
            for j in range(int((z1 - z0) / 5.2) + 1):
                k = (i * 7919 + j * 104729) % 1000
                x, z = x0 + i * 5.2 + k % 37 / 10, z0 + j * 5.2 + k % 41 / 11
                at = Point(x, z)
                if shape.contains(at) and not wet.covers(at) and not lanes.covers(at) and all(math.hypot(t[0] - x, t[1] - z) > 4.4 for t in crowns):
                    aerial["trees"].append([round(x, 1), round(z, 1), round(2.4 + k % 23 / 12, 1)])
    print(f"  {len(aerial['trees'])} trees with the woods round Špek")
    middle = lambda pts: [(pts[0][k] + pts[-1][k]) / 2 for k in (0, 1)]
    plot_fences = [f for f in plot_fences if not any(s["kind"] == "open" and inside(*middle(f["pts"]), s["pts"]) for s in SURFACES)
                   and not any(inside(*middle(f["pts"]), area) for area in NO_FENCES)]
    with open(SEEN_WINDOWS_PATH, "r", encoding="utf-8") as f:
        place_windows.apply(buildings, json.load(f))
    with open(OPENINGS_PATH, "r", encoding="utf-8") as f:
        openings = json.load(f)["openings"]
    with open(SEEN_FENCES_PATH, "r", encoding="utf-8") as f:
        seen_fences = json.load(f)
    plot_fences = prune_phantom_fences(plot_fences, buildings, areas, seen_fences)
    plot_fences = close_yards(open_ways(plot_fences, roads, openings), buildings, barriers + EXTRA_BARRIERS, roads)
    plot_fences = [f for f in plot_fences if not any(s["kind"] == "open" and inside(*middle(f["pts"]), s["pts"]) for s in SURFACES)]
    plot_fences = tidy_fences(plot_fences, buildings, barriers + EXTRA_BARRIERS)
    barriers = open_ways(barriers, roads)
    owners = wall_sides(buildings, roads)
    plot_fences = clear_fronts(plot_fences, buildings)
    ways_in(buildings, plot_fences, roads, *owners)
    plot_fences = gates_before(plot_fences, buildings, roads)
    plot_fences = keep_ways_free(plot_fences, buildings, roads)
    # Once more: cutting leaves short remains, and close_yards may add lines in verified open zones
    plot_fences = [f for f in plot_fences if not any(s["kind"] == "open" and inside(*middle(f["pts"]), s["pts"]) for s in SURFACES)]
    plot_fences = prune_phantom_fences(plot_fences, buildings, areas, seen_fences)
    plot_fences += [dict(f) for f in SEEN_FENCES]
    yards_reached(plot_fences, buildings, *owners[:2])
    plot_fences = apply_seen_fences(plot_fences, seen_fences)
    # Both numbers of the state register: the one along the street is `num`, the one of the village `reg`
    registered = {(t.get("addr:street", ""), t.get("addr:streetnumber") or t["addr:conscriptionnumber"]): t["addr:conscriptionnumber"]
                  for t in (e.get("tags", {}) for e in data["elements"]) if t.get("addr:conscriptionnumber")}
    for b in buildings:
        reg = registered.get((b["street"], b["num"])) if b["num"] else None
        if reg:
            b["reg"] = reg
        if b["id"] in STREETS:
            b["street"] = STREETS[b["id"]]
    with open(GRAVES_PATH, "r", encoding="utf-8") as f:
        graves = json.load(f)
    for stop in bus_stops:
        stop.update(STOP_LOOKS.get((stop["name"], stop["shelter"]), {}))

    out = {
        "meta": {
            "village": "Gajary",
            "district": "Malacky",
            "region": "Záhorie / Bratislavský kraj, Slovakia",
            "lat0": LAT0,
            "lon0": LON0,
            "cosLat": round(COS_LAT, 8),
            "metersPerDeg": METERS_PER_DEG,
            # Up to the west end of Pivovar, where the road leaves the village
            "bounds": {"minX": MIN_X - 60.0, "maxX": MAX_X, "minZ": MIN_Z, "maxZ": MAX_Z},
        },
        "roads": roads,
        "buildings": buildings,
        "areas": areas,
        "waterways": waterways,
        "barriers": clear_barriers(barriers + EXTRA_BARRIERS, buildings),
        "plotFences": plot_fences,
        "parkings": parkings,
        "stalls": parking_stalls(),
        "crossings": crossings,
        "powerPoles": power_poles,
        "pois": pois,
        "benches": benches,
        "busStops": bus_stops,
        "cityLimits": city_limits,
        "trees": SEEN_TREES + [t for t in aerial["trees"] if not covered(t[0], t[1])
                               and all(math.hypot(t[0] - s[0], t[1] - s[1]) > 3.5 for s in SEEN_TREES)
                               and not any(s["kind"] == "open" and inside(t[0], t[1], s["pts"]) for s in SURFACES)],
        "streetPoles": STREET_POLES,
        "surfaces": SURFACES,
        "props": PROPS,
        "graves": graves,
        "beds": BEDS,
        "parkedBus": PARKED_BUS,
        "spek": SPEK,
        "trafficGround": TRAFFIC_GROUND,
    }

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))

    size_kb = os.path.getsize(OUT_PATH) / 1024
    print(f"Wrote {OUT_PATH} ({size_kb:.1f} KB)")
    print(f"  Roads: {len(roads)}, Buildings: {len(buildings)}, Areas: {len(areas)}, Barriers: {len(barriers)}, Parkings: {len(parkings)}, Crossings: {len(crossings)}, PowerPoles: {len(power_poles)}, POIs: {len(pois)}")


if __name__ == "__main__":
    main()
