import * as THREE from 'three';
import { RoadNet, type Leg } from './RoadNet';
import type { GajaryWorld } from '../world/GajaryWorld';
import type { TextureBundle } from '../textures';
import { apart, effort, paceOf, straight, wayFree } from './Overtaking';
import type { RoadData } from '../types';
import { BUS, bikeModel, busModel, carModel, carWheel, simpleBike, simpleCar, type BikeKind, type CarBody } from './VehicleModels';
import { settings } from '../settings';
import { tr } from '../i18n';
import { planParkedFleet, type ParkedSpot } from './ParkedFleet';
import { StreetFleet } from './StreetFleet';
import type { Seat } from './Humanoid';
import { Wreckage } from './Wreckage';
import { Damage } from './Damage';
import { fly, floorUnder, HELI, Rotor, type Air } from './Helicopter';
import { TANK, TANK_PAINT, TankBody } from './Tank';
import { HELM, HULL, Wake, buildBoat, float, isBoat, type BoatKind } from './Boats';
import { BUGGY, BUGGY_SEAT, BUGGY_WHEELS, buildBuggy, stripDown } from './Racers';
import { GARBAGE, garbageBody } from './GarbageTruck';
import { FIRE, fireBody, fireText } from './FireEngine';
import { TRACTOR, TRACTOR_BLUE, TRACTOR_RED, makeOf, tractorBody, tractorGlass, tractorName, tractorWheel } from './FarmTractor';
import { veteran, type Veteran, type VeteranKind } from './Veterans';
import { PADDOCK, onClay } from '../world/Autocross';
import { lanesApart } from '../world/Islands';

export type VehicleKind =
  | 'octavia' | 'felicia' | 'sport' | 'tractor' | 'police' | 'firetruck'
  | 'fabia' | 'golf' | 'suv' | 'van' | 'bus' | 'tank' | 'helicopter' | 'buggy' | 'autocross' | 'taxi' | 'garbage' | 'ambulance'
  | OldCar
  | BoatKind
  | BikeKind;

/** Vintage cars of the Fičák; the lorry of the strongmen stays where it is. */
export type OldCar = Exclude<VeteranKind, 'kamion'>;
const OLD_CARS: string[] = ['tourer', 'saloon', 'beetle', 'hvan'] satisfies OldCar[];
const isOldCar = (kind: VehicleKind): kind is OldCar => OLD_CARS.includes(kind);
const oldCars = new Map<string, Veteran>();
/** Where the driver of the open one sits: on the right, as before the war. */
const TOURER_SEAT = { saddle: 0.68, seatZ: -0.62, seatX: -0.3, grip: { x: 0.15, y: 1.12, ahead: 0.5 }, pegs: { x: 0.12, y: 0.5, z: 0.72 } };

export const CAR_BODY: Partial<Record<VehicleKind, CarBody>> = {
  octavia: 'wagon', police: 'wagon', felicia: 'hatch', fabia: 'hatch', golf: 'hatch', sport: 'coupe', suv: 'suv', van: 'van', autocross: 'hatch', taxi: 'wagon', ambulance: 'transporter',
};

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  maxSpeed: number; // m/s
  accel: number;
  turnSpeed: number;
  width: number;
  length: number;
  height: number;
  maxHp: number;
  /** Two-wheelers: the rider stays visible, the machine leans, no roof over your head. */
  bike?: Seat['pose'];
  /** Runs on tracks: turns on the spot, pushes cars aside, and hardly feels it. */
  tracks?: boolean;
  /** Floats, and goes nowhere else. */
  boat?: boolean;
  /** No roof and no doors: whoever drives stays visible, and nothing of it bends. */
  open?: boolean;
  /** Made for clay and jumps. */
  dirt?: boolean;
  /** How fast villagers drive it, m/s. */
  cruise?: number;
}

const SPECS: Record<VehicleKind, VehicleSpec> = {
  octavia: {
    kind: 'octavia',
    name: 'Škoda Octavia Combi',
    maxSpeed: 31,
    accel: 16,
    turnSpeed: 2.35,
    width: 1.9,
    length: 4.5,
    height: 1.45,
    maxHp: 110,
  },
  felicia: {
    kind: 'felicia',
    name: 'Škoda Felicia 1.3 MPI',
    maxSpeed: 28,
    accel: 15,
    turnSpeed: 2.65,
    width: 1.75,
    length: 4.0,
    height: 1.4,
    maxHp: 90,
  },
  sport: {
    kind: 'sport',
    name: 'Záhorie GT Coupé',
    maxSpeed: 42,
    accel: 24,
    turnSpeed: 2.75,
    width: 1.95,
    length: 4.45,
    height: 1.25,
    maxHp: 100,
  },
  tractor: {
    kind: 'tractor',
    name: 'Zetor 7211 Traktor',
    maxSpeed: 18,
    cruise: 7.5,
    accel: 11,
    turnSpeed: 2.0,
    width: 2.1,
    length: 4.1,
    height: 2.55,
    maxHp: 220,
  },
  police: {
    kind: 'police',
    name: 'POLÍCIA SR — Škoda Patrol',
    maxSpeed: 36,
    accel: 21,
    turnSpeed: 2.6,
    width: 1.92,
    length: 4.55,
    height: 1.5,
    maxHp: 130,
  },
  firetruck: {
    kind: 'firetruck',
    name: 'DHZO Gajary — Tatra Hasiči',
    maxSpeed: 26,
    accel: 13,
    turnSpeed: 1.85,
    width: FIRE.width,
    length: FIRE.length,
    height: FIRE.height,
    maxHp: 260,
  },
  fabia: { kind: 'fabia', name: 'Škoda Fabia', maxSpeed: 29, accel: 15, turnSpeed: 2.6, width: 1.7, length: 3.95, height: 1.45, maxHp: 95 },
  golf: { kind: 'golf', name: 'Volkswagen Golf', maxSpeed: 33, accel: 17, turnSpeed: 2.55, width: 1.72, length: 3.95, height: 1.43, maxHp: 100 },
  suv: { kind: 'suv', name: 'Nissan X-Trail', maxSpeed: 32, accel: 15, turnSpeed: 2.2, width: 1.88, length: 4.55, height: 1.7, maxHp: 140 },
  van: { kind: 'van', name: 'Peugeot Rifter', maxSpeed: 28, accel: 13, turnSpeed: 2.2, width: 1.88, length: 4.45, height: 1.85, maxHp: 130 },
  bus: { kind: 'bus', name: 'ARRIVA — linka 260', maxSpeed: 24, accel: 7, turnSpeed: 0.95, width: BUS.wid, length: BUS.len, height: BUS.high, maxHp: 320 },
  // The real one did 34 km/h; here 45, or the way from the bunker to the church would be long (guess)
  tank: { kind: 'tank', name: 'Tank LT vz. 35', maxSpeed: 12.5, accel: 6.5, turnSpeed: 1.15, width: TANK.width, length: TANK.length, height: TANK.height, maxHp: 900, tracks: true },
  // A light four-seater goes about 200 km/h; a bit less here, a place is crossed in a minute as it is (guess)
  helicopter: { kind: 'helicopter', name: 'Vrtuľník', maxSpeed: 48, accel: 11, turnSpeed: 1.25, width: HELI.width, length: HELI.length, height: HELI.height, maxHp: 160 },
  buggy: { kind: 'buggy', name: 'Autokrosová bugina', maxSpeed: 34, accel: 22, turnSpeed: 2.9, width: BUGGY.width, length: BUGGY.length, height: BUGGY.height, maxHp: 150, open: true, dirt: true },
  autocross: { kind: 'autocross', name: 'Škoda Felicia — autokros', maxSpeed: 32, accel: 19, turnSpeed: 2.75, width: 1.8, length: 4.1, height: 1.5, maxHp: 170, dirt: true },
  // A van of the kind the rescue service drives; livery of our own
  ambulance: { kind: 'ambulance', name: 'Záchranka 155', maxSpeed: 34, cruise: 14, accel: 17, turnSpeed: 2.1, width: 2, length: 5.9, height: 2.7, maxHp: 200 },
  taxi: { kind: 'taxi', name: 'Bolt taxi — Škoda Octavia', maxSpeed: 32, accel: 16, turnSpeed: 2.35, width: 1.9, length: 4.5, height: 1.45, maxHp: 110 },
  garbage: { kind: 'garbage', name: 'Smetiarske auto', maxSpeed: 23, accel: 8, turnSpeed: 1.6, width: GARBAGE.width, length: GARBAGE.length, height: GARBAGE.height, maxHp: 280 },
  // About what such cars could do when they were new; not measured on those of the meeting
  tourer: { kind: 'tourer', name: 'Predvojnový kabriolet', maxSpeed: 22, accel: 8, turnSpeed: 2.1, width: 1.65, length: 3.9, height: 1.5, maxHp: 80, open: true },
  saloon: { kind: 'saloon', name: 'Predvojnová limuzína', maxSpeed: 21, accel: 7.5, turnSpeed: 2.1, width: 1.65, length: 3.9, height: 1.7, maxHp: 85 },
  beetle: { kind: 'beetle', name: 'Volkswagen Chrobák', maxSpeed: 27, accel: 10, turnSpeed: 2.4, width: 1.55, length: 4.05, height: 1.5, maxHp: 95 },
  hvan: { kind: 'hvan', name: 'Citroën H', maxSpeed: 20, accel: 7, turnSpeed: 1.9, width: 1.95, length: 4.6, height: 2.1, maxHp: 130 },
  // About 50 and 20 km/h: usual for such boats, not measured on any
  motorboat: { kind: 'motorboat', name: 'Motorový čln', maxSpeed: 14.5, accel: 6, turnSpeed: 1.05, ...HULL.motorboat, maxHp: 140, boat: true, open: true },
  skiff: { kind: 'skiff', name: 'Rybársky čln s motorom', maxSpeed: 6, accel: 2.6, turnSpeed: 0.95, ...HULL.skiff, maxHp: 90, boat: true, open: true },
  jawa: { kind: 'jawa', name: 'Jawa 350', maxSpeed: 35, accel: 19, turnSpeed: 2.7, width: 0.75, length: 2.1, height: 1.1, maxHp: 60, bike: 'moto' },
  babetta: { kind: 'babetta', name: 'Moped Babetta 210', maxSpeed: 13, accel: 7, turnSpeed: 2.9, width: 0.65, length: 1.75, height: 1.05, maxHp: 45, bike: 'moto' },
  bicycle: { kind: 'bicycle', name: 'Bicykel', maxSpeed: 9.5, accel: 4.5, turnSpeed: 2.9, width: 0.6, length: 1.8, height: 1.05, maxHp: 30, bike: 'bicycle', cruise: 4.6 },
  // The law allows 25 km/h; this one has been unlocked, or running would be faster than riding (guess)
  scooter: { kind: 'scooter', name: 'Elektrická kolobežka', maxSpeed: 12, accel: 6.5, turnSpeed: 3, width: 0.5, length: 1.12, height: 1.14, maxHp: 30, bike: 'scooter', cruise: 5.8 },
};

export interface Vehicle {
  id: number;
  spec: VehicleSpec;
  mesh: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  /** Number plate. */
  plate?: string;
  wheels: THREE.Object3D[];
  frontWheels: THREE.Object3D[];
  headlights: THREE.MeshBasicMaterial;
  taillights: THREE.MeshBasicMaterial;
  wheelR: number;
  /** Bicycle crank assembly and its current angle. */
  crank?: THREE.Object3D;
  crankAngle: number;
  roll: number;
  /** Standing at the kerb, empty: skipped by simulation until someone takes it. */
  parked: boolean;
  /** Standing guard at a roadblock with its lights on. */
  guard?: boolean;
  beaconRed?: THREE.MeshBasicMaterial;
  beaconBlue?: THREE.MeshBasicMaterial;
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  speed: number;
  lateralSpeed: number;
  steerAngle: number;
  hp: number;
  /** The drawn surface under the wheels, and where it was looked up. */
  ground: { x: number; z: number; yaw: number; y: number; pitch: number; roll: number };
  isPlayer: boolean;
  isPolice: boolean;
  aiRoad?: RoadData;
  aiSegIdx: number;
  aiDir: number;
  /** Where it goes on at the next point; worked out once for each. */
  leg?: { road: RoadData; to: number; dir: number; next: Leg | null };
  aiPauseTimer: number;
  /** How fast its driver goes on a clear street. */
  pace: number;
  /** Whom it is overtaking, and for how long already; negative seconds: waiting before the next try. */
  passing: Vehicle | null;
  passTime: number;
  /** Someone from the village rides it (entities/Riders.ts). */
  ridden?: boolean;
  /** Seconds a rider still keeps to the middle of the street, away from something at its edge. */
  shy: number;
  /** Seconds the way has been blocked. */
  stuck: number;
  /** Driven by the bus line, not by the traffic code. */
  onLine?: boolean;
  /** Moved by somebody else: a rival in the race, or a player on another computer. */
  puppet?: boolean;
  /** Blue light and siren on, for the ambulance; `working`: its crew is out, nobody shoves it aside. */
  siren?: boolean;
  working?: boolean;
  /** Seconds since the player began to get on. */
  mounted?: number;
  /** Metres it has gone down in the water. */
  sink: number;
  /** Seconds since it drowned; nobody gets in any more. */
  sunk?: number;
  /** Seconds until the next blow against a wall counts. */
  shaken?: number;
  /** Its officers have got out and run after the player (gameplay/Police.ts). */
  crewOut?: boolean;
  /** Boats: how the hull lies, and the outboard that turns with the helm. */
  afloat?: { pitch: number; before: number };
  helm?: { motor: THREE.Object3D; wheel: THREE.Object3D | null };
  /** Somebody in overall and helmet, for the rivals in a race. */
  pilot?: THREE.Object3D;
  /** Vintage cars: their paint is in the model, this is its colour. */
  coat?: number;
  /** Turret, gun and tracks. */
  tank?: TankBody;
  /** Helicopter: rotors, and how it lies in the air. */
  rotor?: Rotor;
  /** Burnt out by a shell: seconds since. Nobody drives it until it has been towed away. */
  wreck?: number;
  /** Its colour before it burnt. */
  paint?: number;
  /** Blown into the air: from where to where, for how long, how high, and how it lies afterwards. Stays until it has been towed away. */
  tossed?: Toss;
  /** Seconds somebody has been standing in its way, and who. */
  halted: number;
  haltedBy: { x: number; z: number } | null;
  /** A puppet with somebody from the village at the wheel. */
  crewed?: boolean;
  /** Somebody is pulling its driver out (gameplay/Carjack.ts): it stands still. */
  held?: boolean;
}

