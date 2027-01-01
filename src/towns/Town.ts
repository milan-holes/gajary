import type { Icon } from '../ui/Icons';
import type { FenceKind } from '../world/PlotFences';
import type { Rink } from '../world/Ice';
import type { TownPlaces } from '../world/places/Rooms';
import type { GroundPlan } from '../world/Stadium';
import type { Landmark } from '../world/landmarks/Landmark';

export type TownId = 'gajary' | 'kostoliste' | 'jakubov' | 'malacky' | 'stupava' | 'marianka' | 'zahorska-bystrica' | 'lamac' | 'devin' | 'devinska-nova-ves' | 'karlova-ves' | 'koliba' | 'nove-mesto' | 'ruzinov' | 'trnavka' | 'raca' | 'vajnory' | 'vrakuna' | 'podunajske-biskupice' | 'stare-mesto' | 'petrzalka' | 'jarovce' | 'rusovce' | 'cunovo';

/** Places the player can start at or jump to. Each lies on free ground outside every wall; tests check that. */
export interface TravelPlace {
  id: string;
  icon: Icon;
  sk: string;
  en: string;
  x: number;
  z: number;
  /** Way the player looks on arrival; 0 is south. */
  yaw?: number;
}

export interface StreetProfile {
  /** Paved sidewalk: which side (compass, or both) and how wide the verge between it and the kerb is. */
  walk?: { side: 'N' | 'S' | 'both'; verge: number; tan?: boolean };
  kerb?: boolean;
  /** Fence types seen on the street, repeated in proportion. */
  fences: FenceKind[];
}

/** A road that leads on into the next place: where it leaves this map. */
export interface Link {
  to: TownId;
  x: number;
  z: number;
  /** Kilometres that lie between the two maps, for the board beside the road and the clock. */
  km: number;
  /** Metres around the point in which a road that leaves the map counts as this one, 60 if not given: less where other streets leave close by. */
  within?: number;
}

/** Where trains go: first the track that leads west or south, then the other one. */
export interface RailPlan {
  /** Name on the boards of the station, where it is not that of the place. */
  station?: string;
  ways: {
    to: string;
    /** Place one comes to on this train, and how far it is; without one the train brings its passenger back. */
    town?: TownId;
    km?: number;
    /** Stations on the way there: whoever boarded at one of them comes in on this line too. */
    past?: TownId[];
    /** Other trains leave on the same track, in turn with these. */
    also?: { to: string; town: TownId; km: number }[];
    /** Points the train passes, in its direction; without them it takes the main line. */
    via?: [number, number][];
    /** Where its platform is, if it is not the first of the map, which both use. */
    platform?: [number, number];
  }[];
}

export interface ZonePlan { id: string; kind: 'repair' | 'heal' | 'fuel' | 'wash'; name: string; en: string; x: number; z: number }
export interface RampPlan { x: number; z: number; yaw: number; length: number; width: number; height: number }

/**
 * Everything that is true of one place only. The code that draws and runs a place asks here instead of knowing Gajary by heart: whoever adds a
 * place writes one such file and gives it a map made by scripts/build_place.py.
 */
export interface Town {
  id: TownId;
  /** File in public/data without its ending. */
  map: string;
  name: string;
  /** Slovak "do Gajár", "Okraj obce Gajary". */
  into: string;
  edge: string;
  /** Under the name on the welcome board. */
  board: string;
  icon: Icon;
  /** West, north, east and south edge of the map, metres in the coordinates of Gajary. */
  area: [number, number, number, number];
  /** The village the game is about: feasts, missions, jobs, the league and most of what is modelled by hand are there and nowhere else. */
  home: boolean;
  /** The first spawn is where one arrives without having chosen anything. */
  spawns: TravelPlace[];
  /** Fast travel in the big map. */
  travel: TravelPlace[];
  /** Where the player wakes up after a lost fight, and where whoever has no bed wakes up after far too much. */
  clinic: { x: number; z: number; yaw: number };
  bench: { x: number; z: number };
  /** Where people gather. */
  hubs: { x: number; z: number }[];
  /** Streets the traffic starts on, how many cars drive there, and which street has priority. */
  busy: string[];
  cars: number;
  main: string;
  /** What single streets look like, and all the others. */
  streets: Record<string, StreetProfile>;
  plain: { major: StreetProfile; minor: StreetProfile };
  /** A borough of a city: listed under its name. */
  city?: string;
  links: Link[];
  /** Trains. Without it they run along the main lines from north to south and end at the edge of the map. */
  rail?: RailPlan;
  /** Roads that cross the railway on a bridge, by their id, with the height of the carriageway above the rails. */
  flyovers?: { road: number; height: number }[];
  /** Roughly the middle of the channel rafts go down, from the top. */
  rapids?: [number, number][];
  zones: ZonePlan[];
  ramps: RampPlan[];
  /** Hidden golden crowns. */
  crowns: { x: number; z: number; label: string }[];
  /** Football ground: club, and pitch if it is not that of Gajary. */
  club: string;
  pitch?: GroundPlan;
  /** Lanes of a running track round it. */
  track?: number;
  /** Rinks, if they are not the ponds of Gajary. */
  rinks?: readonly Rink[];
  /** Rooms and grounds of its own, see world/places. */
  places?: TownPlaces;
  /** Further ground that is level although the land around is not: squares, platforms. */
  levels?: { x: number; z: number; r: number; soft?: number; y?: number }[];
  /** Buildings with a model of their own, by their id in the map. */
  landmarks: Record<number, Landmark>;
}
