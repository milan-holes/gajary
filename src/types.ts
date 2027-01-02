import type { Shopfront } from './world/Shopfronts';
import type { MoravaData } from './world/Morava';
import type { RangeData } from './world/ShootingRange';

export interface MapBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Ground outside the village map. `fine`: where the aerial photograph is fetched in its better resolution. */
export interface OuterPart extends MapBounds {
  fine?: MapBounds;
}

export interface MapMeta {
  village: string;
  district: string;
  region: string;
  lat0: number;
  lon0: number;
  cosLat: number;
  metersPerDeg: number;
  /** Which place this is (src/towns); Gajary is not named. */
  place?: string;
  /** The village. */
  bounds: MapBounds;
  /** Further parts of the playable world that touch the village: the fields and the river in the west, the shooting range in the east. */
  beyond?: OuterPart[];
}

export interface RoadData {
  id: number;
  name: string;
  type: string;
  drivable: boolean;
  width: number;
  widthSource?: 'osm' | 'aerial-estimate' | 'default';
  lanes?: number;
  surface: string;
  /** 1 = only in the direction of its points, -1 = only against it. */
  oneway?: 1 | -1;
  /** A bridge on the map. Only with `up` does it leave the ground. */
  bridge?: 1;
  /** Height of each point above the zero of the terrain where the road passes over something or leads up to that, null where it lies on the ground (scripts/place_levels.py). */
  up?: (number | null)[];
  /** Pieces one can pass under, by the number of their first point; the other lifted ones are banks. */
  open?: number[];
  pts: [number, number][];
}

export interface BuildingData {
  id: number;
  name: string;
  street: string;
  /** House number (orientačné číslo, else súpisné). */
  num: string;
  /** Number in the register of the village (súpisné číslo). */
  reg?: string;
  /** Plaster colour: observed in Street View where a frame exists, else a local shade. */
  wall: string;
  /** Gable ridge runs along the long axis; "cross" runs across it; "mono" slopes one way. */
  roof: 'gable' | 'cross' | 'hip' | 'flat' | 'mono';
  /**
   * Roof pieces fitted to the walls: four corners (x, z), ridge height above the eave, flags.
   * The ridge runs parallel to corner sides 0-1 and 2-3; of a "mono" roof 2-3 is the high side.
   * Flags: 1 / 2 = the end at side 3-0 / 1-2 dies into the main roof; 4 << side = that side touches a neighbour.
   */
  wings?: number[][];
  /** Observed roof rise/run ratio, before the roof-type adjustment. */
  roofSlope?: number;
  facade?: 'doubleWhite' | 'doubleBrown' | 'raisedWhite' | 'raisedBrown' | 'wideWhite' | 'wideBrown' | 'glass' | 'grid' | 'bands' | 'loggia' | 'frame';
  /** Colour of the balconies of a block, a number in `ACCENTS` (textures.ts): seen in a picture, or a guess. */
  accent?: number;
  /** Which way a long slab runs, as an angle from +X to +Z: its two ends are walls without windows. */
  ends?: number;
  /** A roof window in its own little gable on the street side, seen in Street View. */
  dormer?: 1;
  /** 0 = a street photo shows no door on the street side, 1 = it shows one. Without it the door is on the yard side, unless the house has none. */
  door?: 0 | 1;
  /** Sides of the outline (side i runs from point i to the next) with a named street straight ahead, and those on the boundary to a neighbour. */
  front?: number[];
  cold?: number[];
  /**
   * Garage doors, gates through the house and front doors in the walls on a street: side, middle in metres from its first corner, width, kind.
   * Read off the paved ground before the wall in the aerial photo (`scripts/derive_ways_in.py`); a few are estimated.
   */
  ways?: [side: number, at: number, width: number, kind: 'garage' | 'gate' | 'door'][];
  /** Glass fronts of shops on the ground floor; not in the file, worked out by world/Shopfronts.ts. */
  shops?: Shopfront[];
  /** Street walls whose ground the aerial photo shows clearly: without an entry in `ways` nobody goes in there. */
  seen?: number[];
  /** Colour of the walls under the ridge ends where a photo shows them unlike the street front. */
  gable?: string;
  /** Chimney where the aerial photo shows it: x, z, colour. */
  chimney?: [number, number, string];
  /** Colour of the garage door, seen in a street photo. */
  garage?: string;
  /** Walls that get no generated windows, because a street photo shows them otherwise; SeenHouses.ts draws what is really there. */
  blank?: 'sides' | 'all';
  /**
   * Windows of a wall measured in a street photo (`scripts/place_windows.py`): side, middle in metres from its first corner, sill above the ground, width, height, kind.
   * Such a wall has these windows and no generated ones; one entry of width 0 is a wall seen without windows.
   */
  windows?: [side: number, at: number, sill: number, width: number, height: number, kind?: 'balcony' | 'loggia'][];
  /** Frames of those windows; white if not given. */
  frame?: 'brown' | 'dark';
  /** Foot of those walls in a colour of its own, and how high it reaches. */
  plinth?: [colour: string, height: number];
  /** Windows in the ground floor of the street front, counted in a street photo. */
  bays?: number;
  /** Colour of the foot of the wall, or of the whole ground floor of a taller building, seen in a street photo. */
  base?: string;
  /** A street photo shows a balcony door behind a railing in the middle of the front. */
  balcony?: 1;
  /** Number of roof windows a street photo shows on the street side. */
  skylight?: number;
  /** Floors counted in a street photo or by OpenStreetMap, or estimated from others like it (`scripts/place_looks.py`); else taken from the wall height. */
  storeys?: number;
  /** Roof colour sampled from aerial imagery. */
  roofColor: string;
  kind: string;
  h: number;
  source?: 'osm' | 'aerial-detection' | 'lidar' | 'orthophoto';
  heightSource?: 'estimate' | 'observed-estimate' | 'osm' | 'aerial-height-estimate' | 'aerial-estimate' | 'lidar' | 'floors';
  cx: number;
  cz: number;
  area: number;
  pts: [number, number][];
}