export interface Toss {
  t: number;
  time: number;
  up: number;
  /** Turn over its long axis and tip over its nose, radians; the turn is what is left at the end. */
  over: number;
  tip: number;
  from: { x: number; z: number };
  to: { x: number; z: number };
}

/** Gravity for flying cars, a little less than real: one wants to see it. */
const FALL = 9;
/** Whatever is this much higher or lower is on another level of the street, and out of the way, m. */
const STOREY = 2.6;
/** Seconds of the small hop after it has come down. */
const BOUNCE = 0.34;

/** Somebody sits in it who would have to be thrown out first. */
export const manned = (v: Vehicle): boolean => v.ridden === true || (!v.isPlayer && !v.parked && !v.puppet && v.wreck === undefined && !v.crewOut && (v.aiRoad !== undefined || v.onLine === true));

/** Where a body has to stand so that it is not inside a vehicle, and which vehicle that is. */
export interface Contact {
  x: number;
  z: number;
  v: Vehicle;
  /** Away from the bodywork. */
  nx: number;
  nz: number;
}

/** What a crash at this closing speed (m/s) takes from a vehicle: 8 at 36 km/h, 36 at 90. */
const wear = (closing: number): number => 0.22 * closing ** 1.58;
/** Seconds it takes to get on a two-wheeler. */
const MOUNTING = 0.85;
/** From this depth on engine and rider give up. */
const DROWNS = 0.55;

/** Vehicle name in the player's language. */
export const vehicleName = (v: Vehicle): string => (v.spec.kind === 'tractor' && v.coat !== undefined && makeOf(v.coat) === 'newholland' ? tr('Traktor New Holland', 'New Holland Tractor') : kindName(v.spec.kind));

export function kindName(kind: VehicleKind): string {
  const en: Partial<Record<VehicleKind, string>> = {
    tractor: 'Zetor 7211 Tractor', police: 'SLOVAK POLICE — Škoda Patrol', firetruck: 'DHZO Gajary — Tatra Fire Engine',
    babetta: 'Babetta 210 Moped', bicycle: 'Bicycle', scooter: 'Electric scooter', bus: 'ARRIVA — line 260', tank: 'LT vz. 35 Tank', helicopter: 'Helicopter', buggy: 'Autocross buggy',
    autocross: 'Škoda Felicia — autocross', motorboat: 'Motorboat', skiff: 'Fishing boat with outboard',
    garbage: 'Bin lorry', ambulance: 'Ambulance 155',
    tourer: 'Pre-war convertible', saloon: 'Pre-war saloon', beetle: 'Volkswagen Beetle',
  };
  return tr(SPECS[kind].name, en[kind] ?? SPECS[kind].name);
}

export const isVehicleKind = (kind: string): kind is VehicleKind => kind in SPECS;

export interface DriveControls {
  throttle: number; // -1..1
  steer: number;    // -1..1
  handbrake: boolean;
  /** Helicopter: up and down, -1..1. */
  lift?: number;
}

/** The gates of the fire station look at Gráfova; seven metres of grass lie between: the engine stands along them. */
const FIRE_PLACE = { x: 7.8, z: -58.9, yaw: 2.287 };
/** Place of the bin lorry when nobody drives it. */
export const DEPOT = { x: 35.6, z: -50, yaw: -0.35 };

const STAND_LEAN = 0.13;
const LEG_LEAN = -0.09;
const SHARED = {
  glass: new THREE.MeshStandardMaterial({ color: 0x26323b, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }),
  /** For windows with nothing modelled behind them. */
  tinted: new THREE.MeshStandardMaterial({ color: 0x1b2229, roughness: 0.08, metalness: 0.55, transparent: true, opacity: 0.86, side: THREE.DoubleSide }),
  trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide }),
};
const MIDDLE = new THREE.Vector3();
const DISTANT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

/** All number plates on one picture, so that hundreds of cars share a single small texture. */
class PlateSheet {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private readonly geos: THREE.BufferGeometry[] = [];
  private used = 0;
  public readonly material: THREE.MeshLambertMaterial;

  constructor() {
    this.canvas.width = this.canvas.height = 1024;
    this.ctx = this.canvas.getContext('2d')!;
    const map = new THREE.CanvasTexture(this.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    this.material = new THREE.MeshLambertMaterial({ map });
  }

  /** A plate-sized quad showing this number. */
  add(picture: CanvasImageSource): THREE.BufferGeometry {
    const n = this.used++ % 256;
    if (this.geos[n]) return this.geos[n];
    const [cx, cy] = [n % 8, Math.floor(n / 8)];
    this.ctx.drawImage(picture, cx * 128, cy * 32, 128, 32);
    this.material.map!.needsUpdate = true;
    const g = new THREE.PlaneGeometry(0.52, 0.13);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + uv.getX(i)) / 8, 1 - (cy + 1 - uv.getY(i)) / 32);
    return (this.geos[n] = g);
  }
}

let policeTex: THREE.CanvasTexture | null = null;
let boltTex: THREE.CanvasTexture | null = null;
/** Side of a Bolt taxi: the name in white on a green patch. Lettering of our own. */
function boltText(): THREE.CanvasTexture {
  if (boltTex) return boltTex;
  const c = document.createElement('canvas');
  [c.width, c.height] = [256, 96];
  const g = c.getContext('2d')!;
  g.fillStyle = '#2f9c62';
  g.fillRect(0, 0, 256, 96);
  g.fillStyle = '#ffffff';
  g.font = 'bold 74px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Bolt', 128, 52);
  boltTex = new THREE.CanvasTexture(c);
  boltTex.colorSpace = THREE.SRGBColorSpace;
  return boltTex;
}

let rescueTex: THREE.CanvasTexture | null = null;
/** Side of the ambulance: what it is and the number to call. Lettering of our own. */
function rescueText(): THREE.CanvasTexture {
  if (rescueTex) return rescueTex;
  const c = document.createElement('canvas');
  [c.width, c.height] = [768, 128];
  const g = c.getContext('2d')!;
  g.fillStyle = '#f4e21a';
  g.fillRect(0, 0, 768, 128);
  g.fillStyle = '#1f4fa3';
  for (const a of [0, Math.PI / 3, -Math.PI / 3]) {
    g.save();
    g.translate(64, 64);
    g.rotate(a);
    g.fillRect(-13, -46, 26, 92);
    g.restore();
  }
  g.fillStyle = '#c81824';
  g.font = 'bold 66px Arial, sans-serif';
  g.textBaseline = 'middle';
  g.fillText('ZÁCHRANKA', 130, 68, 440);
  g.font = 'bold 92px Arial, sans-serif';
  g.fillText('155', 590, 68, 160);
  rescueTex = new THREE.CanvasTexture(c);
  rescueTex.colorSpace = THREE.SRGBColorSpace;
  rescueTex.anisotropy = 4;
  return rescueTex;
}

function policeText(): THREE.CanvasTexture {
  if (policeTex) return policeTex;
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 52;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P O L Í C I A', 192, 28);
  policeTex = new THREE.CanvasTexture(c);
  policeTex.colorSpace = THREE.SRGBColorSpace;
  return policeTex;
}

/** Metres from the middle of the street to the middle of the lane of a car. */
const laneOf = (r: RoadData): number => Math.min(1.6, r.width / 4);

/** Parked cars, motorbikes and bicycles at most in one place. */
const PARKED = 1500;

export class VehicleSystem {
  public readonly group = new THREE.Group();
  public readonly vehicles: Vehicle[] = [];