export interface AreaData {
  name: string;
  kind: string;
  cx: number;
  cz: number;
  pts: [number, number][];
  /** Islands in a lake or river. */
  holes?: [number, number][][];
  /** Water with a level of its own, metres above the sea: a reservoir and the river below its dam. */
  level?: number;
  /** Vineyard: the way its rows run, as read from the aerial photo. Without it none are seen there. */
  rows?: number;
}

export interface WaterwayData {
  name: string;
  type: string;
  pts: [number, number][];
}

export interface PoiData {
  name: string;
  kind: string;
  x: number;
  z: number;
  lat: number;
  lon: number;
  /** Way the front looks, where a street photo shows it. */
  yaw?: number;
}

export interface BusStopData {
  name: string;
  x: number;
  z: number;
  shelter: boolean;
  route: string;
  /** Point the shelter faces, when that is not simply the nearest street. */
  face?: [number, number];
  /** Rebuilt in 2024 with a bike shelter, planters and a notice board. */
  extras?: 1;
}

/** Planted bed: outline from the orthophoto, planting from municipal photos. */
export interface BedData {
  kind: 'flowers' | 'perennials' | 'mulch' | 'shrubs' | 'juniper';
  pts: [number, number][];
}

/** Graves measured on the orthophoto. */
export interface GraveData {
  /** Direction from the foot of a grave to its headstone. */
  yaw: number;
  /** [x, z, width, colour] of every slab. */
  slabs: [number, number, number, string][];
}

export interface BarrierData {
  kind: string;
  /** Render colour of a wall, where a street photo shows it. */
  color?: string;
  /** Top of a "panel" or "hedge"; for a panel also its bottom and whether it is ribbed sheet. */
  h?: number;
  from?: number;
  ribs?: 1;
  /** Panel in a steel frame, or a block wall with pillars and coping. */
  frame?: 'steel' | 'pillars' | 'slabs';
  pts: [number, number][];
}

/** Fence or wall on a plot boundary of the cadastre. */
export interface PlotFenceData {
  pts: [number, number][];
  /** On the street side: "low" in front of a house set back from the street, "high" between houses on the building line. */
  front?: 'low' | 'high';
  /** Observed fence or wall material (overrides the street profile guess). */
  kind?: 'concrete' | 'masonry' | 'corrugated' | 'wood' | 'hedge' | 'picket' | 'mesh' | 'railing';
  /** Observed wall, slab or slat colour (hex, overrides the street palette). */
  wallColor?: string;
  /** Observed height in metres. */
  h?: number;
  /** Middle of the driveway gate, in metres along the line. */
  gate?: number;
  /** Observed driveway gate width in metres. */
  gateW?: number;
  /** Colour of the gate, seen in a street photo. */
  colour?: string;
  /** Observed pedestrian door to the yard (metres along the line), or false when none exists. */
  door?: number | false;
  /** Observed pedestrian door colour when different from the main gate. */
  doorColor?: string;
  /** Street it looks on, for its usual kind of fence. */
  s?: string;
}

export interface ParkingData {
  cx: number;
  cz: number;
  pts: [number, number][];
}

/** Paved ground outside the carriageways; "open" only keeps generated fences and poles away. */
export interface SurfaceData {
  kind: 'asphalt' | 'concrete' | 'gravel' | 'grassPaver' | 'paver' | 'sand' | 'open';
  pts: [number, number][];
}

/** One bus line in a place, driven from stop to stop along the streets (scripts/build_place.py). */
export interface LineData {
  no: string;
  /** Places the line comes from and goes on to; '' where it ends here. */
  from: string;
  to: string;
  /** Middle of the street on the way out and on the way back. */
  out: [number, number][];
  back: [number, number][];
  stopsOut: [name: string, x: number, z: number][];
  stopsBack: [name: string, x: number, z: number][];
  /** What the front of the bus says on the way out and back, if it is not the next place. */
  boards?: [out: string, back: string];
}

/** One way of a tram through a place, along its real tracks (scripts/tram_lines.py). */
export interface TramWay {
  no: string;
  /** Places it comes from and goes on to; '' where it ends here. */
  from: string;
  to: string;
  pts: [number, number][];
  /** In the order they are served: metres along the way, and what the front says there. */
  stops: [name: string, at: number, board: string][];
  /** Its end meets its beginning. */
  loop?: 1;
}

export interface TramData {
  tracks: [number, number][][];
  lines: TramWay[];
  /** Portals. */
  tunnel?: [[number, number], [number, number]];
  bed?: 'grass';
  /** Tracks on bridges, by their number: as `up` and `open` of a road. */
  up?: Record<string, { up?: (number | null)[]; open?: number[] }>;
}

export interface RailData {
  /** Running line, as against sidings. */
  main: 0 | 1;
  pts: [number, number][];
}

/** Height of the ground (scripts/build_terrain.py): rows from north to south, in centimetres above `low`, metres above the sea. */
export interface TerrainData {
  x0: number;
  z0: number;
  step: number;
  nx: number;
  nz: number;
  low: number;
  /** Level of the river above `low`. */
  river?: number;
  h: number[];
}

export interface GajaryMapData {
  /** Only places with hills have it. */
  terrain?: TerrainData;
  /** Tall houses of the boroughs next door: middle, turn, width, depth, height, and the ground under them in metres above the sea. */
  beyond?: [x: number, z: number, yaw: number, w: number, d: number, h: number, y: number][];
  meta: MapMeta;
  roads: RoadData[];
  buildings: BuildingData[];
  areas: AreaData[];
  waterways: WaterwayData[];
  /** What stands over a street that goes through a house: outline, underside and top in metres, colours. Written by scripts/place_passages.py. */
  overhead?: { pts: [number, number][]; from: number; h: number; wall: string; roofColor: string }[];
  barriers?: BarrierData[];
  plotFences?: PlotFenceData[];
  parkings?: ParkingData[];
  /** Single parking spaces, four corners each. */
  stalls?: [number, number][][];
  crossings?: [number, number][];
  powerPoles?: [number, number][];
  pois: PoiData[];
  benches: [number, number][];
  busStops: BusStopData[];
  cityLimits?: [number, number][];
  /** [x, z, crown radius] from aerial imagery; those seen in a street photo add kind (0 broadleaf, 1 conifer, 2 thuja) and height. */
  trees?: [number, number, number, number?, number?][];
  /** [x, z, type] of poles seen in street photos; type 1 is a low steel post with a loudspeaker. */
  streetPoles?: [number, number, number][];
  surfaces?: SurfaceData[];
  /** [x, z, yaw, kind] of small things seen in street photos. */
  props?: [number, number, number, string][];
  beds?: BedData[];
  graves?: GraveData;
  /** Bus waiting at the terminus in the orthophoto: x, z, yaw. */
  parkedBus?: [number, number, number];
  spek?: SpekData;
  lines?: LineData[];
  rails?: RailData[];
  trams?: TramData;
  /** Outlines of the platforms. */
  railPlatforms?: [number, number][][];
  /** Traffic lights. */
  signals?: [number, number][];
  /** The river and what stands there (world/Morava.ts). */
  morava?: MoravaData;
  /** The land around the shooting range (world/ShootingRange.ts). */
  range?: RangeData;
  /** Children's traffic ground: middle lines of its streets, and the roundabout as x, z, radius. */
  trafficGround?: { roads: [number, number][][]; ring: [number, number, number] };
}

/** The lake Špek, read from the orthophoto. */
export interface SpekData {
  /** Middle line of the grass dam between the basin and the channel. */
  dam: [number, number][];
  gaps: [number, number][][];
  /** Footbridges: x1, z1, x2, z2, width. */
  bridges: [number, number, number, number, number][];
  /** Promenade of concrete panels. */
  slabs: { pts: [number, number][]; width: number }[];
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cx: number;
  cz: number;
  kind: string;
  /** Exact outline. Without it the axis-aligned box itself is solid. */
  pts?: [number, number][];
  /** Rooms inside a solid block: whoever is in there does not feel it. */
  holes?: [number, number][][];
  /** Height of a fence or wall; a jumping person clears it. */
  top?: number;
  /** Underside of something that hangs in the air: who is lower walks under it. */
  base?: number;
  /** Belongs to a bridge or its banks. Nothing else stops those who are on one. */
  deck?: boolean;
  /** The bank of a pond, or the railing of a bridge over it: neither stops a swimmer. `boat`: edge of a jetty, which stops nothing but boats. */
  wet?: 'shore' | 'rail' | 'boat';
  /** An open gate stops nobody. */
  off?: boolean;
  /** Number of the last lookup that saw it (GajaryWorld.resolveCircleCollision). */
  mark?: number;
}

export interface MissionStep {
  label: string;
  x: number;
  z: number;
  radius: number;
  hint: string;
}

export interface MissionDef {
  id: string;
  title: string;
  subtitle: string;
  reward: number;
  timeLimit?: number;
  wantedOnStart?: number;
  steps: MissionStep[];
}