  private nextId = 1;
  private world: GajaryWorld;
  private textures: TextureBundle;
  private smokeParticles: { mesh: THREE.Mesh; life: number; vx: number; vy: number; vz: number }[] = [];
  private smokeGeo = new THREE.SphereGeometry(0.35, 6, 6);
  /** What tyres hold on to: 1 on a dry road, less in rain and snow. */
  public grip = 1;
  private smokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55 });
  private nightLightsOn = false;
  /** White water behind the player's boat. */
  private readonly wake = new Wake();
  /** Length of this frame, and the time, for whatever rocks on the water. */
  private step = 0;
  private now = 0;
  /** Everything that is not parked, renewed every frame. */
  private moving: Vehicle[] = [];
  /** Parts of the trams close by (entities/Trams.ts): traffic sees and hits them like vehicles, but they belong to somebody else. */
  public readonly ghosts: Vehicle[] = [];
  private readonly plates = new PlateSheet();
  /** Dents, broken lamps and glass, splinters. */
  public readonly damage = new Damage();
  /** Flames, smoke, wheels and doors of what was blown up. */
  public readonly wreckage: Wreckage;
  /** Cars standing in the streets of a town. */
  public fleet: StreetFleet | null = null;
  /** Distant vehicles: one instanced mesh per model. */
  private readonly distant = new Map<VehicleKind, THREE.InstancedMesh>();

  constructor(world: GajaryWorld, textures: TextureBundle) {
    this.world = world;
    this.textures = textures;
    this.wreckage = new Wreckage((x, z) => world.groundUnder(x, z));
    this.group.add(this.damage.group, this.wreckage.group, this.wake.mesh, this.wake.spray);
    this.spawnInitialVillageFleet();
  }

  private plate(code: string): THREE.Mesh {
    const tex = this.textures.createPlateTexture(code);
    const mesh = new THREE.Mesh(this.plates.add(tex.image as HTMLCanvasElement), this.plates.material);
    tex.dispose();
    return mesh;
  }

  /** Full models close by, simple instanced ones further off, nothing beyond that. */
  private showByDistance(eye: { x: number; z: number }): void {
    const near = settings.carDetail;
    const reach = Math.min(settings.view * 0.6, 260);
    const counts = new Map<VehicleKind, number>();
    for (const v of this.vehicles) {
      const kind = v.spec.kind;
      const d = Math.hypot(v.x - eye.x, v.z - eye.z);
      const big = kind === 'garbage' || kind === 'tractor' || kind === 'firetruck' || kind === 'bus' || kind === 'police' || kind === 'ambulance' || kind === 'tank' || kind === 'helicopter' || v.spec.boat;
      const full = v.isPlayer || d < (big ? Math.max(near * 2, 70) : v.spec.bike ? near * 0.8 : near) || (kind === 'bus' && d < 260);
      if (full) {
        if (!v.mesh.parent) this.group.add(v.mesh);
        v.mesh.visible = true;
        continue;
      }
      if (v.mesh.parent) this.group.remove(v.mesh);
      if (d > (v.spec.bike ? Math.min(reach, 90) : reach)) continue;
      const body = CAR_BODY[kind];
      if (!body && !v.spec.bike) {
        // Rare machines: keep their own model a little further
        if (d < (v.rotor ? 420 : 160)) this.group.add(v.mesh);
        continue;
      }
      let far = this.distant.get(kind);
      if (!far) {
        far = new THREE.InstancedMesh(body ? simpleCar(body) : simpleBike(kind as BikeKind), DISTANT, 128);
        far.setColorAt(0, v.bodyMat.color);
        far.frustumCulled = false;
        far.castShadow = true;
        this.distant.set(kind, far);
        this.group.add(far);
      }
      const n = counts.get(kind) ?? 0;
      if (n >= 128) continue;
      v.mesh.updateMatrix();
      far.setMatrixAt(n, v.mesh.matrix);
      far.setColorAt(n, v.bodyMat.color);
      counts.set(kind, n + 1);
    }
    for (const [kind, m] of this.distant) {
      m.count = counts.get(kind) ?? 0;
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
    }
  }

  private spawnInitialVillageFleet(): void {
    const all = planParkedFleet(this.world), taken = new Set<ParkedSpot>();
    // The car parks of a borough have room for thousands: every so many-th place stays empty, each car costs memory and time
    const light = this.world.town.city !== undefined;
    if (light) this.fleet = new StreetFleet(this.world, this, this.group, DISTANT, all);
    const plan = light ? [] : all.length > PARKED ? all.filter((_, i) => (i * PARKED) % all.length < PARKED) : all;
    if (this.world.town.home) this.spawnHome(plan, taken);

    // Boats on the river, and the cars of the motor club beside its track
    this.world.moorings.forEach((m, i) => {
      const paints = m.kind === 'motorboat' ? [0xf2f1ec, 0x1f5fbf, 0xb3202c, 0x0f5a4a] : [0x3f5a45, 0x6e4a2c, 0x3b5f7a, 0x7d8a52];
      this.spawnVehicle(m.kind, m.x, m.z, m.yaw, paints[i % paints.length]);
    });
    if (this.world.mapData.morava) {
      (['buggy', 'autocross', 'buggy', 'autocross'] as const).forEach((kind, i) => {
        this.spawnVehicle(kind, PADDOCK.x - 20 + i * 5.5, PADDOCK.z - 4, PADDOCK.yaw, [0xf97316, 0x1d4ed8, 0x16a34a, 0xeab308][i], `${[7, 24, 11, 86][i]}`);
      });
    }

    for (const h of this.world.town.helicopters ?? []) this.spawnVehicle('helicopter', h.x, h.z, h.yaw, h.colour, 'OM-GTA');

    // Police at the roadblocks
    this.world.roadBlocks.flatMap((b) => b.cars.map((c) => ({ ...c, y: b.y }))).forEach((c, i) => {
      const v = this.spawnVehicle('police', c.x, c.z, c.yaw, 0xffffff, `MA-1${60 + i}PZ`);
      v.guard = true;
      if (c.y) v.y = this.world.decks.at(v.x, v.z, c.y + 0.6);
    });

    // Parked cars, motorbikes and bicycles all over the village, unlocked
    for (const p of plan) {
      if (taken.has(p)) continue;
      if (this.vehicles.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < (v.spec.bike ? 1.1 : 3.4))) continue;
      this.spawnVehicle(p.kind, p.x, p.z, p.yaw, p.color, p.plate);
    }
    for (const v of this.vehicles) {
      v.parked = true;
      // Hand-placed cars: nudge clear of walls and fences
      if (!v.spec.boat) this.clear(v);
      this.pose(v);
    }

    // Traffic
    const { bounds } = this.world.mapData.meta, inside = ([x, z]: [number, number]) => x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ;
    this.net = new RoadNet(this.world.drivableRoads.filter((r) => r.name && r.width >= 4 && r.type !== 'track' && r.pts.every(inside)));
    const { busy, cars } = this.world.town;
    const legs = this.net.legs(), long = (l: Leg) => Math.hypot(l.road.pts[l.seg + l.dir][0] - l.road.pts[l.seg][0], l.road.pts[l.seg + l.dir][1] - l.road.pts[l.seg][1]) > 14;
    /** On the right half of a piece of one of the busy streets, the `n`-th choice. */
    const enter = (n: number, name = busy[n % busy.length]) => {
      const free = (l: Leg) => long(l) && this.vehicles.every((v) => !v.aiRoad || Math.hypot(v.x - l.road.pts[l.seg][0], v.z - l.road.pts[l.seg][1]) > 25);
      const here = legs.filter((l) => l.road.name === name && free(l)), all = here.length ? here : legs.filter(free), l = all[(n * 5) % all.length];
      if (!l) return null;
      const [x1, z1] = l.road.pts[l.seg], [x2, z2] = l.road.pts[l.seg + l.dir], d = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / d, uz = (z2 - z1) / d, side = laneOf(l.road);
      return { x: x1 + ux * d * 0.35 - uz * side, z: z1 + uz * d * 0.35 + ux * side, yaw: Math.atan2(ux, uz), ai: { aiRoad: l.road, aiSegIdx: l.seg, aiDir: l.dir } };
    };
    const colors = [0x94a3b8, 0x1e3a8a, 0x991b1b, 0x065f46, 0xf8fafc, 0x334155, 0xd97706];
    const kinds: VehicleKind[] = ['octavia', 'felicia', 'suv', 'golf', 'van', 'tractor', 'fabia'];

    for (let i = 0; i < cars; i++) {
      const at = enter(i);
      if (!at) break;
      const kind = kinds[i % kinds.length], colour = kind === 'tractor' ? (i < kinds.length ? TRACTOR_RED : TRACTOR_BLUE) : colors[i % colors.length];
      Object.assign(this.spawnVehicle(kind, at.x, at.z, at.yaw, colour, `MA-${120 + i * 17}GJ`), at.ai);
    }

    // Two green taxis among them: a wish of the user, and rare on purpose
    for (const [i, name] of busy.slice(0, 2).entries()) {
      const at = enter(i + 3, name);
      if (at) Object.assign(this.spawnVehicle('taxi', at.x, at.z, at.yaw, 0xf4f5f3, `MA-${801 + i}BT`), at.ai);
    }

    // Patrol cars
    for (let i = 0; i < Math.max(2, Math.round(cars / 7)); i++) {
      const at = enter(i + 9);
      if (at) Object.assign(this.spawnVehicle('police', at.x, at.z, at.yaw, 0xffffff, `MA-158P${i + 1}`), at.ai);
    }
  }

  /** What stands ready in Gajary: cars at the landmarks, fire engine, bin lorry, tractors and the tank. */
  private spawnHome(plan: ParkedSpot[], taken: Set<ParkedSpot>): void {
    // On the parking place or driveway nearest to the church, the Kino, COOP Jednota, RAJA PNEU and Čermák
    const choices: [VehicleKind, number, number, number, string][] = [
      ['sport', -20, 38, 0xdc2626, 'MA-777GJ'], ['octavia', -54, 24, 0xcbd5e1, 'MA-420GJ'], ['felicia', -66, -12, 0xeab308, 'MA-102GA'],
      ['octavia', 72, 81, 0x2563eb, 'MA-315GJ'], ['sport', 176, -214, 0xf97316, 'MA-999GJ'], ['felicia', 396, 200, 0x16a34a, 'MA-214GA'],
    ];
    for (const [kind, x, z, colour, plate] of choices) {
      const near = plan.filter((p) => CAR_BODY[p.kind] && !taken.has(p)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
      if (!near) continue;
      taken.add(near);
      this.spawnVehicle(kind, near.x, near.z, near.yaw, colour, plate);
    }
    // In front of the red gates of the real fire station, ready to leave
    this.spawnVehicle('firetruck', FIRE_PLACE.x, FIRE_PLACE.z, FIRE_PLACE.yaw, 0xc81e1e, 'MA-150HZ');
    // The bin lorry; that it stands here is a guess, in reality it comes from outside
    this.spawnVehicle('garbage', DEPOT.x, DEPOT.z, DEPOT.yaw, 0xffffff);
    // Zetor Tractor near ŠK Gajary / agricultural edge & Obecný úrad
    this.spawnVehicle('tractor', -99, -525, 0.65, TRACTOR_RED, 'MA-072ZT');
    this.spawnVehicle('tractor', -385, -628, 0.9, TRACTOR_RED, 'MA-037ZT'); // Near WWII Bunker
    // By the fields of FieldRules.ts
    this.spawnVehicle('tractor', -340, -782, -1.4, TRACTOR_BLUE, 'MA-118ZT');
    // The tank by the bunker: a wish of the user, there is none in the village
    this.spawnVehicle('tank', -393, -634, 0.785, TANK_PAINT);
  }

  /** Shift a parked vehicle until it touches no wall or fence, looking along its whole length. */
  private clear(v: Vehicle): void {
    const r = v.spec.width * (v.spec.length > 5.5 ? 0.52 : 0.72), far = Math.max(0, v.spec.length / 2 - r), along = v.spec.length > 5.5 ? [0, far, -far, far / 2, -far / 2] : [0];
    for (let i = 0; i < 6; i++) {
      let moved = false;
      for (const a of along) {
        const x = v.x + Math.sin(v.yaw) * a, z = v.z + Math.cos(v.yaw) * a, c = this.world.resolveCircleCollision(x, z, r);
        if (!c.hit) continue;
        v.x += c.x - x;
        v.z += c.z - z;
        moved = true;
      }
      if (!moved) return;
    }
  }

  /** The streets the traffic drives on. */
  private net!: RoadNet;

  /** What comes after point `to` of the road a vehicle is on; `null` at its end. */
  private onward(v: Vehicle, road: RoadData, to: number): Leg | null {
    const dir = v.aiDir as 1 | -1;
    if (v.leg?.road === road && v.leg.to === to && v.leg.dir === dir) return v.leg.next;
    const same = road.pts[to + dir] ? { road, seg: to, dir } : null;
    v.leg = { road, to, dir, next: (v.spec.bike || !this.net.has(road) ? null : this.net.onward(road, to, dir)) ?? same };
    return v.leg.next;
  }

  public spawnVehicle(kind: VehicleKind, x: number, z: number, yaw: number, colorHex: number, plateCode = 'MA-420GJ'): Vehicle {
    return Object.assign(this.assemble(kind, x, z, yaw, colorHex, plateCode), { plate: plateCode });
  }

  private assemble(
    kind: VehicleKind,
    x: number,
    z: number,
    yaw: number,
    colorHex: number,
    plateCode: string
  ): Vehicle {
    const spec = SPECS[kind];
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    root.rotation.order = 'YXZ';
    root.rotation.y = yaw;
    const carBody = CAR_BODY[kind];

    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.28,
      metalness: 0.3,
      side: THREE.DoubleSide,
    });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x18181b });
    const headlights = new THREE.MeshBasicMaterial({ color: 0xaeb6bd });
    const taillights = new THREE.MeshBasicMaterial({ color: 0x6d1212 });

    let beaconRed: THREE.MeshBasicMaterial | undefined;
    let beaconBlue: THREE.MeshBasicMaterial | undefined;

    if (kind === 'tank') {
      Object.assign(bodyMat, { vertexColors: true, roughness: 0.85, metalness: 0.05 });
      const tank = new TankBody(root, bodyMat, SHARED.trim, yaw);
      for (const [mat, side, z] of [[headlights, 0.62, 2.02], [headlights, -0.62, 2.02], [taillights, 0.7, -2.27]] as const) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 12).rotateX(Math.PI / 2), mat);
        lamp.position.set(side, z > 0 ? 1.2 : 1.12, z);
        root.add(lamp);
      }
      return this.register({ spec, mesh: root, bodyMat, wheels: [], frontWheels: [], headlights, taillights, x, z, yaw, wheelR: 0.3, tank });
    }
    if (kind === 'helicopter') {
      Object.assign(bodyMat, { vertexColors: true });
      const rotor = new Rotor(root, bodyMat, SHARED.trim, SHARED.glass);
      for (const [mat, px, y, pz] of [[headlights, 0, 0.72, 2.25], [taillights, 0, 1.95, -5.86]] as const) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat);
        lamp.position.set(px, y, pz);
        root.add(lamp);
      }
      for (const s of [1, -1]) {
        // Its mark on the tail boom, both sides
        const mark = this.plate('OM-GTA');
        mark.scale.set(2.1, 1.7, 1);
        mark.position.set(s * 0.31, 1.78, -2.55);
        mark.rotation.set(0, (s * Math.PI) / 2, 0);
        root.add(mark);
      }
      return this.register({ spec, mesh: root, bodyMat, wheels: [], frontWheels: [], headlights, taillights, x, z, yaw, wheelR: 0.3, rotor });
    }
    if (isBoat(kind)) {
      const helm = buildBoat(root, kind, bodyMat, SHARED.trim, SHARED.glass, headlights);
      return this.register({ spec, mesh: root, bodyMat, wheels: [], frontWheels: [], headlights, taillights, x, z, yaw, wheelR: 0.3, helm });
    }
    if (kind === 'buggy') {
      const pilot = buildBuggy(root, bodyMat, SHARED.trim, plateCode), wheels: THREE.Object3D[] = [], frontWheels: THREE.Object3D[] = [];
      for (const [wx, wz, wide] of BUGGY_WHEELS) {
        const pivot = new THREE.Group(), tyre = new THREE.Mesh(carWheel(BUGGY.wheelR), SHARED.trim);
        pivot.position.set(wx, BUGGY.wheelR, wz);
        tyre.scale.x = wide * 1.25;
        tyre.castShadow = true;
        pivot.add(tyre);
        root.add(pivot);
        wheels.push(tyre);
        if (wz > 0) frontWheels.push(pivot);
      }
      for (const s of [-1, 1]) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), taillights);
        lamp.position.set(s * 0.38, 0.72, -1.52);
        root.add(lamp);
      }
      return this.register({ spec, mesh: root, bodyMat, wheels, frontWheels, headlights, taillights, x, z, yaw, wheelR: BUGGY.wheelR, pilot });
    }
    if (isOldCar(kind)) return this.spawnOldCar(kind, root, bodyMat, headlights, taillights, colorHex, x, z, yaw);
    if (kind === 'garbage') return this.spawnLorry(root, bodyMat, headlights, taillights, x, z, yaw);
    if (kind === 'tractor') return this.spawnTractor(root, bodyMat, headlights, taillights, colorHex, plateCode, x, z, yaw);
    if (kind === 'firetruck') return this.spawnFireEngine(root, bodyMat, headlights, taillights, plateCode, x, z, yaw);
    if (kind === 'bus') {
      return this.spawnBus(root, bodyMat, headlights, taillights, plateCode, x, z, yaw);
    } else if (spec.bike) {
      return this.spawnBike(kind as BikeKind, root, bodyMat, headlights, taillights, plateCode, x, z, yaw);
    } else {
      const m = carModel(carBody!);
      const add = (geo: THREE.BufferGeometry, mat: THREE.Material, cast = false) => {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.userData.glass = mat === SHARED.glass;
        mesh.castShadow = cast;
        root.add(mesh);
      };
      add(m.paint, bodyMat, true);
      if (m.glass) add(m.glass, SHARED.glass, true);
      add(m.trim, SHARED.trim);
      add(m.head, headlights);
      add(m.tail, taillights);

      if (kind === 'taxi') {
        const half = m.shape.wid / 2 + 0.008, mat = new THREE.MeshStandardMaterial({ map: boltText(), roughness: 0.4 });
        for (const side of [1, -1]) {
          const door = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.32), mat);
          door.position.set(side * half, 0.66, 0.35);
          door.rotation.y = (side * Math.PI) / 2;
          root.add(door);
        }
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.17, 0.2), mat);
        sign.position.set(0, m.shape.roof + 0.09, -0.1);
        root.add(sign);
      }

      if (kind === 'ambulance') {
        const half = m.shape.wid / 2 + 0.006, text = new THREE.MeshStandardMaterial({ map: rescueText(), roughness: 0.4 }), red = new THREE.MeshStandardMaterial({ color: 0xd3202c, roughness: 0.4 });
        for (const side of [1, -1]) {
          const band = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 3.1), red), sign = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.5), text);
          band.position.set(side * half, 0.92, 0.1);
          sign.position.set(side * (half - 0.05), 1.86, -0.85);
          sign.rotation.set(0, (side * Math.PI) / 2, 0);
          sign.rotateX(-0.075);
          root.add(band, sign);
        }
        const back = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.25), text), seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.9, 0.01), darkMat);
        back.position.set(0, 1.75, -2.775);
        back.rotation.y = Math.PI;
        seam.position.set(0, 1.55, -2.78);
        beaconBlue = new THREE.MeshBasicMaterial({ color: 0x112255 });
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.13, 0.28), beaconBlue), rear = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.11, 0.16), beaconBlue);
        bar.position.set(0, 2.7, 1.2);
        rear.position.set(0, 2.69, -2.5);
        root.add(back, seam, bar, rear);
      }

      // Slovak POLÍCIA SR livery & flashing red/blue lightbar!
      if (kind === 'police') {
        // Reflective green stripes with yellow edging along both sides, as on Slovak patrol cars
        const half = m.shape.wid / 2 + 0.006;
        for (const side of [1, -1]) {
          for (const [y, h, c] of [[0.72, 0.15, 0x1c7a3e], [0.625, 0.03, 0xf2d21b], [0.815, 0.03, 0xf2d21b]]) {
            const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, h, 1.9), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }));
            stripe.position.set(side * half, y, 0.04);
            root.add(stripe);
          }
          const text = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.2), new THREE.MeshStandardMaterial({ map: policeText(), transparent: true, roughness: 0.4 }));
          text.position.set(side * (half + 0.012), 0.72, 0.04);
          text.rotation.y = (side * Math.PI) / 2;
          root.add(text);
        }

        beaconRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        beaconBlue = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
        const barL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.11, 0.24), beaconRed);
        barL.position.set(-0.3, 1.56, -0.25);
        const barR = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.11, 0.24), beaconBlue);
        barR.position.set(0.3, 1.56, -0.25);
        root.add(barL, barR);
      }
    }

    // Headlights & Taillights
    const hlGeo = new THREE.BoxGeometry(0.36, 0.18, 0.08);
    for (const sx of carBody ? [] : [-1, 1]) {
      const hl = new THREE.Mesh(hlGeo, headlights);
      hl.position.set(sx * (spec.width * 0.34), 0.72, spec.length * 0.5 + 0.02);
      const tl = new THREE.Mesh(hlGeo, taillights);
      tl.position.set(sx * (spec.width * 0.34), 0.72, -spec.length * 0.5 - 0.02);
      root.add(hl, tl);
    }

    // Race cars carry a number instead of a plate
    let pilot: THREE.Object3D | undefined;
    if (kind === 'autocross') {
      const { shape } = carModel(carBody!);
      pilot = stripDown(root, SHARED.trim, plateCode, shape.wid / 2, shape.roof, shape.len / 2);
    }

    // Slovak Malacky (MA) License Plate
    const plateRear = this.plate(kind === 'autocross' ? 'AMK GAJARY' : plateCode);
    const half = carBody ? carModel(carBody).shape.len / 2 : spec.length / 2 + 0.11;
    plateRear.position.set(0, carBody ? 0.58 : 0.52, -half - 0.012);
    plateRear.rotation.y = Math.PI;
    root.add(plateRear);
    if (carBody) {
      const plateFront = new THREE.Mesh(plateRear.geometry, plateRear.material);
      plateFront.position.set(0, 0.45, half + 0.012);
      root.add(plateFront);
    }

    // Wheels (rotating + front steering pivots)
    const wheels: THREE.Object3D[] = [];
    const frontWheels: THREE.Object3D[] = [];
    const wheelPositions = [-1, 1].flatMap((side) => [true, false].map((front) => ({ x: side * spec.width * 0.5, y: 0.36, z: spec.length * (front ? 0.32 : -0.32), r: 0.36, w: 0.26, front })));

    const carWheels = carBody ? carModel(carBody).wheels.map((w) => ({ ...w, y: w.r, w: 0.2 })) : wheelPositions;
    for (const wp of carWheels) {
      const pivot = new THREE.Group();
      pivot.position.set(wp.x, wp.y, wp.z);
      const tire = new THREE.Mesh(carWheel(wp.r), SHARED.trim);
      if (!carBody) tire.scale.x = wp.w / 0.2;
      pivot.add(tire);
      root.add(pivot);
      wheels.push(tire);
      if (wp.front) frontWheels.push(pivot);
    }

    return this.register({ spec, mesh: root, bodyMat, wheels, frontWheels, headlights, taillights, beaconRed, beaconBlue, pilot, x, z, yaw, wheelR: carWheels[carWheels.length - 1].r });
  }

  /** Red Zetor or blue New Holland; the paint is in the model. */
  private spawnTractor(root: THREE.Group, bodyMat: THREE.MeshStandardMaterial, headlights: THREE.MeshBasicMaterial, taillights: THREE.MeshBasicMaterial, coat: number, plateCode: string, x: number, z: number, yaw: number): Vehicle {
    const make = makeOf(coat), body = new THREE.Mesh(tractorBody(make, coat), bodyMat), glass = new THREE.Mesh(tractorGlass(), SHARED.glass), wheels: THREE.Object3D[] = [], frontWheels: THREE.Object3D[] = [];
    Object.assign(bodyMat, { vertexColors: true, roughness: 0.45, metalness: 0.12 });
    bodyMat.color.setHex(0xffffff);
    body.castShadow = true;
    glass.userData.glass = true;
    root.add(body, glass, ...tractorName(make));
    for (const which of ['front', 'rear'] as const) for (const s of [1, -1]) {
      const at = TRACTOR[which], pivot = new THREE.Group(), tyre = new THREE.Mesh(tractorWheel(which, make === 'zetor' ? 0xe9e4d2 : 0xf3f3ef), SHARED.trim);
      pivot.position.set(s * at.x, at.r, at.z);
      // The lugs point ahead on both sides
      if (s < 0) tyre.rotation.y = Math.PI;
      tyre.castShadow = true;
      const turn = new THREE.Group();
      turn.add(tyre);
      pivot.add(turn);
      root.add(pivot);
      wheels.push(turn);
      if (which === 'front') frontWheels.push(pivot);
    }
    for (const s of [-1, 1]) {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.03), headlights), tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.17, 0.03), taillights);
      if (make === 'zetor') head.position.set(s * 0.19, 1.28, 1.94);
      else {
        head.position.set(s * 0.24, 1.255, 1.865);
        head.rotation.x = -0.75;
      }
      tail.position.set(s * 0.98, 1.05, -1.79);
      root.add(head, tail);
    }
    const plate = this.plate(plateCode);
    plate.position.set(0, 1.24, -1.53);
    plate.rotation.y = Math.PI;
    root.add(plate);
    return this.register({ spec: SPECS.tractor, mesh: root, bodyMat, wheels, frontWheels, headlights, taillights, x, z, yaw, wheelR: TRACTOR.rear.r, coat });
  }

  private spawnFireEngine(root: THREE.Group, bodyMat: THREE.MeshStandardMaterial, headlights: THREE.MeshBasicMaterial, taillights: THREE.MeshBasicMaterial, plateCode: string, x: number, z: number, yaw: number): Vehicle {
    const body = new THREE.Mesh(fireBody(), bodyMat), wheels: THREE.Object3D[] = [], frontWheels: THREE.Object3D[] = [], beaconBlue = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
    Object.assign(bodyMat, { vertexColors: true, roughness: 0.42, metalness: 0.12 });
    bodyMat.color.setHex(0xffffff);
    body.castShadow = true;
    root.add(body, ...fireText());
    for (const [wx, wz] of FIRE.wheels) {
      const pivot = new THREE.Group(), tyre = new THREE.Mesh(carWheel(FIRE.wheelR), SHARED.trim);
      pivot.position.set(wx, FIRE.wheelR, wz);
      tyre.scale.x = 1.4;
      pivot.add(tyre);
      root.add(pivot);
      wheels.push(tyre);
      if (wz > 0) frontWheels.push(pivot);
    }
    for (const s of [-1, 1]) {
      const light = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 14), beaconBlue), rear = new THREE.Mesh(light.geometry, beaconBlue);
      light.position.set(s * 0.8, 2.9, 3.1);
      rear.position.set(s * 1, 3, -3.25);
      root.add(light, rear);
      for (const [mat, lz] of [[headlights, 3.67], [taillights, -3.45]] as const) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.04), mat);
        lamp.position.set(s * (lz > 0 ? 0.88 : 1.02), lz > 0 ? 0.96 : 0.72, lz);
        root.add(lamp);
      }
    }
    for (const lz of [3.75, -3.78]) {
      const plate = this.plate(plateCode);
      plate.position.set(0, 0.62, lz);
      if (lz < 0) plate.rotation.y = Math.PI;
      root.add(plate);
    }
    return this.register({ spec: SPECS.firetruck, mesh: root, bodyMat, wheels, frontWheels, headlights, taillights, beaconBlue, x, z, yaw, wheelR: FIRE.wheelR, coat: 0xc81e1e });
  }

  /** The bin lorry; its paint is in the model. */
  private spawnLorry(root: THREE.Group, bodyMat: THREE.MeshStandardMaterial, headlights: THREE.MeshBasicMaterial, taillights: THREE.MeshBasicMaterial, x: number, z: number, yaw: number): Vehicle {
    const body = new THREE.Mesh(garbageBody(), bodyMat), wheels: THREE.Object3D[] = [], frontWheels: THREE.Object3D[] = [];
    Object.assign(bodyMat, { vertexColors: true, roughness: 0.6, metalness: 0.1 });
    bodyMat.color.setHex(0xffffff);
    body.castShadow = true;
    root.add(body);
    for (const [wx, wz] of GARBAGE.wheels) {
      const pivot = new THREE.Group(), tyre = new THREE.Mesh(carWheel(GARBAGE.wheelR), SHARED.trim);
      pivot.position.set(wx, GARBAGE.wheelR, wz);
      tyre.scale.x = 1.3;
      pivot.add(tyre);
      root.add(pivot);
      wheels.push(tyre);
      if (wz > 0) frontWheels.push(pivot);
    }
    for (const s of [-1, 1]) for (const [mat, z] of [[headlights, 3.71], [taillights, -3.72]] as const) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.04), mat);
      lamp.position.set(s * (z > 0 ? 0.86 : 1.02), z > 0 ? 0.95 : 1, z);
      root.add(lamp);
    }
    return this.register({ spec: SPECS.garbage, mesh: root, bodyMat, wheels, frontWheels, headlights, taillights, x, z, yaw, wheelR: GARBAGE.wheelR, coat: 0xf07d1a });
  }

  /** A vintage car as it stands at the meeting, now with an engine that runs. */
  private spawnOldCar(kind: OldCar, root: THREE.Group, bodyMat: THREE.MeshStandardMaterial, headlights: THREE.MeshBasicMaterial, taillights: THREE.MeshBasicMaterial, coat: number, x: number, z: number, yaw: number): Vehicle {
    const key = `${kind}${coat}`, m = oldCars.get(key) ?? veteran(kind, coat), body = new THREE.Mesh(m.body, bodyMat), wheels: THREE.Object3D[] = [], frontWheels: THREE.Object3D[] = [];
    oldCars.set(key, m);
    bodyMat.vertexColors = true;
    bodyMat.color.setHex(0xffffff);
    body.castShadow = true;
    root.add(body);
    for (const [wx, wz] of m.wheels) {
      const pivot = new THREE.Group(), tyre = new THREE.Mesh(carWheel(m.wheelR), SHARED.trim);
      pivot.position.set(wx, m.wheelR, wz);
      tyre.scale.x = 0.7;
      pivot.add(tyre);
      root.add(pivot);
      wheels.push(tyre);
      if (wz > 0) frontWheels.push(pivot);
    }
    for (const s of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), taillights);
      lamp.position.set(s * m.width * 0.4, 0.62, -m.length / 2);
      root.add(lamp);
    }
    return this.register({ spec: SPECS[kind], mesh: root, bodyMat, wheels, frontWheels, headlights, taillights, x, z, yaw, wheelR: m.wheelR, coat });
  }

  private spawnBike(
    kind: BikeKind,
    root: THREE.Group,
    bodyMat: THREE.MeshStandardMaterial,
    headlights: THREE.MeshBasicMaterial,
    taillights: THREE.MeshBasicMaterial,
    plateCode: string,
    x: number,
    z: number,
    yaw: number
  ): Vehicle {
    const m = bikeModel(kind);
    const mesh = (geo: THREE.BufferGeometry | null, mat: THREE.Material, parent: THREE.Object3D) => {
      if (!geo) return;
      const o = new THREE.Mesh(geo, mat);
      o.castShadow = true;
      parent.add(o);
    };
    mesh(m.paint, bodyMat, root);
    mesh(m.trim, SHARED.trim, root);
    mesh(m.tail, taillights, root);
    const fork = new THREE.Group();
    fork.position.set(...m.steerAt);
    mesh(m.forkPaint, bodyMat, fork);
    mesh(m.forkTrim, SHARED.trim, fork);
    mesh(m.head, headlights, fork);
    root.add(fork);
    const wheel = (parent: THREE.Object3D, y: number, z0: number) => {
      const w = new THREE.Mesh(m.wheel, SHARED.trim);
      w.castShadow = true;
      w.position.set(0, y, z0);
      parent.add(w);
      return w;
    };
    const wheels = [wheel(fork, m.wheelR - m.steerAt[1], m.axleF - m.steerAt[2]), wheel(root, m.wheelR, m.axleR)];
    let crank: THREE.Object3D | undefined;
    if (m.crank) {
      crank = new THREE.Group();
      crank.position.set(...m.crankAt);
      mesh(m.crank, SHARED.trim, crank);
      root.add(crank);
    }
    if (kind === 'jawa') {
      const plate = this.plate(plateCode);
      plate.scale.setScalar(0.42);
      plate.position.set(0, 0.55, m.axleR - m.wheelR - 0.07);
      plate.rotation.y = Math.PI;
      root.add(plate);
    }
    return this.register({ spec: SPECS[kind], mesh: root, bodyMat, wheels, frontWheels: [fork], headlights, taillights, crank, x, z, yaw, wheelR: m.wheelR });
  }

  /** Red ARRIVA bus with its lettering and the amber destination board. */
  private spawnBus(root: THREE.Group, bodyMat: THREE.MeshStandardMaterial, headlights: THREE.MeshBasicMaterial, taillights: THREE.MeshBasicMaterial, plateCode: string, x: number, z: number, yaw: number): Vehicle {
    const m = busModel();
    for (const [geo, mat] of [[m.paint, bodyMat], [m.glass, SHARED.tinted], [m.screen, SHARED.glass], [m.trim, SHARED.trim], [m.head, headlights], [m.tail, taillights]] as const) {
      const o = new THREE.Mesh(geo, mat);
      o.castShadow = geo === m.paint;
      root.add(o);
    }
    const f = BUS.len / 2, w = BUS.wid / 2;
    const text = (t: string, colour: string, bg: string | null, wide: number, high: number, font = 'bold italic 88px Arial, sans-serif') => {
      const c = document.createElement('canvas');
      c.width = Math.round((128 * wide) / high);
      c.height = 128;
      const g = c.getContext('2d')!;
      if (bg) {
        g.fillStyle = bg;
        g.fillRect(0, 0, c.width, c.height);
      }
      g.fillStyle = colour;
      g.font = font;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t, c.width / 2, 68, c.width * 0.94);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      return new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({ map, transparent: !bg }));
    };
    const board = text('260  MALACKY', '#ffb62e', '#0b0c0e', 1.9, 0.3, 'bold 92px "Courier New", monospace');
    board.position.set(0, 2.72, f + 0.012);
    board.name = 'destination';
    root.add(board);
    for (const s of [1, -1]) {
      const logo = text('ARRIVA', '#ffffff', null, 2.6, 0.62);
      logo.position.set(s * (w + 0.016), 0.92, s > 0 ? 0.6 : -4.3);
      logo.rotation.y = (s * Math.PI) / 2;
      root.add(logo);
    }
    const back = text('260', '#ffb62e', '#0b0c0e', 0.62, 0.26, 'bold 96px "Courier New", monospace');
    back.position.set(0, 2.72, -f - 0.02);
    back.rotation.y = Math.PI;
    const plate = this.plate(plateCode);
    plate.position.set(0, 0.62, -f - 0.06);
    plate.rotation.y = Math.PI;
    const front = new THREE.Mesh(plate.geometry, plate.material);
    front.position.set(0, 0.5, f + 0.06);
    root.add(back, plate, front);
    const wheels: THREE.Object3D[] = [], frontWheels: THREE.Object3D[] = [];
    BUS.axle.forEach((az, i) => {
      for (const s of [1, -1]) {
        const pivot = new THREE.Group();
        pivot.position.set(s * (w - 0.16), BUS.wheelR, az);
        const tyre = new THREE.Mesh(carWheel(BUS.wheelR), SHARED.trim);
        tyre.scale.x = 1.4;
        pivot.add(tyre);
        root.add(pivot);
        wheels.push(tyre);
        if (!i) frontWheels.push(pivot);
      }
    });
    return this.register({ spec: SPECS.bus, mesh: root, bodyMat, wheels, frontWheels, headlights, taillights, x, z, yaw, wheelR: BUS.wheelR });
  }

  private register(
    v: Pick<Vehicle, 'spec' | 'mesh' | 'bodyMat' | 'wheels' | 'frontWheels' | 'headlights' | 'taillights' | 'x' | 'z' | 'yaw' | 'wheelR'> & Partial<Vehicle>
  ): Vehicle {
    this.group.add(v.mesh);
    const vehicle: Vehicle = {
      id: this.nextId++,
      y: 0,
      vy: 0,
      speed: 0,
      lateralSpeed: 0,
      steerAngle: 0,
      crankAngle: 0,
      shy: 0,
      stuck: 0,
      halted: 0,
      haltedBy: null,
      roll: 0,
      sink: 0,
      parked: false,
      hp: v.spec.maxHp,
      ground: { x: NaN, z: NaN, yaw: 0, y: 0, pitch: 0, roll: 0 },
      isPlayer: false,
      isPolice: v.spec.kind === 'police',
      aiSegIdx: 0,
      aiDir: 1,
      aiPauseTimer: 0,
      pace: paceOf(v.spec.kind, this.nextId, v.spec.cruise),
      passing: null,
      passTime: 0,
      ...v,
    };
    // A parked two-wheeler rests on its stand.
    if (v.spec.bike) vehicle.roll = STAND_LEAN;
    this.pose(vehicle);
    this.vehicles.push(vehicle);
    return vehicle;
  }

  /** `dt` 0 puts the wheels on the ground at once, otherwise kerbs are taken softly. */
  private pose(v: Vehicle, dt = 0): void {
    if (v.spec.boat) {
      float(v, this.step, this.now);
      if (v.helm) v.helm.motor.rotation.y = v.steerAngle * 0.5;
      if (v.helm?.wheel) v.helm.wheel.rotation.z = -v.steerAngle * 1.6;
      return;
    }
    if (v.tossed) return this.lieAbout(v, v.tossed);
    if (v.rotor) {
      v.mesh.position.set(v.x, Math.max(v.y, this.world.pavingHeight(v.x, v.z, v.y)) - v.sink, v.z);
      v.mesh.rotation.set(v.rotor.pitch, v.yaw, v.rotor.roll);
      return;
    }
    const g = v.ground, base = this.world.groundUnder(v.x, v.z, v.y), flying = v.y > base + 0.12;
    if (g.x !== v.x || g.z !== v.z || g.yaw !== v.yaw || dt) {
      // Height of the drawn surface under each wheel; two-wheelers only have one track
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), a = v.spec.length * (v.spec.bike ? 0.29 : 0.3), b = v.spec.bike ? 0 : v.spec.width * 0.4;
      const at = (along: number, across: number) => this.surface(v, v.x + s * along + c * across, v.z + c * along - s * across);
      const [fl, fr, rl, rr] = b ? [at(a, b), at(a, -b), at(-a, b), at(-a, -b)] : [at(a, 0), at(a, 0), at(-a, 0), at(-a, 0)];
      // Tyres and springs swallow kerbs: at speed as well the frame rises softly instead of jumping up
      // Slopes are no kerbs: there the wheels stay down
      const k = dt && Math.hypot(v.x - g.x, v.z - g.z) < 3 ? 1 - Math.exp(-dt * (this.world.hill(v.x, v.z, v.y) > 0.05 ? 32 : 5 + Math.abs(v.speed) * 0.35)) : 1;
      g.y += ((fl + fr + rl + rr) / 4 - g.y) * k;
      g.pitch += ((flying ? 0 : Math.atan((rl + rr - fl - fr) / (4 * a))) - g.pitch) * (flying ? Math.min(1, dt * 3) : k);
      g.roll += ((b && !flying ? Math.atan((fl + rl - fr - rr) / (4 * b)) : 0) - g.roll) * (flying ? Math.min(1, dt * 3) : k);
      Object.assign(g, { x: v.x, z: v.z, yaw: v.yaw });
    }
    v.mesh.position.set(v.x, Math.max(v.y, g.y) - v.sink, v.z);
    // Pitch slightly when airborne; two-wheelers roll into corners
    v.mesh.rotation.set((flying ? THREE.MathUtils.clamp(-v.vy * 0.045, -0.32, 0.32) : 0) + g.pitch, v.yaw, v.roll + g.roll);
  }

  /** In the air, or as it came down: on its roof, on its side or on what is left of its wheels. It turns round its middle. */
  private lieAbout(v: Vehicle, o: Toss): void {
    const k = Math.min(1, o.t / o.time), after = o.t - o.time, { width, height } = v.spec;
    const over = o.over * k + (v.spec.bike ? v.roll * k : 0), hop = after > 0 && after < BOUNCE ? Math.sin((after / BOUNCE) * Math.PI) * 0.045 * o.up : 0;
    v.mesh.rotation.set(Math.sin(k * Math.PI) * o.tip, v.yaw, over);
    // How far the lowest corner is below the middle, so that nothing of it is under the ground
    const low = (Math.abs(Math.sin(over)) * width + Math.abs(Math.cos(over)) * height) / 2;
    const high = Math.max(0, o.up * Math.min(o.t, o.time) - (FALL / 2) * Math.min(o.t, o.time) ** 2) + hop;
    const middle = this.world.groundUnder(v.x, v.z, v.y) + low + high;
    MIDDLE.set(0, height / 2, 0).applyEuler(v.mesh.rotation);
    v.mesh.position.set(v.x - MIDDLE.x, middle - MIDDLE.y, v.z - MIDDLE.z);
  }

  /** Height of the bridge it is on, 0 on the ground. */
  private aloft(v: Vehicle): number {
    return this.world.decks.at(v.x, v.z, v.y);
  }

  /** What the wheels stand on. Two-wheelers also get onto footbridges and low steps. */
  private surface(v: Vehicle, x: number, z: number): number {
    const paved = this.world.pavingHeight(x, z, v.y);
    if (!v.spec.bike) return paved;
    const deck = this.world.floorHeight(x, z, v.y);
    return deck < 0.8 ? Math.max(paved, deck) : paved;
  }

  /** People who are in the street right now. Traffic and bus stop for them; the main loop fills it. */
  public people: { x: number; z: number; y?: number }[] = [];
  /** Vehicles close to the player; only these are solid for people, who are not simulated further out anyway. */
  public near: Vehicle[] = [];

  /** Keeps a circle of radius `r` out of every vehicle nearby. `null` when it touches none. */
  public keepOff(x: number, z: number, r: number, y = 0): Contact | null {
    let hit: Contact | null = null;
    for (const v of this.ghosts.length ? this.near.concat(this.ghosts) : this.near) {
      if (v.sunk !== undefined || Math.abs(v.y - y) > STOREY) continue;
      const hl = v.spec.length / 2, reach = hl + r + 0.5, dx = x - v.x, dz = z - v.z;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      // Handlebars are wide but one can stand next to the frame
      const hw = v.spec.bike ? 0.16 : v.spec.width / 2, s = Math.sin(v.yaw), c = Math.cos(v.yaw);
      const on = dx * s + dz * c, left = dx * c - dz * s;
      const cu = THREE.MathUtils.clamp(on, -hl, hl), cl = THREE.MathUtils.clamp(left, -hw, hw);
      let nu = on - cu, nl = left - cl, d = Math.hypot(nu, nl);
      if (d >= r) continue;
      if (d > 1e-4) [nu, nl] = [nu / d, nl / d];
      else {
        // Inside: out through the nearest side
        const end = hl - Math.abs(on), flank = hw - Math.abs(left);
        [nu, nl] = end < flank ? [Math.sign(on) || 1, 0] : [0, Math.sign(left) || 1];
        d = -Math.min(end, flank);
      }
      const nx = nu * s + nl * c, nz = nu * c - nl * s;
      hit = { x: x + nx * (r - d), z: z + nz * (r - d), v, nx, nz };
      [x, z] = [hit.x, hit.z];
    }
    return hit;
  }

  /** The vehicle this point is inside of, `own` left out. */
  public hitAt(x: number, y: number, z: number, own: Vehicle): Vehicle | null {
    return this.vehicles.find((v) => {
      if (v === own || v.sunk !== undefined || Math.abs(v.x - x) > 7 || Math.abs(v.z - z) > 7 || y > v.y + v.spec.height || y < v.y - 0.2) return false;
      const dx = x - v.x, dz = z - v.z, s = Math.sin(v.yaw), c = Math.cos(v.yaw);
      return Math.abs(dx * s + dz * c) < v.spec.length / 2 && Math.abs(dx * c - dz * s) < v.spec.width / 2;
    }) ?? null;
  }

  /** The player has driven into deep water. */
  public onSink: ((v: Vehicle) => void) | null = null;

  /** Goes down where it stopped. Once nobody is near, it is pulled out and stands on the nearest street again. */
  private drown(v: Vehicle, dt: number, away: number): void {
    v.sunk! += dt;
    const deep = this.world.lakes.depth(v.x, v.z);
    v.sink += (Math.min(1.5, deep + 0.35) - v.sink) * Math.min(1, dt * 0.9);
    v.roll += ((v.spec.bike ? 1.35 : 0.12) - v.roll) * Math.min(1, dt * 1.2);
    this.pose(v, dt);
    if (v.sunk! < 30 || away < 90) return;
    const road = this.world.index.nearestRoad(v.x, v.z, 260, (r) => r.drivable);
    if (!road) return;
    Object.assign(v, { x: road.x, z: road.z, sink: 0, sunk: undefined, hp: v.spec.maxHp });
    this.park(v);
  }

  /** Where and how the player sits on a two-wheeler. */
  public riderSeat(v: Vehicle): Seat | null {
    // Both feet stay on the boards, so the figure is told that it rolls along
    const helm = isBoat(v.spec.kind) ? HELM[v.spec.kind] : v.spec.kind === 'buggy' ? BUGGY_SEAT : v.spec.kind === 'tourer' ? TOURER_SEAT : null;
    if (helm) return { ...helm, pose: 'moto', crank: 0, steer: v.steerAngle, turn: v.steerAngle * 0.3, frame: v.mesh, speed: 9, mounted: 1 };
    if (!v.spec.bike) return null;
    const m = bikeModel(v.spec.kind as BikeKind);
    return { pose: v.spec.bike, saddle: m.saddle, seatZ: m.seatZ, grip: m.grip, crank: v.crankAngle, steer: v.steerAngle, turn: v.frontWheels[0].rotation.y, frame: v.mesh, pegs: m.pegs, speed: v.speed, mounted: Math.min(1, (v.mounted ?? 9) / MOUNTING) };
  }

  /** Cars waiting outside the village while the streets are closed for a race. */
  private readonly waiting = new Map<Vehicle, RoadData>();

  /** Take the traffic off the streets, or let it back in. Bicycles, the bus and the police stay. */
  public closeStreets(closed: boolean): void {
    const away = 9000;
    if (closed) {
      for (const v of this.vehicles) {
        if (!v.aiRoad || v.spec.bike || v.onLine || v.isPolice || v.isPlayer || this.waiting.has(v)) continue;
        this.waiting.set(v, v.aiRoad);
        Object.assign(v, { aiRoad: undefined, parked: true, speed: 0, x: v.x + away });
      }
      return;
    }
    for (const [v, road] of this.waiting) if (this.vehicles.includes(v)) Object.assign(v, { aiRoad: road, parked: false, x: v.x - away });
    this.waiting.clear();
  }

  public remove(v: Vehicle): void {
    this.wreckage.clear(v);
    this.vehicles.splice(this.vehicles.indexOf(v), 1);
    this.damage.repair(v);
    v.mesh.removeFromParent();
    for (const m of [v.bodyMat, v.headlights, v.taillights]) m.dispose();
  }

  /** Leave it standing where it is, for anyone to take. `fallen` drops a two-wheeler on its side. */
  public park(v: Vehicle, fallen = false): void {
    Object.assign(v, { isPlayer: false, parked: true, ridden: false, aiRoad: undefined, speed: 0, lateralSpeed: 0, steerAngle: 0, vy: 0, y: v.spec.boat ? 0 : v.rotor ? floorUnder(this.air, v.x, v.z, v.y) : this.world.groundUnder(v.x, v.z, v.y) });
    if (v.spec.bike) v.roll = fallen ? 1.2 : STAND_LEAN;
    this.pose(v);
  }

  public setNightLights(isNight: boolean): void {
    this.nightLightsOn = isNight;
  }

  /**
   * A shell has gone off: everything within `r` metres is thrown aside and dented, and what was hit well blows up and burns out. Returns the vehicles it reached. `own` is the tank
   * that fired; armour, bus line and other players are left alone.
   */
  public blast(x: number, z: number, r: number, own: Vehicle): Vehicle[] {
    const met: Vehicle[] = [];
    for (const v of this.vehicles) {
      if (v === own || v.puppet || v.sunk !== undefined) continue;
      const dx = v.x - x, dz = v.z - z, d = Math.hypot(dx, dz) || 0.01, gap = Math.max(0, d - v.spec.length * 0.4);
      if (gap > r) continue;
      const force = 1 - gap / r, [nx, nz] = [dx / d, dz / d], from = { x: v.x, z: v.z };
      met.push(v);
      if (v.onLine || v.spec.tracks) continue;
      const to = this.world.resolveCircleCollision(v.x + nx * force * 1.6, v.z + nz * force * 1.6, v.spec.width * 0.6);
      Object.assign(v, { x: to.x, z: to.z, yaw: v.yaw + (nx * Math.cos(v.yaw) - nz * Math.sin(v.yaw)) * force * 0.3 });
      this.damage.strike(v, -nx, -nz, Math.min(1, force * 1.3));
      v.hp = Math.max(1, v.hp - 190 * force);
      // A direct hit is the end of anything without armour, however big
      if ((v.hp <= v.spec.maxHp * 0.12 || gap < 0.9) && v.wreck === undefined && !v.isPlayer) this.burnOut(v, from);
      this.pose(v);
    }
    return met;
  }

  /** A vehicle that was blown up has come down again. */
  public onLanding: ((v: Vehicle) => void) | null = null;

  /** `from`: where it stood when it was hit; it flies to where it is now. */
  private burnOut(v: Vehicle, from: { x: number; z: number }): void {
    v.paint ??= v.bodyMat.color.getHex();
    v.bodyMat.color.setHex(0x1b1a19);
    v.wreck = 0;
    v.guard = false;
    this.park(v, true);
    v.beaconRed?.color.setHex(0x551111);
    v.beaconBlue?.color.setHex(0x112255);
    if (v.spec.boat) return;
    // The heavier the less; only what is light turns over. How high cars really fly is not measured: it is meant to be seen
    const mass = v.spec.width * v.spec.length, heavy = mass > 13, up = v.spec.bike ? 9 : heavy ? 3.6 : 7.6 - mass * 0.12, side = v.id % 2 ? 1 : -1;
    v.tossed = {
      t: 0, time: (2 * up) / FALL, up, over: v.spec.bike ? side * Math.PI * 2 : heavy ? 0 : side * Math.PI * (v.id % 3 ? 1 : 2), tip: (heavy ? 0.12 : 0.5) * (v.id % 5 < 2 ? 1 : -1),
      from, to: { x: v.x, z: v.z },
    };
    [v.x, v.z] = [from.x, from.z];
    this.wreckage.add(v);
  }

  private tumble(v: Vehicle, o: Toss, dt: number): void {
    const was = o.t < o.time;
    o.t += dt;
    const k = Math.min(1, o.t / o.time);
    if (was) [v.x, v.z] = [o.from.x + (o.to.x - o.from.x) * k, o.from.z + (o.to.z - o.from.z) * k];
    this.pose(v);
    if (was && k >= 1) this.onLanding?.(v);
  }

  /** It burns and smokes for a while; once nobody looks it has been towed away, and one like it stands there. */
  private smoulder(v: Vehicle, dt: number, away: number): void {
    v.wreck! += dt;
    if (v.wreck! < 60 || away < 110) return;
    this.wreckage.clear(v);
    v.bodyMat.color.setHex(v.paint!);
    this.damage.repair(v);
    Object.assign(v, { wreck: undefined, paint: undefined, tossed: undefined, hp: v.spec.maxHp });
  }

  public repairAndRepaint(v: Vehicle): void {
    v.hp = v.spec.maxHp;
    this.damage.repair(v);
    if (!v.isPolice && v.spec.kind !== 'firetruck' && v.spec.kind !== 'ambulance' && !v.tank && v.coat === undefined) {
      const palette = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xec4899, 0xf8fafc, 0x8b5cf6];
      const next = palette[Math.floor(Math.random() * palette.length)];
      v.bodyMat.color.setHex(next);
    }
  }

  public findNearestVehicle(x: number, z: number, maxDist = 5.5, y?: number): Vehicle | null {
    let best: Vehicle | null = null;
    let bestD = maxDist * maxDist;
    for (const v of this.vehicles) {
      if (Math.abs(v.x - x) > 25 || Math.abs(v.z - z) > 25 || (y !== undefined && Math.abs(v.y - y) > STOREY)) continue;
      // Measured from the bodywork, so a bicycle beside a car can still be picked
      const away = Math.hypot(v.x - x, v.z - z), d = Math.max(0, away - v.spec.length * 0.35) ** 2 + away * 0.001;
      // Other players and rivals in a race keep their seats
      if (v.puppet || v.sunk !== undefined || v.wreck !== undefined) continue;
      // A rider has to be caught by the sleeve
      if (v.ridden && d > 9) continue;
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  /** Bus whose side is within `reach` metres. */
  public busBeside(x: number, z: number, reach: number): Vehicle | null {
    return this.vehicles.find((v) => {
      if (v.spec.kind !== 'bus') return false;
      const dx = x - v.x, dz = z - v.z, s = Math.sin(v.yaw), c = Math.cos(v.yaw);
      return Math.abs(dx * s + dz * c) < v.spec.length / 2 + 0.5 && Math.abs(dx * c - dz * s) < v.spec.width / 2 + reach;
    }) ?? null;
  }

  /** Steam from the radiator of a badly dented car, dark smoke once the engine is nearly done for. */
  private fume(v: Vehicle, dt: number): void {
    const left = v.hp / v.spec.maxHp;
    if (v.wreck !== undefined || left > 0.5 || v.spec.bike || v.sunk !== undefined || !this.damage.has(v) || Math.random() > dt * (left < 0.25 ? 11 : 5)) return;
    const f = v.spec.length * 0.36, a = (Math.random() - 0.5) * 0.7;
    this.emitSmoke(v.x + Math.sin(v.yaw) * f + Math.cos(v.yaw) * a, v.y + 0.95, v.z + Math.cos(v.yaw) * f - Math.sin(v.yaw) * a, left < 0.25 ? 0x3a3a3c : 0xe9edf0);
  }

  private emitSmoke(x: number, y: number, z: number, colour?: number): void {
    if (this.smokeParticles.length > 48) return;
    const m = new THREE.Mesh(this.smokeGeo, this.smokeMat.clone());
    if (colour !== undefined) (m.material).color.setHex(colour);
    m.position.set(x, y, z);
    this.group.add(m);
    this.smokeParticles.push({
      mesh: m,
      life: 0.65,
      vx: (Math.random() - 0.5) * 1.4,
      vy: 1.0 + Math.random() * 1.2,
      vz: (Math.random() - 0.5) * 1.4,
    });
  }

  public update(
    dt: number,
    time: number,
    playerControls: DriveControls | null,
    playerPos: { x: number; z: number },
    wantedLevel: number,
    onCrash: (intensity: number) => void
  ): { drifting: boolean } {
    let playerDrifting = false;
    const flash = Math.floor(time * 9) % 2 === 0;
    this.step = dt;
    this.now = time;
    this.fleet?.update(playerPos, Math.min(settings.view * 0.6, 260));
    this.moving = this.ghosts.concat(this.vehicles.filter((v) => !v.parked));
    this.near = this.vehicles.filter((v) => Math.abs(v.x - playerPos.x) < 75 && Math.abs(v.z - playerPos.z) < 75);

    for (const v of this.vehicles) {
      if (v.sunk !== undefined) {
        this.drown(v, dt, Math.hypot(v.x - playerPos.x, v.z - playerPos.z));
        continue;
      }
      if (v.held) {
        v.speed = v.lateralSpeed = 0;
        this.pose(v);
        continue;
      }
      if (v.parked && !v.isPlayer) {
        if (v.rotor) this.standStill(v, dt, Math.hypot(v.x - playerPos.x, v.z - playerPos.z));
        if (v.tossed && v.tossed.t < v.tossed.time + BOUNCE) this.tumble(v, v.tossed, dt);
        if (v.wreck !== undefined) this.smoulder(v, dt, Math.hypot(v.x - playerPos.x, v.z - playerPos.z));
        // Nudged cars settle; everything else about a parked car is static.
        if (Math.abs(v.x - playerPos.x) < 60 && Math.abs(v.z - playerPos.z) < 60) this.pose(v);
        if (v.guard && Math.hypot(v.x - playerPos.x, v.z - playerPos.z) < 400) {
          const on = Math.floor(time * 5 + v.id) % 2 === 0;
          v.beaconRed?.color.setHex(on ? 0xff2222 : 0x551111);
          v.beaconBlue?.color.setHex(on ? 0x112255 : 0x2288ff);
        }
        continue;
      }

      // Flashing emergency beacons
      if (v.beaconRed && v.beaconBlue) {
        const active = (v.isPolice && wantedLevel > 0) || v.isPlayer;
        v.beaconRed.color.setHex(active && flash ? 0xff2222 : 0x551111);
        v.beaconBlue.color.setHex(active && !flash ? 0x2288ff : 0x112255);
      } else if (v.beaconBlue) {
        v.beaconBlue.color.setHex(flash && (v.spec.kind !== 'ambulance' || v.siren || v.isPlayer) ? 0x3b82f6 : 0x1e3a8a);
      }

      if (v.isPlayer && playerControls) {
        if (v.mounted !== undefined) v.mounted += dt;
        const ready = (v.mounted ?? 9) > MOUNTING;
        const drifting = v.spec.boat ? this.steerBoat(v, dt, playerControls, onCrash) : v.rotor ? this.steerAir(v, dt, playerControls, onCrash) : this.updatePlayerVehicle(v, dt, ready ? playerControls : { throttle: 0, steer: 0, handbrake: false }, onCrash);
        if (drifting) playerDrifting = true;
      } else if (v.isPolice && (wantedLevel > 0 || v.crewOut)) {
        this.updatePoliceChaseAI(v, dt, playerPos, wantedLevel);
      } else if (v.aiRoad) {
        this.updateTrafficAI(v, dt);
      } else if (!v.onLine && !v.puppet) {
        // Parked vehicle friction settle
        v.speed *= Math.max(0, 1 - dt * 4);
      }
      // Up and down over bridges; the player's own car flies and falls by itself, bus and friends know their height
      if (!v.isPlayer && !v.onLine && !v.puppet && !v.spec.boat) v.y = (v.aiRoad && this.world.decks.of(v.aiRoad, v.x, v.z)) || this.aloft(v);

      // Apply transform & wheel visuals
      if (v.spec.bike) {
        const moving = Math.min(1, Math.abs(v.speed) / 5);
        // The faster, the deeper into the bend; at a halt it leans on the rider's left leg
        const target = v.isPlayer || v.ridden ? -v.steerAngle * moving * (v.spec.bike === 'moto' ? 0.24 + Math.min(0.3, Math.abs(v.speed) * 0.018) : 0.3) + (1 - moving) * LEG_LEAN : STAND_LEAN;
        v.roll = THREE.MathUtils.lerp(v.roll, target, Math.min(1, dt * 7));
        if (v.crank) {
          if (v.ridden ? v.speed > 0.8 : playerControls && v.isPlayer && playerControls.throttle > 0) v.crankAngle += (v.speed * dt) / v.wheelR / 2.4;
          v.crank.rotation.x = v.crankAngle;
        }
      }
      if (v.puppet) v.rotor?.turn(dt, true);
      this.pose(v, dt);
      v.tank?.update(dt, v.yaw, v.speed, v.steerAngle * v.spec.turnSpeed * (v.speed >= -0.1 ? 1 : -1));
      const spin = (v.speed * dt) / v.wheelR;
      for (const w of v.wheels) w.rotation.x += spin;
      for (const fw of v.frontWheels) fw.rotation.y = v.steerAngle * (v.spec.bike ? 0.5 / (1 + Math.abs(v.speed) * 0.12) : 0.45);

      v.headlights.color.setHex(this.nightLightsOn || v.isPlayer ? 0xfffbeb : 0xc9d0d6);
      if (!v.isPlayer) v.taillights.color.setHex(this.nightLightsOn ? 0xe02020 : 0x7a1414);
    }

    for (const a of this.moving) {
      for (const b of this.vehicles) {
        // Each pair once, and parked cars only against moving ones
        if (a === b || (!b.parked && b.id < a.id) || a.sunk !== undefined || b.sunk !== undefined) continue;
        const reach = (a.spec.length + b.spec.length) / 2 + 0.5;
        if (Math.abs(b.x - a.x) < reach && Math.abs(b.z - a.z) < reach && Math.abs(b.y - a.y) < STOREY) this.bump(a, b, onCrash);
      }
    }

    this.wake.update(dt, this.moving.find((v) => v.spec.boat && Math.hypot(v.x - playerPos.x, v.z - playerPos.z) < 160 && Math.abs(v.speed) > 0.5) ?? null, this.nightLightsOn ? 0.2 : 1);
    for (const v of this.near) this.fume(v, dt);
    this.damage.update(dt);
    this.wreckage.update(dt);
    this.showByDistance(playerPos);

    // Update tire smoke particles
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const p = this.smokeParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.smokeParticles.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.addScalar(dt * 1.8);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = p.life * 0.7;
    }

    return { drifting: playerDrifting };
  }

  /** What a helicopter finds in its way. Trees, wires and lamps give way: nobody sees them in time. */
  private readonly air: Air = {
    roof: (x, z) => {
      const b = this.world.index.buildingAt(x, z, 1);
      return b ? Math.max(b.h + (b.roof === 'flat' ? 0.55 : 1.6), this.world.towerAt(x, z)) : 0;
    },
    ground: (x, z, y) => this.world.groundUnder(x, z, y),
    cover: (x, z, y) => this.world.decks.ceiling(x, z, y),
    wall: (x, z, y) => {
      if (y > 3.2 || this.air.roof(x, z)) return null;
      const c = this.world.resolveCircleCollision(x, z, 1.3, y);
      return c.hit ? c : null;
    },
  };

  /** Is it in the air, or on a roof? Nobody gets out of it there. */
  public airborne(v: Vehicle): boolean {
    return v.rotor !== undefined && v.y > this.world.groundUnder(v.x, v.z, v.y) + 0.4;
  }

  private steerAir(v: Vehicle, dt: number, ctrl: DriveControls, onCrash: (intensity: number) => void): boolean {
    v.rotor!.turn(dt, true);
    v.shaken = Math.max(0, (v.shaken ?? 0) - dt);
    const hit = fly(v, dt, { throttle: ctrl.throttle, steer: ctrl.steer, lift: ctrl.lift ?? 0 }, this.air);
    if (hit > 1.5 && !v.shaken) {
      v.shaken = 0.4;
      // In the air it never falls to pieces: it goes down, and is done for once it has landed
      v.hp = Math.max(this.airborne(v) ? 1 : 0, v.hp - wear(hit) * 0.8);
      onCrash(Math.min(0.5, hit / 28));
    }
    const water = this.world.lakes.depth(v.x, v.z);
    if (water > DROWNS && v.y < 0.1 && !this.world.onDeck(v.x, v.z, v.y)) {
      Object.assign(v, { sunk: 0, speed: 0, lateralSpeed: 0, vy: 0 });
      this.onSink?.(v);
    }
    return false;
  }

  /** The rotor runs down; the airport mends it while nobody is near. */
  private standStill(v: Vehicle, dt: number, away: number): void {
    v.rotor!.turn(dt);
    v.rotor!.pitch *= Math.exp(-dt * 4);
    v.rotor!.roll *= Math.exp(-dt * 4);
    if (away > 150 && v.wreck === undefined) v.hp = v.spec.maxHp;
  }

  /** Two bodies push each other apart over their whole length: a row of circles along each. The lighter one gives way, the bus never does. */
  private bump(a: Vehicle, b: Vehicle, onCrash: (intensity: number) => void): void {
    const row = (v: Vehicle) => {
      const r = v.spec.bike ? 0.3 : v.spec.width * 0.52;
      const reach = Math.max(0, v.spec.length / 2 - r);
      const n = Math.max(1, Math.round(reach / r));
      return Array.from({ length: n * 2 + 1 }, (_, i) => [v.x + Math.sin(v.yaw) * reach * ((i - n) / n), v.z + Math.cos(v.yaw) * reach * ((i - n) / n), r]);
    };
    let deep = 0, nx = 0, nz = 0;
    for (const [ax, az, ar] of row(a)) for (const [bx, bz, br] of row(b)) {
      const d = Math.hypot(bx - ax, bz - az) || 0.01;
      if (ar + br - d > deep) {
        deep = ar + br - d;
        nx = (bx - ax) / d;
        nz = (bz - az) / d;
      }
    }
    if (!deep) return;
    // Square metres stand in for tonnes. A parked car has its handbrake on, but traffic must not get stuck behind one
    const mass = (v: Vehicle, other: Vehicle) => (v.onLine ? 1e6 : v.spec.bike ? 1 : v.spec.width * v.spec.length * (v.spec.tracks ? 25 : v.parked && !other.aiRoad ? 5 : 1));
    const ma = mass(a, b), mb = mass(b, a);
    let share = mb / (ma + mb);
    const to = { x: b.x + nx * deep * (1 - share), z: b.z + nz * deep * (1 - share) };
    // With its back to a wall it stays where it is
    if (b.parked && this.world.resolveCircleCollision(to.x, to.z, b.spec.bike ? 0.3 : b.spec.width * 0.55, this.aloft(b)).hit) share = 1;
    else [b.x, b.z] = [to.x, to.z];
    a.x -= nx * deep * share;
    a.z -= nz * deep * share;

    const fa = Math.sin(a.yaw) * nx + Math.cos(a.yaw) * nz, fb = Math.sin(b.yaw) * nx + Math.cos(b.yaw) * nz;
    const closing = a.speed * fa - b.speed * fb;
    if (closing <= 0) return;
    a.speed -= closing * share * fa * 1.1;
    if (!b.parked) b.speed += closing * (1 - share) * fb * 1.1;
    const p = a.isPlayer ? a : b.isPlayer ? b : null;
    if (p && closing > 3.5) {
      const force = Math.min(1, closing / 22);
      if (closing > 5) onCrash(Math.min(1, closing / 24));
      for (const [v, s] of [[a, 1], [b, -1]] as const) {
        // A bicycle hardly scratches a car
        const other = v === a ? b : a;
        if (v.id < 0) continue;
        this.dentAt(v, nx * s, nz * s, other.spec.bike ? force * 0.4 : other.spec.tracks ? Math.min(1, force * 2.4) : force, other);
        if (!v.onLine) v.hp = Math.max(v === p ? 0 : 1, v.hp - wear(closing) * (other.spec.bike || v.spec.tracks ? 0.3 : other.spec.tracks ? 3 : 0.8));
      }
    }
  }

  /** A dent where the other one stands: along the side it may be anywhere from bonnet to boot. */
  private dentAt(v: Vehicle, nx: number, nz: number, force: number, other: { x: number; z: number }): void {
    this.damage.strike(v, nx, nz, force, (other.x - v.x) * Math.sin(v.yaw) + (other.z - v.z) * Math.cos(v.yaw));
  }

  /** Keep a body of any length out of walls: it is held at both ends and turned by what it touches. */
  private keepClear(v: Vehicle, x: number, z: number): { x: number; z: number; hit: boolean } {
    const up = this.aloft(v), r = v.spec.width * 0.55, hold = v.spec.boat ? (px: number, pz: number, pr: number) => this.world.keepAfloat(px, pz, pr) : (px: number, pz: number, pr: number) => this.world.resolveCircleCollision(px, pz, pr, up, 'enter');
    // Who drives over the bank gets wet
    if (v.spec.bike) return this.world.resolveCircleCollision(x, z, v.spec.width * 0.72, up, 'enter');
    const o = v.spec.length / 2 - r, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    const a = hold(x + fx * o, z + fz * o, r);
    const b = hold(x - fx * o, z - fz * o, r);
    const m = hold(x, z, r);
    if (!a.hit && !b.hit && !m.hit) return { x, z, hit: false };
    if (a.hit || b.hit) v.yaw = Math.atan2(a.x - b.x, a.z - b.z);
    return { x: (a.x + b.x) / 2 + (m.x - x), z: (a.z + b.z) / 2 + (m.z - z), hit: true };
  }

  /** A boat has no brakes: it slides on, and its stern swings out in a bend. The current of the river carries it along. */
  private steerBoat(v: Vehicle, dt: number, ctrl: DriveControls, onCrash: (intensity: number) => void): boolean {
    const { spec } = v, top = spec.maxSpeed * (0.45 + 0.55 * Math.min(1, (v.hp / spec.maxHp) * 2));
    // Water takes the more speed the faster the hull, so that full throttle just holds the top speed
    const drag = 0.12 + 0.88 * (v.speed / spec.maxSpeed) ** 2;
    if (Math.abs(ctrl.throttle) > 0.01) v.speed += spec.accel * (ctrl.throttle > 0 ? ctrl.throttle : 0.55 * ctrl.throttle) * dt;
    v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), spec.accel * drag * (ctrl.handbrake ? 2 : 1) * dt);
    v.speed = THREE.MathUtils.clamp(v.speed, -spec.maxSpeed * 0.28, top);
    v.steerAngle += (ctrl.steer - v.steerAngle) * Math.min(1, dt * 4);
    // Only a turning screw or water running past the leg turns it
    const bite = Math.min(1, Math.abs(v.speed) / 4 + Math.abs(ctrl.throttle) * 0.3), turn = v.steerAngle * spec.turnSpeed * bite * (v.speed >= -0.1 ? 1 : -1) * dt;
    v.yaw += turn;
    v.lateralSpeed = (v.lateralSpeed - v.speed * Math.sin(turn)) * Math.max(0, 1 - dt * 1.7);
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), flow = this.world.lakes.current(v.x, v.z);
    const nx = v.x + (fx * v.speed + fz * v.lateralSpeed + flow.x) * dt, nz = v.z + (fz * v.speed - fx * v.lateralSpeed + flow.z) * dt;
    const col = this.keepClear(v, nx, nz);
    [v.x, v.z, v.y] = [col.x, col.z, 0];
    v.shaken = Math.max(0, (v.shaken ?? 0) - dt);
    if (!col.hit) return false;
    const ox = col.x - nx, oz = col.z - nz, off = Math.hypot(ox, oz) || 1, into = Math.max(0, -((fx * ox + fz * oz) / off) * (Math.sign(v.speed) || 1)), closing = Math.abs(v.speed) * into;
    if (closing > 3.5 && !v.shaken) {
      v.shaken = 0.4;
      onCrash(Math.min(1, closing / 24));
      v.hp = Math.max(0, v.hp - wear(closing));
    }
    v.speed *= closing > 3.5 ? 1 - 1.1 * into : Math.max(0, 1 - dt * 9 * into);
    v.lateralSpeed *= Math.max(0, 1 - dt * 8);
    return false;
  }

  /**
   * Up and down over embankment, humps and the stunt ramp, from where it stood to where it is now. What leaves a crest fast enough flies. Returns how hard it lands, m/s.
   */
  public hop(v: Vehicle, from: { x: number; z: number }, dt: number): number {
    const before = this.world.groundUnder(from.x, from.z, v.y), now = this.world.groundUnder(v.x, v.z, v.y);
    const climb = dt > 0 && Math.hypot(v.x - from.x, v.z - from.z) < 4 ? THREE.MathUtils.clamp((now - before) / dt, -12, 9) : 0;
    v.vy -= 22 * dt;
    v.y += v.vy * dt;
    if (v.y > now) return 0;
    const landed = climb - v.vy;
    v.y = now;
    v.vy = climb;
    return landed;
  }

  private updatePlayerVehicle(
    v: Vehicle,
    dt: number,
    ctrl: DriveControls,
    onCrash: (intensity: number) => void
  ): boolean {
    const spec = v.spec;
    const grounded = v.y <= this.world.groundUnder(v.x, v.z, v.y) + 0.15, clay = onClay(v.x, v.z);

    // Tracks bite into anything
    const hold = spec.tracks ? 1 : this.grip * (clay ? (spec.dirt ? 0.86 : 0.66) : 1);

    // Acceleration / Braking / Reverse
    if (grounded) {
      if (ctrl.throttle > 0.01) {
        v.speed += spec.accel * ctrl.throttle * (0.35 + 0.65 * hold) * dt;
      } else if (ctrl.throttle < -0.01) {
        if (v.speed > 1.5) {
          v.speed -= spec.accel * 1.9 * hold * dt; // Brake strongly
        } else {
          v.speed += spec.accel * 0.65 * ctrl.throttle * dt; // Reverse
        }
      } else {
        // Natural rolling drag
        v.speed *= Math.max(0, 1 - dt * 1.35);
        if (Math.abs(v.speed) < 0.15) v.speed = 0;
      }

      if (ctrl.handbrake) {
        v.speed *= Math.max(0, 1 - dt * 2.2 * hold);
      }
    }

    // A wreck limps
    const top = spec.maxSpeed * (0.45 + 0.55 * Math.min(1, (v.hp / spec.maxHp) * 2));
    v.speed = THREE.MathUtils.clamp(v.speed, spec.bike ? -1.6 : -spec.maxSpeed * 0.4, top);

    // Steering & GTA Handbrake Drift physics
    // Tracks turn the tank even where it stands
    const speedFactor = spec.tracks ? 0.85 : THREE.MathUtils.clamp(Math.abs(v.speed) / 7.5, 0, 1);
    const reverseSign = v.speed >= -0.1 ? 1 : -1;
    const targetSteer = ctrl.steer;
    v.steerAngle = THREE.MathUtils.lerp(v.steerAngle, targetSteer, Math.min(1, dt * 11 * hold * hold));

    const driftBoost = !spec.bike && !spec.tracks && ctrl.handbrake && Math.abs(v.speed) > 8 ? 1.48 : 1.0;
    if (grounded) {
      v.yaw += v.steerAngle * spec.turnSpeed * driftBoost * speedFactor * reverseSign * dt;
    }

    // Lateral drift slip
    const drifting = grounded && !spec.bike && !spec.tracks && (ctrl.handbrake || (hold < 0.75 && Math.abs(v.speed) > 14)) && Math.abs(v.speed) > 9 && Math.abs(ctrl.steer) > 0.15;
    if (drifting) {
      v.lateralSpeed = THREE.MathUtils.lerp(v.lateralSpeed, -ctrl.steer * v.speed * 0.34, dt * 6);
      if (Math.random() < 0.55) {
        this.emitSmoke(
          v.x - Math.sin(v.yaw) * (spec.length * 0.42),
          v.y + 0.25,
          v.z - Math.cos(v.yaw) * (spec.length * 0.42),
          clay ? 0xb08a62 : undefined
        );
      }
    } else {
      // Dust from the clay, if it has not rained
      if (clay && grounded && this.grip > 0.95 && Math.abs(v.speed) > 7 && Math.random() < dt * 16) this.emitSmoke(v.x - Math.sin(v.yaw) * spec.length * 0.45, v.y + 0.25, v.z - Math.cos(v.yaw) * spec.length * 0.45, 0xb08a62);
      v.lateralSpeed = THREE.MathUtils.lerp(v.lateralSpeed, 0, Math.min(1, dt * 9));
    }

    // Move along forward + lateral vectors
    const fx = Math.sin(v.yaw);
    const fz = Math.cos(v.yaw);
    const rx = Math.cos(v.yaw);
    const rz = -Math.sin(v.yaw);

    const nx = v.x + (fx * v.speed + rx * v.lateralSpeed) * dt;
    const nz = v.z + (fz * v.speed + rz * v.lateralSpeed) * dt;

    // Stunt ramp height & jump arc
    const rampH = this.world.getRampHeight(nx, nz);
    const prevRampH = this.world.getRampHeight(v.x, v.z);
    if (rampH > prevRampH + 0.02 && v.speed > 10 && grounded) {
      v.vy = Math.min(11.5, v.speed * 0.32);
    }

    // Building collisions
    const col = this.keepClear(v, nx, nz), from = { x: v.x, z: v.z };
    v.x = col.x;
    v.z = col.z;
    const kick = v.vy, landed = this.hop(v, from, dt);
    if (landed > 6) onCrash(0.25);
    // The jump of the stunt ramp outweighs its slope
    if (kick > 6 && rampH > prevRampH + 0.02) v.vy = Math.max(v.vy, kick);
    v.shaken = Math.max(0, (v.shaken ?? 0) - dt);
    if (col.hit) {
      // What counts is the speed straight at the wall: along it one only scrapes past
      const ox = col.x - nx, oz = col.z - nz, off = Math.hypot(ox, oz) || 1, dir = Math.sign(v.speed) || 1;
      const into = Math.max(0, -((fx * ox + fz * oz) / off) * dir), closing = Math.abs(v.speed) * into;
      if (closing > 3.5 && !v.shaken) {
        v.shaken = 0.3;
        onCrash(Math.min(1, closing / 28));
        v.hp = Math.max(0, v.hp - wear(closing));
        this.damage.strike(v, -ox / off, -oz / off, Math.min(1, closing / 22));
      }
      if (closing > 3.5) v.speed *= 1 - 1.25 * into;
      else v.speed *= Math.max(0, 1 - dt * 14 * into);
    }

    const deep = this.world.onDeck(v.x, v.z, v.y) ? 0 : this.world.lakes.depth(v.x, v.z);
    v.sink += (deep - v.sink) * Math.min(1, dt * 6);
    if (deep) v.speed *= Math.max(0, 1 - dt * (1 + deep * 5));
    if (deep > DROWNS) {
      Object.assign(v, { sunk: 0, speed: 0, lateralSpeed: 0 });
      this.onSink?.(v);
      return false;
    }

    v.taillights.color.setHex(ctrl.throttle < -0.05 || ctrl.handbrake ? 0xff1111 : 0x7f1d1d);
    return drifting;
  }

  /** Where to drive to get past somebody slower, in metres to the right of the middle of the street; `null` in one's own lane. */
  private overtake(v: Vehicle, slower: Vehicle | null, own: number, dt: number, on: { road: RoadData; bx: number; bz: number; ux: number; uz: number; gone: number }): number | null {
    const { road, bx, bz, ux, uz, gone } = on, right = (o: { x: number; z: number }) => (o.z - bz) * ux - (o.x - bx) * uz;
    const ahead = (o: Vehicle) => (o.x - v.x) * ux + (o.z - v.z) * uz - (v.spec.length + o.spec.length) / 2;
    v.passTime = v.passing ? v.passTime + dt : Math.min(0, v.passTime + dt);
    const o = v.passing ?? (v.passTime < 0 ? null : slower);
    if (!o) return null;
    const stop = (wait: number) => {
      v.passing = null;
      v.passTime = -wait;
      return null;
    };
    const gap = ahead(o), side = right(o) - apart(v, o);
    if (v.passing && (gap < -(v.spec.length + o.spec.length) - 2 || v.passTime > 14 || o.parked || o.sunk !== undefined || Math.hypot(o.x - v.x, o.z - v.z) > 45)) return stop(0);
    // Room enough beside them without leaving one's lane
    if (side >= own) return v.passing ? own : null;
    if (!v.passing || gap > 0.5) {
      // Not yet beside them: only if the way is free, and still is
      const need = effort(v, o, gap, v.pace), from = { x: v.x, z: v.z, yaw: Math.atan2(ux, uz), speed: v.speed, spec: v.spec }, least = -(road.width / 2 - v.spec.width / 2 + 0.5);
      if (!need || side < least || !straight(road.pts, v.aiSegIdx, v.aiDir, gone, need.metres + 4) || !wayFree(from, o, need, right(v) - side, this.moving.filter((q) => q !== v), this.people)) return v.passing ? stop(2) : null;
    }
    if (!v.passing) [v.passing, v.passTime] = [o, 0];
    return side;
  }

  /** Somebody on foot who wants to go somewhere and can pay for it: a taxi that comes by waits for them, but not for ever. */
  public passenger: { x: number; z: number } | null = null;

  /** A taxi at work, with its driver at the wheel. */
  public taxiAt(v: Vehicle | null): v is Vehicle {
    return v !== null && v.spec.kind === 'taxi' && v.aiRoad !== undefined && !v.isPlayer && v.wreck === undefined;
  }

  /** The player, as drivers know them. */
  public me: { x: number; z: number } | null = null;

  private updateTrafficAI(v: Vehicle, dt: number): void {
    const road = v.aiRoad;
    if (!road || road.pts.length < 2) return;
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    /** Metres ahead of and to the left of this vehicle. */
    const seen = (o: { x: number; z: number }) => ({ on: (o.x - v.x) * s + (o.z - v.z) * c, left: (o.x - v.x) * c - (o.z - v.z) * s });
    const brake = (k: number) => {
      v.speed = THREE.MathUtils.lerp(v.speed, 0, Math.min(1, dt * k));
    };

    if (v.spec.kind === 'taxi') {
      const near = this.passenger ? Math.hypot(this.passenger.x - v.x, this.passenger.z - v.z) : Infinity;
      if (near > 30) v.aiPauseTimer = 0;
      else if (near < 15 && v.aiPauseTimer < 14) {
        v.aiPauseTimer += dt;
        return brake(4);
      }
    }

    let limit = Infinity, blocked = false;
    // Nobody is run over: stop in front of whoever is in the way, go round them once there is room
    for (const o of this.people) {
      if (Math.abs(o.x - v.x) > 22 || Math.abs(o.z - v.z) > 22 || Math.abs((o.y ?? 0) - v.y) > STOREY) continue;
      const p = seen(o), side = Math.abs(p.left), gap = p.on - v.spec.length / 2;
      if (p.on < 0 || side > v.spec.width / 2 + 0.75) continue;
      // Whoever stands there, or strolls on right in front of it
      if (gap < 3.4 && v.speed < 3) [v.halted, v.haltedBy, blocked] = [v.halted + dt, o, true];
      if (gap < 1.6) return brake(9);
      limit = Math.min(limit, Math.sqrt(2 * 3.2 * Math.max(0, gap - 1.4)));
    }

    if (!blocked) v.halted = Math.max(0, v.halted - dt * 2.5);

    // Keep behind whoever is slower, also behind the bus at its stop, until there is room to overtake
    let slower: Vehicle | null = null, nearest = 6 + v.speed * 1.3;
    for (const o of this.moving) {
      if (o === v || Math.abs(o.x - v.x) > 36 || Math.abs(o.z - v.z) > 36 || Math.abs(o.y - v.y) > STOREY) continue;
      const p = seen(o), side = Math.abs(p.left), gap = p.on - (v.spec.length + o.spec.length) / 2, same = Math.cos(o.yaw - v.yaw), along = same * o.speed;
      const touching = (v.spec.width + o.spec.width) / 2 + 0.2;
      if (p.on < 0.3) continue;
      // Somebody overtakes towards us
      if (same < -0.5 && o.passing && side < touching && gap < 32) limit = Math.min(limit, 3 + Math.max(0, gap - 12) * 0.4);
      // At a junction whoever came to the village first goes first
      if (Math.abs(same) < 0.8 && !v.spec.bike && !o.spec.bike && side < 3 && gap < 5 && o.id < v.id && o.speed > 0.5) limit = Math.min(limit, Math.max(0, gap - 1));
      if (same < 0.3) continue;
      if (same > 0.8 && side < 3.6 && gap < nearest && gap > -1 && !o.puppet) [slower, nearest] = [o, gap];
      // The player has left a car in the middle of the street, or sleeps at the wheel
      if (o.isPlayer && side < touching && gap < 4 && Math.abs(o.speed) < 0.5) [v.halted, v.haltedBy] = [v.halted + dt * 3.5, this.me];
      if (side < touching && along < v.speed + 0.5) limit = Math.min(limit, gap < 2 ? Math.max(0, along - 0.6) : along + Math.sqrt(2 * 2.2 * (gap - 2)));
    }

    const last = road.pts.length - 1;
    const to = THREE.MathUtils.clamp(v.aiSegIdx + v.aiDir, 0, last);
    if (to === v.aiSegIdx) {
      v.aiDir *= -1;
      return;
    }
    const [bx, bz] = road.pts[v.aiSegIdx], [cx, cz] = road.pts[to];
    const len = Math.hypot(cx - bx, cz - bz) || 1, ux = (cx - bx) / len, uz = (cz - bz) / len;
    const gone = (v.x - bx) * ux + (v.z - bz) * uz;
    v.shy = Math.max(0, v.shy - dt);
    const own = v.spec.bike ? (v.shy > 0 ? 0.5 : Math.max(0.5, road.width / 2 - 0.7)) : laneOf(road);
    // Where the lanes of this piece and the next one meet: there it turns
    const next = this.onward(v, road, to);
    let turn = 0, meet = len, vx = ux, vz = uz, side = own;
    if (next) {
      const [dx, dz] = next.road.pts[next.seg + next.dir], [ex, ez] = next.road.pts[next.seg], l = Math.hypot(dx - ex, dz - ez) || 1;
      [vx, vz] = [(dx - ex) / l, (dz - ez) / l];
      if (!v.spec.bike) side = laneOf(next.road);
      const sin = uz * vx - ux * vz, cos = ux * vx + uz * vz;
      turn = Math.atan2(sin, cos);
      // To the right it is reached before the corner, to the left behind it
      if (Math.abs(sin) > 0.3) meet = len + THREE.MathUtils.clamp((side - own * cos) / sin, -4, 4);
    }
    const sharp = Math.abs(turn) > 0.45, rest = meet - gone;
    // Reached, or already driven past it
    if (rest < (next ? (sharp ? 1.1 + v.speed * 0.12 : 0.5) : v.spec.bike ? 2 : 4.5)) {
      if (next) Object.assign(v, { aiRoad: next.road, aiSegIdx: next.seg, aiDir: next.dir });
      else {
        v.aiSegIdx = to;
        v.aiDir = to <= 0 ? 1 : -1;
      }
      return;
    }
    if (next && Math.abs(turn) > 0.2) limit = Math.min(limit, Math.sqrt((sharp ? 3.4 : 7.5) ** 2 + 2 * 2.6 * Math.max(0, rest - 1)));

    // Aim at a point a little way ahead in the right-hand lane; two-wheelers keep to the edge
    const beside = this.overtake(v, slower, own, dt, { road, bx, bz, ux, uz, gone });
    const reach = Math.max(gone, 0) + (v.spec.bike ? 3 + v.speed * 0.5 : 4.5 + v.speed * 0.5), ahead = Math.min(meet, reach), over = sharp || !next ? 0 : Math.max(0, reach - meet);
    // An island in the middle pushes both lanes outwards
    const lane = beside ?? own + lanesApart(bx + ux * ahead, bz + uz * ahead);
    const ax = bx + ux * ahead - uz * lane + vx * over, az = bz + uz * ahead + ux * lane + vz * over;
    let diff = Math.atan2(ax - v.x, az - v.z) - v.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));

    v.yaw += THREE.MathUtils.clamp(diff, -2.2 * dt, 2.2 * dt);
    if (v.spec.bike) v.steerAngle = THREE.MathUtils.lerp(v.steerAngle, THREE.MathUtils.clamp(diff * 1.6, -1, 1), Math.min(1, dt * 6));
    // Ease off for bends and turns, or the car circles its next waypoint forever
    const cruise = v.pace * (v.passing ? 1.2 : 1) * Math.max(0.22, 1 - Math.abs(diff) * 0.75);
    v.speed = THREE.MathUtils.lerp(v.speed, Math.min(limit, cruise), Math.min(1, dt * (limit < cruise ? 5 : v.spec.bike ? 1.2 : 2.5)));

    const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
    const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    const col = this.world.resolveCircleCollision(nx, nz, v.spec.width * 0.72, this.aloft(v));
    v.x = col.x;
    v.z = col.z;
    if (!col.hit) v.stuck = Math.max(0, v.stuck - dt);
    else if (v.passing) {
      // No room after all: back behind the other one
      v.passing = null;
      v.passTime = -5;
    }
    else if (v.ridden && v.stuck < 1.5) {
      // Something at the edge of the street: round it
      v.stuck += dt;
      v.shy = 2.5;
      v.speed *= Math.max(0, 1 - dt * 2);
    } else if (v.ridden || !this.net.has(road)) {
      v.stuck = 0;
      v.aiDir *= -1;
      v.yaw += Math.PI * 0.5;
    } else if ((v.stuck += dt * 1.5) > 4) {
      // Pushed against something: back into its lane, and on
      v.stuck = 0;
      Object.assign(v, { x: bx + ux * Math.max(0, gone) - uz * own, z: bz + uz * Math.max(0, gone) + ux * own, yaw: Math.atan2(ux, uz), speed: 0 });
    }
  }

  private updatePoliceChaseAI(
    v: Vehicle,
    dt: number,
    playerPos: { x: number; z: number },
    wantedLevel: number
  ): void {
    if (v.crewOut) {
      // Left at the kerb with the lights on
      v.speed *= Math.max(0, 1 - dt * 6);
      const s = Math.sin(v.yaw) * v.speed * dt, c = Math.cos(v.yaw) * v.speed * dt;
      const at = this.world.resolveCircleCollision(v.x + s, v.z + c, v.spec.width * 0.72, this.aloft(v));
      [v.x, v.z] = [at.x, at.z];
      return;
    }
    const dx = playerPos.x - v.x;
    const dz = playerPos.z - v.z;
    const dist = Math.hypot(dx, dz);

    // If too far away, relocate police car closer to Gajary's roads near player
    if (dist > 360) {
      const ang = Math.random() * Math.PI * 2;
      const rx = playerPos.x + Math.cos(ang) * 145;
      const rz = playerPos.z + Math.sin(ang) * 145;
      const col = this.world.resolveCircleCollision(rx, rz, 4);
      // On a street: a random spot may lie in a fenced yard
      const road = this.world.index.nearestRoad(rx, rz, 80, (r) => r.drivable && r.name !== '');
      if (road && Math.hypot(road.x - playerPos.x, road.z - playerPos.z) > 60) {
        v.x = road.x;
        v.z = road.z;
        v.y = this.world.decks.of(road.road, road.x, road.z);
      } else if (!road && !col.hit) {
        v.x = rx;
        v.z = rz;
      }
      return;
    }

    const desiredYaw = Math.atan2(dx, dz);
    let diff = desiredYaw - v.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    v.yaw += THREE.MathUtils.clamp(diff, -2.9 * dt, 2.9 * dt);
    // Not through the villagers
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    const inTheWay = this.people.some((p) => {
      const on = (p.x - v.x) * s + (p.z - v.z) * c;
      return on > 0 && on < 11 && Math.abs((p.x - v.x) * c - (p.z - v.z) * s) < 1.7;
    });
    const chaseSpeed = inTheWay ? 4 : Math.min(v.spec.maxSpeed * 0.88, 17 + wantedLevel * 3.8);
    v.speed = THREE.MathUtils.lerp(v.speed, dist > 6 ? chaseSpeed : 8, dt * 3.5);

    const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
    const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    const col = this.world.resolveCircleCollision(nx, nz, v.spec.width * 0.72, this.aloft(v));
    v.x = col.x;
    v.z = col.z;
    if (col.hit) {
      v.yaw += (Math.random() > 0.5 ? 1 : -1) * 1.1;
      v.speed = -4;
      v.stuck += 0.6;
    } else v.stuck = Math.max(0, v.stuck - dt * 0.2);
  }
}
