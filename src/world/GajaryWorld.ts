import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ColliderBox, GajaryMapData, PoiData, RoadData, AreaData } from '../types';
import { ACCENTS, ACCENT_STEP } from '../textures';
import type { TextureBundle, WallStyle } from '../textures';
import type { Feast } from '../gameplay/Calendar';
import { LAND, Land, levelsOf, slopeOf } from './Land';
import { SatelliteGround } from './SatelliteGround';
import { HERO_BUILDING_IDS, OWN_FRONT_IDS, ownFrontOf, buildPhase2HeroLandmarks } from './HeroLandmarks';
import type { BarberPlan, BarPlan, HomePlan } from './Venues';
import { Addresses } from './Addresses';
import { MapIndex, MeshBucket, addBuilding, closestOnSegment, plateOf, pointInPolygon, wallBuckets, type HouseFront } from './Footprint';
import { buildBarriers, type AddWall } from './Fences';
import { addFucoRoofs, ownRoof } from './Fuco';
import { addSportovaRoofs, buildSportova, ownSaddle } from './Sportova';
import { StaticScene } from './StaticScene';
import { settings } from '../settings';
import { tr } from '../i18n';
import { Trees } from './Trees';
import { buildPhase1StreetDetails, cellOf } from './StreetDetails';
import { Kit } from './Kit';
import { buildSkatePark, PARK } from './SkatePark';
import type { Edge } from '../gameplay/skate/SkateRules';
import { buildBusStops } from './BusStops';
import { buildCemetery } from './Cemetery';
import { buildChurch, CHURCH } from './Church';
import { planBays, type Bay } from './StreetBays';
import { planShopfronts, type Mounted } from './Shopfronts';
import { churchFrame } from './ChurchInterior';
import { isSacristy } from './ChurchInterior';
import { buildStadium, useGround } from './Stadium';
import { buildGround } from './places/Ground';
import { buildSchoolGrounds } from './SchoolGrounds';
import { buildFair } from './Fair';
import { POST_OFFICE, TOWN_HALL, buildTownHall } from './TownHall';
import { hollow } from './Flat';
import { headroom, holesOf, within } from './places/Rooms';
import type { VenuePlan } from './places/Venue';
import { ENTERABLE, ENTERABLE_IDS, buildInteriors, type Belt, type Door, type Cellar, type Platform, type PubPlan, type Room } from './Interiors';
import type { ShopPlan } from './Shops';
import { buildRailings, buildPonds } from './Ponds';
import { beds, bottles, type Bed } from '../entities/Drunks';
import { buildRoadBlocks, planRoadBlocks, type RoadBlock } from './RoadBlocks';
import { ICE, RINKS, buildIce, onRink, type Rink } from './Ice';
import { CANAL_HALF, Lakes, WATER_LEVEL } from './Lakes';
import { buildAutocross, LAP, TRACK_WIDTH, trackRidges } from './Autocross';
import { holdInside } from './Bounds';
import { buildShootingRange, rangeRidges, type RangePlan } from './ShootingRange';
import { buildMorava, leveeRidges, leveeSkin, type Mooring } from './Morava';
import { Relief } from './Relief';
import { Paving } from './Paving';
import { waterMaterial, waterSheet } from './Water';
import { detailHouses } from './HouseDetails';
import { buildSeenHouses } from './SeenHouses';
import { buildSeenPlaces } from './SeenPlaces';
import { buildKindergarten, buildMonuments, buildPlayground, buildTrafficGround, decorateHouses, dressBenches, hangBells, plantBeds } from './Decorations';
import { TOWNS, townOf, type Link, type Town } from '../towns';
import type { ZonePlan } from '../towns/Town';
import { buildTramway } from './Tramway';
import { buildOverhead } from './Overhead';
import { groundTiles } from './GroundTiles';
import { Decks } from './Decks';
import { buildRailway } from './Railway';
import type { Bell } from '../gameplay/Doorbells';
import type { Gates } from './Gates';
import type { FenceMaterials, PlannedFence } from './PlotFences';
import { Skyline } from './Skyline';
import { Vineyards } from './Vineyards';
import { RegionStreamer, type SharedBuildingMaterials, type StreamedBuilding, type Slope } from './RegionStreamer';

/** POIs whose hero model already carries its own sign. */
/** How far the surface of a road lies over the ground or the bridge that carries it. */
const ROAD = 0.14;
const HERO_SIGNED_POIS = new Set([
  'COOP Jednota',
  'Kovian',
  'Slovenská pošta / Obecný úrad',
  'Pizzeria Kino',
  'DHZO Gajary',
  'Spoločenský dom', 'Fontána',
  'Zdravotné stredisko',
  'KOVIAN, s.r.o.',
  'FUČO Barber Studio',
]);

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Let the browser draw and answer to touches. */
const breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

export interface ServiceZone {
  id: string;
  kind: ZonePlan['kind'];
  name: string;
  en: string;
  x: number;
  z: number;
  radius: number;
  ring: THREE.Mesh;
}

export interface StuntRamp {
  x: number;
  z: number;
  yaw: number;
  length: number;
  width: number;
  height: number;
}

export interface CollectibleItem {
  id: number;
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
  label: string;
}

export class GajaryWorld {
  /** The children's streets in the garden of the kindergarten. */
  public trafficGround: GajaryMapData['trafficGround'];
  public readonly group = new THREE.Group();
  public readonly mapData: GajaryMapData;
  /** What is true of this place only. */
  public readonly town: Town;
  public readonly satellite: SatelliteGround;
  public readonly colliders: ColliderBox[] = [];
  public readonly serviceZones: ServiceZone[] = [];
  public readonly stuntRamps: StuntRamp[] = [];
  public readonly collectibles: CollectibleItem[] = [];
  /** Positions of the street lamp heads. */
  public readonly lamps: { x: number; y: number; z: number }[] = [];
  /** 0 by day, 1 at night: how brightly windows are lit. */
  public readonly windowGlow = { value: 0 };
  public readonly streetLampLights: THREE.MeshBasicMaterial;
  public readonly drivableRoads: RoadData[];

  private readonly colliderGrid = new Map<number, ColliderBox[]>();
  private readonly GRID_CELL = 12;
  private readonly textures: TextureBundle;
  public readonly index: MapIndex;
  /** The merged village, culled by distance. */
  public scenery!: StaticScene;
  /** Radius-based neighborhood streamer for regular buildings, house details and plot fences. */
  public streamer: RegionStreamer | null = null;
  private buildingMats: SharedBuildingMaterials | null = null;
  private streamedBuildings: StreamedBuilding[] = [];
  private roomHeadroom: (x: number, z: number) => number = () => 0;

  /** Rooms that can be walked into. */
  public readonly rooms: Room[] = [];
  /** Raised floors: the stage, its steps, the rows of the grandstand. */
  private readonly platforms: Platform[] = [];
  /** Where the signs of the shops with a glass front hang. */
  private fronted = new Map<PoiData, Mounted>();
  /** Places to park along the streets of a town. */
  public bays: Bay[] = [];
  /** Rooms below the ground: car parks of the shopping centres. */
  public cellars: Cellar[] = [];
  /** Moving staircases. */
  public belts: Belt[] = [];
  private readonly paving = new Paving();
  /** Embankment and humps of the race track; everything else is flat. */
  /** Bridges and their banks. */
  public readonly decks: Decks;
  private readonly hills: Relief;
  /** Hills of a place that has some; only the picture knows about them, see Land.ts. */
  public readonly land: Land | null;
  /** The far houses of a city. */
  private skyline: Skyline | null = null;
  private readonly slope: Slope | null;
  /** Where boats lie on the river. */
  public moorings: Mooring[] = [];
  /** Stands of the shooting range. */
  public range: RangePlan | null = null;
  /** Ponds one can swim and fish in. */
  public readonly lakes: Lakes;
  private readonly water = waterMaterial();
  private readonly riverWater: THREE.ShaderMaterial;
  /** Police barriers where roads leave the map. */
  public readonly roadBlocks: RoadBlock[];
  /** Where a road goes on into the next place. */
  public readonly exits: (RoadBlock & { link: Link })[];
  /** Places in the park where someone is sleeping. */
  public beds: Bed[] = [];
  private readonly fronts: HouseFront[] = [];
  /** Gates in the plot fences, which can be opened. */
  public gates!: Gates;
  /** Counter and table of the pub that can be entered. */
  public pub: PubPlan | null = null;
  public addresses!: Addresses;
  /** Counters where drinks are sold, and the house and the flat one can buy. */
  public bars: BarPlan[] = [];
  /** People and errands in the places of the other towns. */
  public venues: VenuePlan[] = [];
  public home: HomePlan | null = null;
  public flat: HomePlan | null = null;
  public barber: BarberPlan | null = null;
  /** Shops with shelves and a till. */
  public shops: ShopPlan[] = [];
  /** Doors of the houses one can enter. */
  public doors: Door[] = [];
  /** Doorbells beside front doors and on gate posts. */
  public readonly bells: Bell[] = [];
  /** Benches people have put in front of their houses. */
  public readonly houseBenches: { x: number; z: number; yaw: number }[] = [];

  constructor(mapData: GajaryMapData, textures: TextureBundle) {
    this.town = townOf(mapData.meta);
    if (this.town.pitch) useGround(this.town.pitch);
    this.mapData = mapData;
    this.addresses = new Addresses(mapData);
    this.textures = textures;
    this.index = new MapIndex(mapData);
    this.hills = new Relief([...(mapData.morava ? [...leveeRidges(mapData.morava), ...trackRidges()] : []), ...(mapData.range ? rangeRidges() : [])]);
    this.lakes = new Lakes(mapData, (x, z, beside) => this.index.nearestRoad(x, z, 12, () => true, beside) !== null);
    const { terrain } = mapData, rooms = new Set(Object.values(this.town.places?.rooms ?? {}).map((r) => r.b));
    this.land = terrain ? new Land(terrain, levelsOf(mapData, this.town, rooms, this.lakes), this.lakes.bridges.map((r) => ({ pts: r.pts, half: r.width / 2 })), [...new Set(this.lakes.waters.filter((w) => this.lakes.level(w)).map((w) => w.level === undefined ? terrain.river ?? NaN : w.level - terrain.low))]) : null;
    this.decks = new Decks(mapData, (x, z) => this.land?.at(x, z) ?? 0);
    this.slope = this.land ? slopeOf(this.land, this.index) : null;
    this.riverWater = this.land?.river ? waterMaterial(this.land.river) : this.water;
    this.drivableRoads = mapData.roads.filter((r) => r.drivable && r.pts.length >= 2);
    this.streetLampLights = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    const blocks = planRoadBlocks(mapData, this.town.links);
    this.roadBlocks = blocks.filter((b) => !b.link);
    this.exits = blocks.filter((b): b is RoadBlock & { link: Link } => b.link !== undefined);
    for (const b of blocks) b.y = this.decks.of(b.road, b.x, b.z);

    // Base procedural Záhorie ground plane (always present beneath satellite)
    // (subdivided and sunk a little: one huge quad loses depth precision and covers the thin layers above)
    const b = mapData.meta.bounds, [mx, mz] = this.town.home ? [150, -150] : [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
    const size = this.town.home ? 3400 : Math.ceil((Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 1500) / 100) * 100;
    const groundGeo = new THREE.PlaneGeometry(size, size, size / 100, size / 100);
    if (size !== 3400) groundGeo.attributes.uv.array.forEach((v, i, all) => (all[i] = (v * size) / 3400));
    // One more for each part outside the village; the seam lies between two rows of points
    const more = (mapData.meta.beyond ?? []).map((part) => {
      const west = part.minX < mapData.meta.bounds.minX, wide = west ? 150 - 1700 - (part.minX - 600) : part.maxX + 600 - (150 + 1700), far = part.maxZ - part.minZ + 1200;
      const plane = new THREE.PlaneGeometry(wide, far, Math.round(wide / 100), Math.round(far / 100)).translate((west ? -1 : 1) * (1700 + wide / 2), -((part.minZ + part.maxZ) / 2 + 150), 0);
      const uv = plane.attributes.uv, k = [wide / 3400, far / 3400];
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k[0], uv.getY(i) * k[1]);
      return plane;
    });
    if (more.length) groundGeo.copy(mergeGeometries([groundGeo, ...more], false));
    if (this.land) {
      const half = size / 2, sheet = this.land.sheet(mx - half, mx + half, mz - half, mz + half), { uv } = sheet.attributes;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * size) / 3400, (uv.getY(i) * size) / 3400);
      groundGeo.copy(sheet).rotateX(Math.PI / 2).translate(-mx, mz, 0);
    }
    const groundMat = new THREE.MeshLambertMaterial({ map: textures.grassBase });
    const tiles = this.land ? groundTiles(groundGeo, 'z', this.land.top) : [groundGeo];
    const lay = (mat: THREE.Material, y: number) => {
      const all = new THREE.Group();
      for (const g of tiles) {
        const m = new THREE.Mesh(g, mat);
        m.receiveShadow = true;
        all.add(m);
      }
      all.rotation.x = -Math.PI / 2;
      all.position.set(mx, y, mz);
      all.userData.live = true;
      this.group.add(all);
    };
    lay(groundMat, -0.25);

    // Fine speckle over the orthophoto, which only resolves ~0.4 m
    const speckle = new THREE.MeshLambertMaterial({ map: textures.groundSpeckle, transparent: true, depthWrite: false });
    if (this.land) for (const m of [groundMat, speckle]) m.defines = { ...m.defines, BARE_GROUND: '' };
    lay(speckle, 0.05);

    // Real ESRI satellite aerial imagery layer
    this.satellite = new SatelliteGround(mapData.meta, this.land);
    this.satellite.group.userData.live = true;
    this.group.add(this.satellite.group);

  }

  /** Build the village step by step; the page stays alive in between and can show how far it is.
   *  When `streamAt` is provided, heavy per-house buildings, details and plot fences are streamed in 240 m cells
   *  around the camera and evicted when far away instead of baking the whole town upfront. */
  public async build(progress: (share: number) => void, streamAt?: { x: number; z: number }): Promise<void> {
    const stream = streamAt !== undefined;
    let walks = new Set<string>();
    const fenceHolder: { value: { planned: PlannedFence[]; mats: FenceMaterials } | null } = { value: null };
    let isFree: (x: number, z: number, r: number) => boolean = () => false;
    let isPaved: (x: number, z: number) => boolean = () => false;
    const steps: (() => void)[] = [
      () => this.buildAreasAndWater(),
      () => this.buildRoads(),
      () => {
        this.fronted = planShopfronts(this.town, this.mapData, this.index);
        this.buildBuildings(stream);
      },
      () => {
        this.buildHeroLandmarks();
        if (this.town.home) this.group.add(buildPhase2HeroLandmarks(this.mapData, this.textures));
      },
      () => {
        const raised = (r: RoadData, x: number, z: number) => this.decks.of(r, x, z) > 0.3;
        this.bays = planBays(this.town, this.mapData, this.index, raised);
        const street = buildPhase1StreetDetails(this.town, this.mapData, this.textures, this.streetLampLights, this.index, this.addWall, this.lamps, stream, raised, this.bays);
        street.userData.level = 1;
        walks = street.userData.walks as Set<string>;
        this.gates = street.userData.gates as Gates;
        for (const [x, z] of street.userData.bells as [number, number][]) this.bells.push({ x, z, y: 1.7, gate: true });
        if (stream) fenceHolder.value = street.userData.plannedFences as { planned: PlannedFence[]; mats: FenceMaterials };
        this.group.add(street);
      },
      () => this.buildStreetFurnitureAndTrees(),
      () => {
        const hooks = this.buildPlaces(walks, stream);
        isFree = hooks.free;
        isPaved = hooks.isPaved;
      },
      () => {
        this.buildRiver();
        this.buildRange();
        if (this.town.home) this.buildPark();
        if (this.mapData.rails?.length) this.group.add(...buildRailway(this.mapData, this.town.rail?.station ?? this.town.name, this.addWall, this.platforms, this.lamps));
        if (this.mapData.trams) this.group.add(...buildTramway(this.mapData, this.mapData.trams, this.decks));
        if (this.decks.any) {
          const kit = new Kit();
          this.decks.build(kit, this.index, this.addWall, (x, z) => !this.index.buildingAt(x, z, 0.5) && this.index.nearestRoad(x, z, 14, () => true, 0.4) === null && !this.lakes.under(x, z), (x, z) => !!this.lakes.under(x, z));
          this.group.add(kit.build(0, true));
        }
        if (this.mapData.overhead) {
          const kit = new Kit();
          buildOverhead(this.mapData.overhead, kit, (x, z) => this.index.buildingAt(x, z) !== null, this.addWall, (x, z) => this.index.nearestRoad(x, z, 12, (r) => r.drivable, 0.3) !== null);
          this.group.add(kit.build(0, true));
        }
        const grass = new THREE.MeshLambertMaterial({ map: this.textures.grassBase, side: THREE.DoubleSide });
        const banks = this.hills.ridges.filter((r) => r.height > 1.2);
        if (banks.length) this.group.add(...leveeSkin(banks, grass));
      },
      () => {
        this.buildServiceZones();
        this.buildStuntRamps();
        this.buildCollectibles();
      },
    ];
    for (const [i, step] of steps.entries()) {
      step();
      progress(((i + 1) / steps.length) * 0.55);
      await breathe();
    }
    // Everything is in place: bake it into few meshes
    const built = new THREE.Group();
    for (const c of [...this.group.children]) built.add(c);
    this.paving.read(built);
    this.scenery = new StaticScene(this.slope);
    await this.scenery.bakeAll(built, async (share) => {
      progress(0.55 + share * 0.45);
      await breathe();
    });
    this.group.add(this.scenery.group, this.gates.group);
    if (this.mapData.areas.some((a) => a.rows !== undefined)) {
      this.vines = new Vineyards(this.mapData.areas, this.trees.leaves, (x, z) => this.hills.at(x, z), (x, z) => !this.index.buildingAt(x, z) && !this.index.nearestRoad(x, z, 2.6, () => true));
      this.group.add(this.vines.group);
      if (streamAt) this.vines.update(streamAt.x, streamAt.z);
    }
    const plannedFences = fenceHolder.value;
    if (stream && this.buildingMats && plannedFences) {
      this.streamer = new RegionStreamer(this.streamedBuildings, plannedFences.planned, {
        slope: this.slope,
        buildingMats: this.buildingMats,
        fenceMats: plannedFences.mats,
        occupied: (x, z, self) => { const o = this.index.buildingAt(x, z); return o !== null && o !== self; },
        besideAt: (x, z, self) => { const o = this.index.buildingAt(x, z); return o !== null && o !== self ? o.h : 0; },
        fenced: (x, z) => this.index.fenceNear(x, z, 0.35),
        roomAt: this.roomHeadroom,
        isFree,
        isPaved,
        onFirstLoad: (bells, benches) => {
          this.bells.push(...bells);
          this.houseBenches.push(...benches);
        },
      });
      if (this.town.city) {
        this.skyline = new Skyline(this.streamedBuildings.map((s) => s.shown), (this.mapData.beyond ?? []).map(([x, z, yaw, w, d, h, y]) => [x, z, yaw, w, d, h, y - (this.mapData.terrain?.low ?? y) - (this.land?.at(x, z) ?? 0)]));
        this.group.add(this.skyline.mesh);
      }
      this.streamedBuildings = [];
      this.group.add(this.streamer.group);
      this.streamer.update(streamAt.x, streamAt.z, settings.view, settings.detail, true);
    }
  }

  /** Harbour, cabins and embankment of the Morava, and the race track on the way there. */
  private buildRiver(): void {
    const { morava } = this.mapData;
    if (!morava) return;
    const kit = new Kit(), small = new Kit();
    this.moorings = buildMorava(morava, this.lakes, this.hills, kit, small, this.addWall, this.platforms, this.textures, this.group);
    buildAutocross(kit, small, this.addWall, this.textures, this.group);
    this.group.add(kit.build(1, true), small.build(2, true));
    const clay = new THREE.MeshLambertMaterial({ map: this.textures.gravel, color: 0xb98a5e, side: THREE.DoubleSide });
    clay.userData.bare = 0.6;
    for (const [i, w] of [TRACK_WIDTH + 4, TRACK_WIDTH].entries()) {
      const geo = this.drape(LAP.map((p) => [p.x, p.z]), w, 0.07 + i * 0.035);
      const mesh = new THREE.Mesh(geo, i ? clay : new THREE.MeshLambertMaterial({ map: this.textures.gravel, color: 0x8f8a5c, side: THREE.DoubleSide }));
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  /** The shooting range in the east. */
  private buildRange(): void {
    if (!this.mapData.range) return;
    const kit = new Kit(), small = new Kit();
    this.range = buildShootingRange(kit, small, this.addWall, this.platforms, this.rooms, this.group);
    this.group.add(kit.build(0, true), small.build(1, true));
  }

  /** Edges one can slide along on a board: those of the skate park and the benches of the municipality; low walls are found by `edgeAt`. */
  public readonly edges: Edge[] = [];

  private buildPark(): void {
    const kit = new Kit();
    this.edges.push(...buildSkatePark(kit, this.addWall, this.platforms, this.group, this.pavingHeight(PARK.x, PARK.z)));
    this.group.add(kit.build(1, true));
  }

  /** The edge within reach of the wheels: a pipe, the seat of a bench, or the top of a garden wall no higher than the hips. */
  public edgeAt(x: number, z: number, y: number, but?: Edge): Edge | null {
    let best: Edge | null = null, d = 0.75;
    const look = (e: Edge) => {
      if (y < e.y - 0.2 || y > e.y + 0.75 || (but && Math.hypot(e.ax - but.ax, e.az - but.az) + Math.hypot(e.bx - but.bx, e.bz - but.bz) < 0.05)) return;
      const dx = e.bx - e.ax, dz = e.bz - e.az, l = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - e.ax) * dx + (z - e.az) * dz) / l));
      const away = Math.hypot(e.ax + dx * t - x, e.az + dz * t - z);
      if (away < d) [best, d] = [e, away];
    };
    this.edges.forEach(look);
    for (const b of this.collidersNear(x, z, 0.8)) {
      if (b.kind !== 'fence' || b.wet || b.pts?.length !== 4 || b.top === undefined || b.top < 0.4 || b.top > 1.3) continue;
      const [p, q, r, s] = b.pts, e = { ax: (p[0] + s[0]) / 2, az: (p[1] + s[1]) / 2, bx: (q[0] + r[0]) / 2, bz: (q[1] + r[1]) / 2, y: b.top };
      if (Math.hypot(e.bx - e.ax, e.bz - e.az) > 1) look(e);
    }
    return best;
  }

  /** Height of the church tower over a place, 0 beside it. */
  public towerAt(x: number, z: number): number {
    const b = this.town.home ? this.mapData.buildings.find((q) => q.kind === 'church') : undefined;
    if (!b) return 0;
    const f = churchFrame(b), T = CHURCH.towerHalf, dx = x - f.x, dz = z - f.z, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
    return Math.abs(dx * c - dz * s) < T + 0.4 && Math.abs(dx * s + dz * c - (f.L - T)) < T + 0.4 ? CHURCH.top : 0;
  }

  /** A road that follows the ground over embankment and humps. */
  private drape(pts: [number, number][], width: number, y: number): THREE.BufferGeometry {
    const fine: [number, number][] = [];
    pts.forEach((p, i) => {
      if (!i) return void fine.push(p);
      const q = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 1.6));
      for (let k = 1; k <= n; k++) fine.push([q[0] + ((p[0] - q[0]) * k) / n, q[1] + ((p[1] - q[1]) * k) / n]);
    });
    // Three strips side by side, so that the middle does not sag over a crest
    const strips = [-1, 0, 1].map((s) => {
      const line = fine.map(([x, z], i): [number, number] => {
        const a = fine[Math.max(0, i - 1)], b = fine[Math.min(fine.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [x - ((b[1] - a[1]) / l) * s * (width / 3), z + ((b[0] - a[0]) / l) * s * (width / 3)];
      });
      return this.buildRibbonGeometry(line, width / 3 + 0.02, y)!;
    });
    const geo = mergeGeometries(strips, false), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, y + this.hills.at(pos.getX(i), pos.getZ(i)));
    geo.computeVertexNormals();
    const n = geo.attributes.normal;
    for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    return geo;
  }

  /** A road that leaves the ground for a bridge. */
  private overDeck(r: RoadData, y: number): THREE.BufferGeometry {
    const rows = this.decks.drape(r), geo = new THREE.BufferGeometry(), index: number[] = [];
    let far = 0;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(rows.flatMap((q) => [q.left[0], q.yl + y, q.left[1], q.right[0], q.yr + y, q.right[1]]), 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(rows.flatMap(() => [0, 1, 0, 0, 1, 0]), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(rows.flatMap((q, i) => {
      if (i) far += Math.hypot(q.left[0] - rows[i - 1].left[0], q.left[1] - rows[i - 1].left[1]);
      return [0, far / 8, 1, far / 8];
    }), 2));
    for (let i = 1; i < rows.length; i++) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    geo.setIndex(index);
    return geo;
  }

  private gridKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  private addCollider(box: ColliderBox): void {
    this.colliders.push(box);
    const minGX = Math.floor(box.minX / this.GRID_CELL);
    const maxGX = Math.floor(box.maxX / this.GRID_CELL);
    const minGZ = Math.floor(box.minZ / this.GRID_CELL);
    const maxGZ = Math.floor(box.maxZ / this.GRID_CELL);
    for (let gx = minGX; gx <= maxGX; gx++) {
      for (let gz = minGZ; gz <= maxGZ; gz++) {
        const k = gx * 65536 + gz;
        let arr = this.colliderGrid.get(k);
        if (!arr) {
          arr = [];
          this.colliderGrid.set(k, arr);
        }
        arr.push(box);
      }
    }
  }

  /** Thin solid strip between two points: fences and garden walls. */
  public addWall: AddWall = (x1, z1, x2, z2, thick, top, wet) => {
    const len = Math.hypot(x2 - x1, z2 - z1) || 1;
    const ox = (-(z2 - z1) / len) * (thick / 2);
    const oz = ((x2 - x1) / len) * (thick / 2);
    const pts: [number, number][] = [[x1 + ox, z1 + oz], [x2 + ox, z2 + oz], [x2 - ox, z2 - oz], [x1 - ox, z1 - oz]];
    const xs = pts.map((p) => p[0]);
    const zs = pts.map((p) => p[1]);
    const box: ColliderBox = {
      minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs),
      cx: (x1 + x2) / 2, cz: (z1 + z2) / 2, kind: 'fence', pts, top, wet,
    };
    this.addCollider(box);
    return box;
  };

  /** Every solid thing whose bounds come within `r` of a point. */
  public collidersNear(x: number, z: number, r: number): Set<ColliderBox> {
    const found = new Set<ColliderBox>();
    for (let gx = Math.floor((x - r) / this.GRID_CELL); gx <= Math.floor((x + r) / this.GRID_CELL); gx++) {
      for (let gz = Math.floor((z - r) / this.GRID_CELL); gz <= Math.floor((z + r) / this.GRID_CELL); gz++) {
        for (const b of this.colliderGrid.get(gx * 65536 + gz) ?? []) {
          if (!b.off && b.maxX >= x - r && b.minX <= x + r && b.maxZ >= z - r && b.minZ <= z + r) found.add(b);
        }
      }
    }
    return found;
  }

  private lookups = 0;

  /** `height` is how far off the ground the mover is: a jump clears garden fences. `water`: may walk into it, is in it already, or is a boat, which jetties stop. */
  public resolveCircleCollision(
    x: number,
    z: number,
    radius: number,
    height = 0,
    water: 'no' | 'enter' | 'in' | 'boat' = 'no'
  ): { x: number; z: number; hit: boolean; nx: number; nz: number } {
    let rx = x;
    let rz = z;
    let hit = false;
    let hitNx = 0;
    let hitNz = 0;

    const minGX = Math.floor((x - radius - 2) / this.GRID_CELL);
    const maxGX = Math.floor((x + radius + 2) / this.GRID_CELL);
    const minGZ = Math.floor((z - radius - 2) / this.GRID_CELL);
    const maxGZ = Math.floor((z + radius + 2) / this.GRID_CELL);

    // A wall lies in several cells; the mark keeps it from being looked at twice
    const mark = ++this.lookups, reach = radius + 2, aloft = this.decks.at(x, z, height) > 1.2;
    for (let gx = minGX; gx <= maxGX; gx++) {
      for (let gz = minGZ; gz <= maxGZ; gz++) {
        const list = this.colliderGrid.get(gx * 65536 + gz);
        if (!list) continue;
        for (const box of list) {
          // Most walls in the cell are nowhere near; two metres are left for being pushed around
          if (box.maxX < x - reach || box.minX > x + reach || box.maxZ < z - reach || box.minZ > z + reach || box.mark === mark) continue;
          box.mark = mark;
          if (box.off || box.holes?.some((h) => pointInPolygon(x, z, h))) continue;
          if (box.wet && (box.wet === 'boat' ? water !== 'boat' : water !== 'no' && (box.wet === 'shore' || water === 'in'))) continue;
          // On a bridge nothing matters that stands on the ground below, and the other way round
          if (box.base !== undefined ? box.base > height + 1.9 : aloft && !box.deck) continue;
          // The feet need not be above the top: the knees are drawn up
          if (box.top !== undefined && height > 0.5 && box.top <= height + 0.3) continue;
          // Kerbs and low steps stop wheels, not feet
          if (box.top !== undefined && box.top < 0.4 && radius < 0.6) continue;

          if (box.pts) {
            if (rx < box.minX - radius || rx > box.maxX + radius || rz < box.minZ - radius || rz > box.maxZ + radius) continue;
            // Plain numbers instead of closestOnSegment: this runs for every wall near everybody, every frame
            const pts = box.pts;
            let nearX = rx, nearZ = rz, best = Infinity;
            for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
              const ax = pts[j][0], az = pts[j][1], ex = pts[i][0] - ax, ez = pts[i][1] - az, l2 = ex * ex + ez * ez;
              let t = l2 > 1e-9 ? ((rx - ax) * ex + (rz - az) * ez) / l2 : 0;
              if (t < 0) t = 0;
              else if (t > 1) t = 1;
              const px = ax + ex * t, pz = az + ez * t, d2 = (rx - px) * (rx - px) + (rz - pz) * (rz - pz);
              if (d2 < best) {
                best = d2;
                nearX = px;
                nearZ = pz;
              }
            }
            const inside = pointInPolygon(rx, rz, pts);
            if (!inside && best >= radius * radius) continue;
            hit = true;
            const d = Math.sqrt(best);
            if (d > 1e-4) {
              const sign = inside ? -1 : 1;
              hitNx = (sign * (rx - nearX)) / d;
              hitNz = (sign * (rz - nearZ)) / d;
            }
            rx = nearX + hitNx * radius;
            rz = nearZ + hitNz * radius;
            continue;
          }

          const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
          const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));
          const dx = rx - closestX;
          const dz = rz - closestZ;
          const distSq = dx * dx + dz * dz;

          if (distSq < radius * radius) {
            hit = true;
            if (distSq > 1e-6) {
              const dist = Math.sqrt(distSq);
              const overlap = radius - dist;
              const nx = dx / dist;
              const nz = dz / dist;
              rx += nx * overlap;
              rz += nz * overlap;
              hitNx = nx;
              hitNz = nz;
            } else {
              // Inside box fallback: push out along shallowest axis
              const dl = Math.abs(rx - box.minX);
              const dr = Math.abs(box.maxX - rx);
              const dt = Math.abs(rz - box.minZ);
              const db = Math.abs(box.maxZ - rz);
              const m = Math.min(dl, dr, dt, db);
              if (m === dl) { rx = box.minX - radius; hitNx = -1; }
              else if (m === dr) { rx = box.maxX + radius; hitNx = 1; }
              else if (m === dt) { rz = box.minZ - radius; hitNz = -1; }
              else { rz = box.maxZ + radius; hitNz = 1; }
            }
          }
        }
      }
    }

    // World bounds soft fence
    const held = holdInside(this.mapData.meta, rx, rz);
    if ((held.x !== rx || held.z !== rz) && !this.cellarAt(x, z)) {
      hit = true;
      if (held.x !== rx) hitNx = Math.sign(held.x - rx);
      if (held.z !== rz) hitNz = Math.sign(held.z - rz);
      rx = held.x;
      rz = held.z;
    }

    return { x: rx, z: rz, hit, nx: hitNx, nz: hitNz };
  }

  /** Is there a bridge, a stage or another raised floor here? */
  public onDeck(x: number, z: number, y = 0): boolean {
    return this.decks.at(x, z, y) > 0.3 || this.platforms.some((p) => {
      const dx = x - p.x, dz = z - p.z, s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      return Math.abs(dx * c - dz * s) <= p.hw && Math.abs(dx * s + dz * c) <= p.hd;
    });
  }

  /** Top of the road, pavement or yard drawn here, or of the grass beside it. `y`: how high the one who asks is already, as a bridge may pass over this place. */
  public pavingHeight(x: number, z: number, y = 0): number {
    const deck = this.decks.at(x, z, y);
    if (deck > 0.3) return deck + ROAD;
    const up = this.hills.at(x, z), paved = this.paving.at(x, z);
    return up > 0 ? Math.max(paved, up + 0.08) : paved;
  }

  /** What carries wheels: the ground itself or the stunt ramp on it. */
  public groundUnder(x: number, z: number, y = 0): number {
    return Math.max(this.getRampHeight(x, z), this.hills.at(x, z), this.decks.at(x, z, y));
  }

  /** Where a boat with a hull of radius `r` ends up: off the banks, jetties and the ropes across the river. */
  public keepAfloat(x: number, z: number, r: number): { x: number; z: number; hit: boolean } {
    const a = this.lakes.afloat(x, z, r), b = this.resolveCircleCollision(a.x, a.z, r, 0, 'boat');
    return { x: b.x, z: b.z, hit: a.hit || b.hit };
  }

  /** Metres the ground itself rises above the plain: embankment, humps of the race track, bridge. */
  public hill(x: number, z: number, y = 0): number {
    return Math.max(this.hills.at(x, z), this.decks.at(x, z, y));
  }

  public getRampHeight(x: number, z: number): number {
    for (const r of this.stuntRamps) {
      const dx = x - r.x;
      const dz = z - r.z;
      const cos = Math.cos(-r.yaw);
      const sin = Math.sin(-r.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= r.width * 0.52 && Math.abs(lz) <= r.length * 0.5) {
        const t = (lz + r.length * 0.5) / r.length; // 0 at ramp start, 1 at lip
        return Math.max(0, t * r.height);
      }
    }
    return 0;
  }

  /** Height of the floor under someone's feet: ramps, steps, the stage, the rows of the stand. */
  public floorHeight(x: number, z: number, from = 0): number {
    let y = Math.max(this.getRampHeight(x, z), this.pavingHeight(x, z, from), this.icy(x, z) ? ICE : 0);
    for (const p of this.platforms) {
      const dx = x - p.x, dz = z - p.z;
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) > p.hw || Math.abs(lz) > p.hd) continue;
      let t = (p.hd - lz) / (2 * p.hd);
      if (p.steps) t = p.steps > 1 ? Math.min(p.steps - 1, Math.floor(t * p.steps)) / (p.steps - 1) : 1;
      const h = p.y0 + (p.y1 - p.y0) * t;
      if (!p.deck || h <= from + 0.75) y = Math.max(y, h);
    }
    return y;
  }

  /** Underside of the next floor above somebody who stands at `y`. */
  public under(x: number, z: number, y: number): number {
    let low = Infinity;
    for (const p of this.platforms) {
      if (!p.deck) continue;
      const dx = x - p.x, dz = z - p.z, s = Math.sin(p.yaw), c = Math.cos(p.yaw), lz = dx * s + dz * c;
      if (Math.abs(dx * c - dz * s) > p.hw || Math.abs(lz) > p.hd) continue;
      const h = p.y0 + ((p.y1 - p.y0) * (p.hd - lz)) / (2 * p.hd);
      if (h > y + 0.75) low = Math.min(low, h - 0.35);
    }
    return low;
  }

  /** Rinks of this place: those on the ponds, or a hall. */
  public get rinks(): readonly Rink[] {
    return this.town.rinks ?? RINKS;
  }

  /** Ice underfoot: a frozen pond, or the rink in a hall, whatever the season. */
  public icy(x: number, z: number): boolean {
    return this.lakes.icy(x, z) !== null || this.hallAt(x, z) !== null;
  }

  /** The rink in a hall whose ice reaches to within `margin` metres of this place. */
  public hallAt(x: number, z: number, margin = 0): Rink | null {
    return this.town.rinks?.find((r) => {
      const p = onRink(r, x, z);
      return r.indoor && Math.abs(p.along) < r.halfLength + margin && Math.abs(p.across) < r.halfWidth + margin;
    }) ?? null;
  }

  /** The room a point lies in, if that building can be entered. */
  public roomAt(x: number, z: number): Room | null {
    return this.rooms.find((r) => pointInPolygon(x, z, r.pts)) ?? null;
  }

  /** The underground car park a point lies in. */
  public cellarAt(x: number, z: number): Cellar | null {
    return this.cellars.find((c) => pointInPolygon(x, z, c.pts)) ?? null;
  }

  public toLatLon(x: number, z: number): { lat: number; lon: number } {
    const m = this.mapData.meta;
    return {
      lat: m.lat0 - z / m.metersPerDeg,
      lon: m.lon0 + x / (m.metersPerDeg * m.cosLat),
    };
  }

  public getNearestStreet(x: number, z: number): { street: string; zone: string } {
    const near = this.index.nearestRoad(x, z, 160, (r) => r.name !== '');
    const bestStreet = near ? near.road.name : tr(this.town.edge, `Edge of ${this.town.name}`);

    const room = this.roomAt(x, z);
    if (room) return { street: bestStreet, zone: tr(room.sk, room.en) };
    let nearestPoi = `${this.town.name} • Záhorie`;
    let bestPoiD = 120 * 120;
    for (const p of this.mapData.pois) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bestPoiD) {
        bestPoiD = d;
        nearestPoi = `${tr('Pri', 'Near')}: ${p.name}`;
      }
    }
    return { street: bestStreet, zone: nearestPoi };
  }

  private buildAreasAndWater(): void {
    // Canals and ponds share one sheet of water. The canals keep a band of darker grass on both banks.
    const bankMat = new THREE.MeshLambertMaterial({ color: 0x55603a, side: THREE.DoubleSide });
    const ponds = new THREE.Mesh(waterSheet(this.lakes.waters.filter((a) => this.lakes.still(a)), WATER_LEVEL), this.water);
    ponds.userData.live = true;
    ponds.matrixAutoUpdate = false;
    this.group.add(ponds);
    this.ponds = ponds;
    // What lies level has a sheet of its own; canals and wild water run with the ground
    const river = this.land?.river ?? 0, low = this.mapData.terrain?.low ?? 0;
    const broad = this.lakes.waters.filter((a) => !this.lakes.still(a) && this.lakes.level(a)), water = [waterSheet(this.lakes.waters.filter((a) => !this.lakes.still(a) && !this.lakes.level(a)), WATER_LEVEL)];
    const lift = (a: AreaData) => WATER_LEVEL + (a.level === undefined ? 0 : a.level - low - river);
    const flow = new THREE.Mesh(mergeGeometries([...new Set(broad.map(lift))].map((y) => waterSheet(broad.filter((a) => lift(a) === y), y)).concat(waterSheet([], 0)), false), this.riverWater);
    flow.userData.live = true;
    flow.matrixAutoUpdate = false;
    this.group.add(flow);
    for (const w of this.mapData.waterways) {
      if (this.lakes.broadly(w)) continue;
      const ribbon = this.buildRibbonGeometry(w.pts, 3.2, 0.08);
      const bank = this.buildRibbonGeometry(w.pts, 5.4, 0.05);
      if (!ribbon || !bank) continue;
      this.group.add(new THREE.Mesh(bank, bankMat));
      const flat = ribbon.toNonIndexed();
      flat.deleteAttribute('uv');
      flat.deleteAttribute('normal');
      water.push(flat);
    }
    // It bends with the ground, or boats sink into it on a slope
    const all = mergeGeometries(water, false), sheet = new THREE.Mesh(this.land?.cut(all, new THREE.Matrix4()) ?? all, this.water);
    sheet.userData.live = true;
    sheet.matrixAutoUpdate = false;
    this.group.add(sheet);

    // Real OSM parking lots
    if (this.mapData.parkings?.length) {
      const parkMat = new THREE.MeshLambertMaterial({ map: this.textures.paverGrey, side: THREE.DoubleSide });
      for (const pk of this.mapData.parkings) {
        if (pk.pts.length < 3) continue;
        const shape = new THREE.Shape();
        shape.moveTo(pk.pts[0][0], -pk.pts[0][1]);
        for (let i = 1; i < pk.pts.length; i++) shape.lineTo(pk.pts[i][0], -pk.pts[i][1]);
        shape.closePath();
        const geo = new THREE.ShapeGeometry(shape);
        geo.rotateX(-Math.PI / 2);
        const mesh = new THREE.Mesh(geo, parkMat);
        mesh.position.y = 0.088;
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }

    // Lines between single parking spaces: along both long sides of each
    if (this.mapData.stalls?.length) {
      const lines = this.mapData.stalls.flatMap((ring) => {
        const at = (i: number) => ring[i % 4], long = (i: number) => Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1]), first = long(0) > long(1) ? 0 : 1;
        return [first, first + 2].map((i) => {
          const [a, b] = [at(i), at(i + 1)];
          return new THREE.PlaneGeometry(0.1, long(i)).rotateX(-Math.PI / 2).rotateY(Math.atan2(b[0] - a[0], b[1] - a[1])).translate((a[0] + b[0]) / 2, 0.124, (a[1] + b[1]) / 2);
        });
      });
      const mesh = new THREE.Mesh(mergeGeometries(lines, false), new THREE.MeshLambertMaterial({ color: 0xe6e6e0 }));
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    // Forecourts, gravel lots and aprons: above the sidewalks, below the carriageways
    const surfaceLook = {
      asphalt: { map: this.textures.asphaltSide, color: 0xffffff, y: 0.112, scale: 0.22 },
      gravel: { map: this.textures.gravel, color: 0xffffff, y: 0.108, scale: 0.3 },
      concrete: { map: null, color: 0xc3beb2, y: 0.117, scale: 1 },
      paver: { map: this.textures.paverGrey, color: 0xe9e4da, y: 0.07, scale: 0.4 },
      grassPaver: { map: this.textures.paverGrey, color: 0xe6eed2, y: 0.11, scale: 0.5 },
      sand: { map: null, color: 0xd9c592, y: 0.075, scale: 1 },
    };
    for (const s of this.mapData.surfaces ?? []) {
      if (s.kind === 'open') continue;
      const look = surfaceLook[s.kind];
      const geo = new THREE.ShapeGeometry(new THREE.Shape(s.pts.map(([x, z]) => new THREE.Vector2(x, -z))));
      geo.rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * look.scale, uv.getY(i) * look.scale);
      const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: look.map, color: look.color, side: THREE.DoubleSide }));
      mesh.material.userData.bare = 0.4;
      mesh.position.y = look.y;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    // Walls, fences, hedges and gates. The churchyard wall is modelled on its own, with its gates.
    const barriers = (this.mapData.barriers ?? []).filter((b) => !this.town.home || b.kind === 'hedge' || b.pts.some(([x, z]) => Math.hypot(x, z) > 60));
    this.group.add(buildBarriers(barriers, this.addWall));

    for (const a of this.mapData.areas) {
      if (a.pts.length < 3) continue;

      if (a.kind === 'pitch_soccer') {
        if (this.town.home) {
          this.buildMuralWall();
          continue;
        }
        if (this.town.pitch && pointInPolygon(this.town.pitch.x, this.town.pitch.z, a.pts)) continue;
      }

      const shape = new THREE.Shape();
      shape.moveTo(a.pts[0][0], -a.pts[0][1]);
      for (let i = 1; i < a.pts.length; i++) {
        shape.lineTo(a.pts[i][0], -a.pts[i][1]);
      }
      shape.closePath();

      let color: number, y: number;
      if (a.kind === 'park' || a.kind === 'playground' || a.kind === 'pitch_soccer') {
        color = 0x4e8c42;
        y = 0.062;
      } else if (a.kind === 'pitch_tennis') {
        color = 0xb95838; // Clay tennis court behind ZŠ Gajary!
        y = 0.07;
      } else if (a.kind === 'industrial' && this.town.home) {
        color = 0x6b7075;
        y = 0.055;
      } else {
        continue; // Keep satellite imagery clean for huge farmland/forest polygons
      }

      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.78 })
      );
      mesh.position.y = y;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  private buildMuralWall(): void {
    // Na Riadku side as in the 7/2026 photo, north to south: painted end, blue gate, red stretch, GAJARANE mural.
    // The clubhouse and tribune are OSM buildings.
    for (const [z0, z1, look] of [
      [-612.2, -609.8, '#d8c3c3'],
      [-609.8, -606.6, '#3f6fb5'],
      [-606.6, -603.1, '#b9555a'],
      [-603.1, -597.3, this.muralTexture()],
    ] as const) {
      const painted = new THREE.MeshLambertMaterial(typeof look === 'string' ? { color: look } : { map: look });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(z1 - z0, 2.05, 0.1), painted);
      panel.position.set(-179.84, 1.03, (z0 + z1) / 2);
      panel.rotation.y = -Math.PI / 2;
      this.group.add(panel);
    }
  }

  /** Fat white letters with a blue outline on red. */
  private muralTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 362;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#b8474c';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#e9e6e2';
    ctx.fillRect(0, 262, c.width, 100);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    [...'GAJARANE'].forEach((ch, i) => {
      ctx.save();
      ctx.translate(74 + i * 125, 172 + (i % 2 ? 10 : -10));
      ctx.rotate((i % 3 - 1) * 0.07);
      ctx.font = '900 236px Impact, "Arial Black", sans-serif';
      for (const [style, w] of [['#1d2f63', 44], ['#5f8fd0', 24]] as const) {
        ctx.strokeStyle = style;
        ctx.lineWidth = w;
        ctx.strokeText(ch, 0, 0, 128);
      }
      ctx.fillStyle = '#f6f6f4';
      ctx.fillText(ch, 0, 0, 128);
      ctx.restore();
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildRibbonGeometry(
    pts: [number, number][],
    width: number,
    y: number
  ): THREE.BufferGeometry | null {
    if (pts.length < 2) return null;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const line = pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.05);
    if (line.length < 2) return null;
    const halfW = width * 0.5;
    let dist = 0;
    let vCount = 0;

    // One shared, mitred vertex pair per node keeps bends gap-free and of constant width.
    for (let i = 0; i < line.length; i++) {
      const dir = (a: [number, number], b: [number, number]) => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      };
      const din = i > 0 ? dir(line[i - 1], line[i]) : dir(line[0], line[1]);
      const dout = i < line.length - 1 ? dir(line[i], line[i + 1]) : din;
      let mx = -(din[1] + dout[1]);
      let mz = din[0] + dout[0];
      const ml = Math.hypot(mx, mz) || 1;
      mx /= ml;
      mz /= ml;
      const k = halfW / Math.max(0.5, mx * -din[1] + mz * din[0]);
      if (i > 0) dist += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      positions.push(line[i][0] + mx * k, y, line[i][1] + mz * k, line[i][0] - mx * k, y, line[i][1] - mz * k);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, dist / 8, 1, dist / 8);
      if (i > 0) indices.push(vCount - 2, vCount, vCount - 1, vCount - 1, vCount, vCount + 1);
      vCount += 2;
    }

    if (vCount === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  /** Rounded end so that ways meeting at an angle leave no notch in the junction. */
  private buildDisc(x: number, z: number, radius: number, y: number): THREE.BufferGeometry {
    const geo = new THREE.CircleGeometry(radius, 14);
    geo.rotateX(-Math.PI / 2);
    geo.translate(x, y, z);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.25 + uv.getX(i) * 0.5, uv.getY(i) * 0.6);
    return geo;
  }

  private buildRoads(): void {
    const asphaltGeos: THREE.BufferGeometry[] = [];
    const gravelGeos: THREE.BufferGeometry[] = [];
    const paverGeos: THREE.BufferGeometry[] = [];
    const concreteGeos: THREE.BufferGeometry[] = [];
    const grassGeos: THREE.BufferGeometry[] = [];

    this.mapData.roads.forEach((r, i) => {
      const walk = !r.drivable;
      const bucket = r.surface === 'grass' ? grassGeos
        : r.surface === 'concrete:plates' || r.surface === 'concrete' ? concreteGeos
        : r.surface === 'paving_stones' || r.surface === 'sett' ? paverGeos
        : r.surface === 'asphalt' ? asphaltGeos
        : ['gravel', 'unpaved', 'dirt', 'ground', 'fine_gravel'].includes(r.surface) || r.type === 'track' || r.type === 'path' ? gravelGeos
        : walk ? paverGeos : asphaltGeos;
      // Streets lie over service lanes over footpaths; the tiny per-way step prevents z-fighting.
      const y = (walk ? 0.1 : r.name ? 0.14 : 0.12) + (i % 9) * 0.0018;
      const hilly = !r.up && this.hills.under(r.pts), geo = r.up ? this.overDeck(r, y) : hilly ? this.drape(r.pts, r.width, y) : this.buildRibbonGeometry(r.pts, r.width, y);
      if (!geo) return;
      bucket.push(geo);
      if (hilly) return;
      if (r.drivable) {
        for (const [x, z] of [r.pts[0], r.pts[r.pts.length - 1]]) if (!r.up || this.decks.of(r, x, z) < 0.05) bucket.push(this.buildDisc(x, z, r.width / 2, y));
      }
    });

    // Snow is driven and trodden to slush: `bare` says how much of the road still shows
    const addMerged = (geos: THREE.BufferGeometry[], map: THREE.Texture, bare = 0.5) => {
      if (!geos.length) return;
      const mesh = new THREE.Mesh(
        mergeGeometries(geos, false),
        new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })
      );
      (mesh.material as THREE.Material).userData.bare = bare;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      geos.forEach((g) => g.dispose());
    };
    addMerged(paverGeos, this.textures.paverGrey);
    addMerged(gravelGeos, this.textures.gravel);
    addMerged(concreteGeos, this.textures.concretePlates);
    addMerged(grassGeos, this.textures.grassBase, 0.1);
    addMerged(asphaltGeos, this.textures.asphaltSide, 0.66);
  }

  private buildBuildings(stream: boolean): void {
    const t = this.textures;
    const mat = (map: THREE.Texture | null) =>
      new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide });
    const sharedMats: SharedBuildingMaterials = {
      walls: Object.fromEntries(Object.entries(t.walls).map(([k, w]) => [k, this.litWall(w, k === 'loggia')])) as SharedBuildingMaterials['walls'],
      plain: mat(t.wallPlain),
      roof: mat(t.roofTiles),
      flatRoof: mat(t.roofFelt),
      dark: mat(null),
    };
    this.buildingMats = sharedMats;

    const addressUV = new Map<string, [number, number, number, number]>();
    let addressTexture: THREE.CanvasTexture | null = null;
    if (!stream) {
      // Pack the real mapped house numbers into one texture and one mesh.
      const numbers = [...new Set(this.mapData.buildings.filter((b) => b.num).map(plateOf))].sort();
      const columns = 32;
      const cellW = 64;
      const cellH = 40;
      const canvas = document.createElement('canvas');
      canvas.width = columns * cellW;
      canvas.height = Math.max(1, Math.ceil(numbers.length / columns)) * cellH;
      const ctx = canvas.getContext('2d')!;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const [i, plate] of numbers.entries()) {
        const [num, reg] = plate.split('/');
        const x = (i % columns) * cellW;
        const y = Math.floor(i / columns) * cellH;
        ctx.fillStyle = '#e9e9df';
        ctx.fillRect(x, y, cellW, cellH);
        ctx.fillStyle = '#254768';
        ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${reg ? 25 : 28}px Arial, sans-serif`;
        ctx.fillText(num, x + cellW / 2, y + cellH / 2 + (reg ? -5 : 1), cellW - 8);
        // The number of the register small underneath
        ctx.font = 'bold 10px Arial, sans-serif';
        if (reg) ctx.fillText(reg, x + cellW / 2, y + cellH - 8, cellW - 8);
        addressUV.set(plate, [(x + 1) / canvas.width, 1 - (y + cellH - 1) / canvas.height, (x + cellW - 1) / canvas.width, 1 - (y + 1) / canvas.height]);
      }
      addressTexture = new THREE.CanvasTexture(canvas);
      addressTexture.colorSpace = THREE.SRGBColorSpace;
      addressTexture.anisotropy = 4;
    }

    const buckets = {
      walls: wallBuckets(),
      plain: new MeshBucket(),
      roof: new MeshBucket(),
      flatRoof: new MeshBucket(),
      dark: new MeshBucket(),
      addresses: new MeshBucket(),
      addressUV,
      fronts: this.fronts,
    };

    const landmarks = new Kit(), rooms = holesOf(this.town.places, this.mapData.buildings), high = headroom(this.town.places, this.mapData.buildings);
    this.roomHeadroom = high;
    for (const b of this.mapData.buildings) {
      if (isSacristy(b)) continue;
      const xs = b.pts.map((p) => p[0]);
      const zs = b.pts.map((p) => p[1]);
      // Buildings with rooms get solid walls with doorways instead of a solid block
      const open = ENTERABLE_IDS.has(b.id) || this.town.places?.open.has(b.id) === true;
      if (!open) this.addCollider({
        minX: Math.min(...xs),
        maxX: Math.max(...xs),
        minZ: Math.min(...zs),
        maxZ: Math.max(...zs),
        cx: b.cx,
        cz: b.cz,
        kind: b.kind,
        pts: b.pts,
        holes: hollow(b) ?? within(rooms, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)),
      });

      const own = this.town.landmarks[b.id];
      if (own) {
        own(b, landmarks);
        continue;
      }
      if (b.kind === 'church' && this.town.home) {
        this.group.add(buildChurch(b, this.mapData.buildings.filter((q) => q.kind === 'bastion'), this.textures, this.index, this.addWall, this.platforms));
        continue;
      }
      if (b.kind === 'bastion' || HERO_BUILDING_IDS.has(b.id) || b.id === ENTERABLE.stand || b.id === ENTERABLE.shed || this.town.places?.bare?.has(b.id)) continue;

      // On corner plots the recorded address identifies the street-facing facade.
      const front = (b.street ? this.index.nearestRoad(b.cx, b.cz, 60, (r) => r.drivable && r.name === b.street) : null)
        ?? this.index.nearestRoad(b.cx, b.cz, 60, (r) => r.drivable && r.name !== '');
      const skin = this.town.places?.skins?.[b.id];
      const shown = !skin && !within(rooms, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)) ? b
        : { ...b, door: 0 as const, ...(skin?.wall === undefined ? {} : { wall: hex(skin.wall) }), ...(skin?.roof === undefined ? {} : { roofColor: hex(skin.roof) }), ...(skin?.blank ? { blank: 'all' as const } : {}) };
      const ownFront = OWN_FRONT_IDS.has(b.id);
      const modelled = ownFront ? ownFrontOf(this.mapData, b) : null;
      const ownRoofFlag = ownRoof(b.id) || ownSaddle(b.id);
      if (stream) {
        this.streamedBuildings.push({ b, shown, front, ownFront, open, modelled, ownRoof: ownRoofFlag });
      } else {
        addBuilding(shown, front, buckets, (x, z) => { const o = this.index.buildingAt(x, z); return o !== null && o !== b; }, ownFront, open,
          modelled, (x, z) => this.index.fenceNear(x, z, 0.35), ownRoofFlag, high);
      }
    }
    this.group.add(landmarks.build(0, true));
    addFucoRoofs(this.mapData, buckets);
    addSportovaRoofs(this.mapData, buckets);

    for (const mesh of [
      ...(Object.keys(buckets.walls) as WallStyle[]).map((k) => buckets.walls[k].build(sharedMats.walls[k])),
      buckets.plain.build(sharedMats.plain),
      buckets.roof.build(sharedMats.roof),
      buckets.flatRoof.build(sharedMats.flatRoof),
      buckets.dark.build(sharedMats.dark),
      addressTexture ? buckets.addresses.build(mat(addressTexture)) : null,
    ]) {
      if (mesh) this.group.add(mesh);
    }
  }

  /** Wall whose windows light up after dark, each on its own: every bay has a different integer U. */
  private litWall(tex: { map: THREE.Texture; glow: THREE.Texture }, accents = false): THREE.MeshLambertMaterial {
    const mat = new THREE.MeshLambertMaterial({ map: tex.map, vertexColors: true, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex.glow });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, LAND);
      sh.uniforms.windowGlow = this.windowGlow;
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', 'uniform float windowGlow;\nvoid main() {')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float bay = fract(sin(floor(vEmissiveMapUv.x) * 12.9898) * 43758.5453);
          totalEmissiveRadiance *= windowGlow * step(0.62, bay) * (0.45 + 0.75 * fract(bay * 17.0));`
        );
      if (!accents) return;
      // Balconies in the colour of their block: where the parapet is in the picture, see `loggia` in textures.ts
      sh.uniforms.accents = { value: ACCENTS.map((c) => new THREE.Color(c)) };
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', `uniform vec3 accents[${ACCENTS.length}];\nvoid main() {`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          int accent = int(floor(vMapUv.x / ${ACCENT_STEP}.0 + 0.0001));
          vec2 bayAt = vec2(fract(vMapUv.x) * 768.0, fract(1.0 - vMapUv.y) * 256.0);
          if (accent > 0 && bayAt.x > 264.0 && bayAt.x < 492.0 && bayAt.y > 142.0 && bayAt.y < 246.0) diffuseColor.rgb = accents[accent] * sampledDiffuseColor.g * 1.5;`
        );
    };
    mat.customProgramCacheKey = () => (accents ? 'lit-wall-accents' : 'lit-wall');
    return mat;
  }

  /** Point on the street-side wall of the building a POI belongs to. */
  private signMount(p: PoiData): { x: number; z: number; yaw: number; h: number } | null {
    let best: { d: number; x: number; z: number; yaw: number; h: number } | null = null;
    const road = this.index.nearestRoad(p.x, p.z, 80, (r) => r.drivable);
    for (const b of this.mapData.buildings) {
      if (Math.abs(b.cx - p.x) > 45 || Math.abs(b.cz - p.z) > 45 || b.kind === 'bastion' || Math.hypot(b.cx - p.x, b.cz - p.z) > 45) continue;
      const own = pointInPolygon(p.x, p.z, b.pts);
      for (let i = 0; i < b.pts.length; i++) {
        const [x1, z1] = b.pts[i];
        const [x2, z2] = b.pts[(i + 1) % b.pts.length];
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len < 3) continue;
        const mx = (x1 + x2) / 2;
        const mz = (z1 + z2) / 2;
        let nx = -(z2 - z1) / len;
        let nz = (x2 - x1) / len;
        if (pointInPolygon(mx + nx * 0.2, mz + nz * 0.2, b.pts)) { nx = -nx; nz = -nz; }
        if (road && nx * (road.x - mx) + nz * (road.z - mz) <= 0) continue;
        const reach = own ? (road ? Math.hypot(road.x - mx, road.z - mz) * 0.1 : 0) : closestOnSegment(p.x, p.z, [x1, z1], [x2, z2]).d;
        if (reach > 14 || (best && reach >= best.d)) continue;
        best = { d: reach, x: mx + nx * 0.18, z: mz + nz * 0.18, yaw: Math.atan2(nx, nz), h: b.h };
      }
    }
    return best;
  }

  private buildHeroLandmarks(): void {
    // 1. Place crisp Slovak signs & authentic 3D props at every real Gajary POI
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x64748b });

    const signStyles: Record<string, { bg: string; fg: string; border: string; sub: string }> = {
      shop: { bg: '#c82829', fg: '#ffffff', border: '#f4f4f0', sub: this.town.home ? 'POTRAVINY GAJARY' : 'PREDAJŇA' },
      restaurant: { bg: '#1d1e20', fg: '#ffffff', border: '#c82829', sub: this.town.home ? 'REŠTAURÁCIA / PIZZA' : 'REŠTAURÁCIA' },
      pub: { bg: '#6e2b2a', fg: '#f2efe9', border: '#d4b483', sub: 'HOSTINEC • PIVO' },
      cafe: { bg: '#4c1d95', fg: '#f5f3ff', border: '#c4b5fd', sub: 'KAVIAREŇ' },
      car_repair: { bg: '#1d4ed8', fg: '#ffffff', border: '#38bdf8', sub: this.town.home ? 'AUTOSERVIS • PAY N SPRAY' : 'AUTOSERVIS' },
      post_office: { bg: '#f2c229', fg: '#1a1a1a', border: '#1d4ed8', sub: this.town.home ? 'OBECNÝ ÚRAD • POŠTA 67' : 'SLOVENSKÁ POŠTA' },
      fire_station: { bg: '#dc2626', fg: '#ffffff', border: '#fef08a', sub: 'HASIČSKÁ ZBROJNICA' },
      school: { bg: '#0f766e', fg: '#ffffff', border: '#99f6e4', sub: 'ZÁKLADNÁ ŠKOLA' },
      community: { bg: '#e6dec1', fg: '#2b2d2f', border: '#b6a868', sub: this.town.home ? 'KULTÚRNY DOM GAJARY' : 'KULTÚRNY DOM' },
      clinic: { bg: '#059669', fg: '#ffffff', border: '#ffffff', sub: this.town.home ? 'ZDRAVIE • MEDKIT' : 'ZDRAVIE' },
    };

    for (const p of this.mapData.pois) {
      if (p.kind === 'alzabox' || p.kind === 'zbox') {
        this.buildParcelLocker(p);
        continue;
      }
      if (p.kind === 'bunker') {
        this.buildWw2Bunker(p);
        continue;
      }
      if (p.kind === 'wayside_cross' || p.kind === 'memorial') {
        this.buildMemorial(p);
        continue;
      }

      const style = signStyles[p.kind];
      if (!style || HERO_SIGNED_POIS.has(p.name) || this.town.places?.signed?.has(p.name) || this.town.zones.some((q) => q.kind === 'fuel' && Math.hypot(q.x - p.x, q.z - p.z) < 25)) continue;

      const tex = this.textures.createSignTexture(p.name, style.sub, style.bg, style.fg, style.border, this.mapData.pois.length > 250 ? 0.5 : 1);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 1.55, 0.2),
        new THREE.MeshLambertMaterial({ map: tex })
      );
      const front = this.fronted.get(p), at = front ? null : this.signMount(p);
      if (front) {
        // In the band over the window
        board.scale.set(0.5, 0.36, 0.5);
        board.position.set(front.x, front.y - 0.26, front.z);
        board.rotation.y = front.yaw;
      } else if (at) {
        const k = Math.min(0.62, (at.h * 0.3) / 1.55);
        board.scale.set(k, k, 1);
        board.position.set(at.x, at.h - 0.95 * k, at.z);
        board.rotation.y = at.yaw;
      } else {
        board.scale.set(0.5, 0.5, 1);
        board.position.set(p.x, 2.6, p.z);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), poleMat);
        pole.position.set(p.x, 1.2, p.z);
        this.group.add(pole);
      }
      this.group.add(board);
    }

    // 2. Official Slovak White Village Welcome Signs ("GAJARY") + Green Municipal Coat-of-Arms Shield (real Street View!)
    const welcomeSpots = (this.mapData.cityLimits ?? []).map(([x, z]) => {
      const road = this.index.nearestRoad(x, z, 30, (r) => r.drivable);
      // Stand on the right-hand verge and face traffic arriving from outside the village.
      const [cx, cz] = this.town.home ? [0, 0] : [this.town.spawns[0].x, this.town.spawns[0].z], len = Math.hypot(x - cx, z - cz);
      const ox = (x - cx) / len;
      const oz = (z - cz) / len;
      const near = road ? this.index.nearestRoad(x + ox * 12, z + oz * 12, 30, (r) => r.id === road.road.id) : null;
      const dx = near && road ? near.x - road.x : ox;
      const dz = near && road ? near.z - road.z : oz;
      const l = Math.hypot(dx, dz) || 1;
      const side = (road?.road.width ?? 6) / 2 + 2.4;
      return { x: (road?.x ?? x) + (dz / l) * side, z: (road?.z ?? z) - (dx / l) * side, rot: Math.atan2(dx, dz) };
    });
    const welcomeTex = this.textures.createSignTexture(this.town.name.toUpperCase(), '', '#ffffff', '#1a1a1a', '#1a1a1a');
    const shieldTex = this.textures.createSignTexture('ERB', this.town.board, '#2b6a3e', '#f4f2ec', '#c9a449');
    for (const ws of welcomeSpots) {
      const g = new THREE.Group();
      g.position.set(ws.x, 0, ws.z);
      g.rotation.y = ws.rot;
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 6), poleMat);
      p1.position.set(-1.3, 1.7, 0);
      const p2 = p1.clone();
      p2.position.x = 1.3;
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 1.05, 0.12),
        new THREE.MeshLambertMaterial({ map: welcomeTex })
      );
      plate.position.set(0, 3.05, 0);
      const shield = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.15, 0.12),
        new THREE.MeshLambertMaterial({ map: shieldTex })
      );
      shield.position.set(0, 1.85, 0);
      g.add(p1, p2, plate, shield);
      this.group.add(g);
    }
  }

  private buildParcelLocker(p: PoiData): void {
    const isAlza = p.kind === 'alzabox';
    const len = p.yaw === undefined ? 3.2 : 2.8;
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    const road = this.index.nearestRoad(p.x, p.z, 40, (r) => r.drivable);
    g.rotation.y = p.yaw ?? (road ? Math.atan2(road.x - p.x, road.z - p.z) : 0);
    const part = (w: number, h: number, d: number, x: number, y: number, z: number, look: THREE.MeshLambertMaterialParameters) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial(look));
      m.position.set(x, y, z);
      m.castShadow = true;
      g.add(m);
    };
    if (isAlza) {
      part(len, 2.15, 0.8, 0, 1.12, 0, { color: 0xf1f1ee });
      for (let i = 0; i < 5; i++) part(len / 5 - 0.05, 1.45, 0.02, (i - 2) * (len / 5), 0.9, 0.4, { color: 0x58a82e });
      part(1.6, 0.4, 0.02, 0, 1.92, 0.41, { map: this.textures.createSignTexture('ALZABOX', `24/7 ${this.town.name.toUpperCase()}`, '#15803d', '#ffffff', '#a3e635') });
    } else {
      // White cabinet with grey door joints and a small red logo in the top corner
      part(len, 2.15, 0.7, 0, 1.12, 0, { color: 0xf1f1ee });
      for (let i = 1; i < 6; i++) part(0.02, 1.95, 0.02, (i / 6 - 0.5) * len, 1.12, 0.35, { color: 0xb9bcbd });
      for (let i = 1; i < 6; i++) part(len - 0.1, 0.02, 0.02, 0, 0.14 + i * 0.33, 0.35, { color: 0xb9bcbd });
      part(0.42, 0.34, 0.02, 0.27 - len / 2, 1.96, 0.365, { map: this.textures.createSignTexture('Z-BOX', '', '#c4202c', '#ffffff', '#c4202c') });
    }
    this.group.add(g);
  }

  /** Bus stops, cemetery, football ground, rooms, playground and everything that decorates the village. */
  private buildPlaces(walks: Set<string>, stream: boolean): { free: (x: number, z: number, r: number) => boolean; isPaved: (x: number, z: number) => boolean } {
    const { mapData: map, index, addWall } = this;
    const inside = buildInteriors(map, addWall, this.lamps, this.town.places, (x, z) => this.decks.at(x, z, 1e3));
    this.venues = inside.venues;
    this.cellars = inside.cellars;
    this.belts = inside.belts;
    this.rooms.push(...inside.rooms);
    this.pub = inside.pub;
    this.shops = inside.shops;
    this.bars = inside.bars;
    this.home = inside.home;
    this.flat = inside.flat;
    this.barber = inside.barber;
    this.doors = inside.doors;
    this.group.add(inside.signs);
    this.platforms.push(...inside.platforms);
    for (const { kit, near } of inside.kits) this.group.add(kit.build(near ? 1 : 0, !near));

    const small = new Kit();
    if (this.town.home) this.buildHome(small);
    if (this.town.pitch) {
      const ground = new Kit();
      this.group.add(buildGround(this.town.pitch, ground, addWall, this.town.track), ground.build(1, true));
    }
    this.group.add(buildBusStops(map.busStops, index, small, addWall, map.lines && { town: this.town.name, lines: map.lines }));
    if (map.graves) buildCemetery(map.graves, small, addWall);
    if (this.town.home) {
      buildMonuments(map, small, addWall);
      buildPlayground(small, addWall);
      buildKindergarten(small, addWall);
    }
    buildTrafficGround(map, small);
    this.trafficGround = map.trafficGround;
    plantBeds(map, small);

    const paved = [...(map.surfaces ?? []), ...(map.parkings ?? []), ...(map.beds ?? [])];
    const free = (x: number, z: number, r: number): boolean =>
      !this.resolveCircleCollision(x, z, r).hit
      && index.nearestRoad(x, z, 12, () => true, r + 0.05) === null
      && !walks.has(cellOf(x, z))
      && !paved.some((s) => pointInPolygon(x, z, s.pts));
    const isPaved = (x: number, z: number): boolean => walks.has(cellOf(x, z)) || index.nearestRoad(x, z, 8, () => true, 0) !== null;
    if (!stream) {
      this.houseBenches.push(...decorateHouses(this.fronts, small, free));
      this.bells.push(...hangBells(this.fronts, small));
      detailHouses(this.fronts, map.buildings, small, isPaved);
    }
    dressBenches(map, index, small, free);
    const places = new Kit();
    buildPonds(map, places, small, addWall, this.platforms, this.lakes.bridges);
    buildRailings(this.lakes, small, addWall);
    this.closeCanals();
    if (this.town.home) this.beds = beds(map, index);
    bottles(small, this.beds);
    const warning = new THREE.MeshLambertMaterial({ map: this.textures.createSignTexture('STOP — POLÍCIA', 'CESTA UZAVRETÁ', '#f4f3ee', '#b3202c', '#cf2230') });
    buildRoadBlocks(this.roadBlocks, places, small, addWall, (x, z, y, yaw) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.62), warning);
      m.position.set(x, y, z);
      m.rotation.y = yaw;
      m.userData.level = 1;
      this.group.add(m);
    }, (b) => b.y || this.hills.at(b.x, b.z));
    for (const e of this.exits) this.buildExit(e, small);
    if (this.town.home) buildSeenHouses(map, places, small, index, addWall);
    if (this.town.home) buildSportova(map, places, small, this.group, addWall);
    if (this.town.home) buildSeenPlaces(map, places, small, this.textures, index, addWall, this.group);
    this.group.add(places.build(1), small.build(2, true));
    return { free, isPaved };
  }

  /** Football ground, school, fair and the municipal office of Gajary. */
  private buildHome(small: Kit): void {
    const { mapData: map, addWall } = this;
    const ground = new Kit();
    this.group.add(buildStadium(ground, addWall, this.platforms, this.lamps));
    this.group.add(ground.build(1, true));

    const school = new Kit(), details = new Kit();
    buildSchoolGrounds(school, details, addWall, this.group);
    this.group.add(school.build(1, true), details.build(2, true));

    const fair = new Kit();
    buildFair(fair, addWall, this.platforms, this.lamps, this.textures, this.group);
    this.group.add(fair.build(0, true));

    const office = map.buildings.find((b) => b.id === TOWN_HALL);
    if (office) {
      const front = new Kit();
      buildTownHall(office, map.buildings.find((b) => b.id === POST_OFFICE), front, small, addWall);
      this.group.add(front.build(0, true));
    }
  }

  /** The banks of the canals hold villagers, animals and traffic back, like those of the ponds. The player may walk, or drive, into the water. */
  private closeCanals(): void {
    for (const [a, b] of this.lakes.canals) {
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      for (const s of [-1, 1]) {
        const ox = ((s * (b[1] - a[1])) / len) * CANAL_HALF, oz = ((-s * (b[0] - a[0])) / len) * CANAL_HALF;
        let from: number | null = null;
        const at = (k: number): [number, number] => [a[0] + ((b[0] - a[0]) * k) / n + ox, a[1] + ((b[1] - a[1]) * k) / n + oz];
        for (let k = 0; k <= n; k++) {
          const free = k < n && this.index.nearestRoad(...at(k + 0.5), 12, () => true, 0.2) === null && !this.lakes.under(...at(k + 0.5));
          if (free) from ??= k;
          else if (from !== null) {
            this.addWall(...at(from), ...at(k), 0.2, 3, 'shore');
            from = null;
          }
        }
      }
    }
  }

  /** Things that only the street photos show. */
  private buildProps(): void {
    for (const [x, z, yaw, kind] of this.mapData.props ?? []) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = yaw;
      const part = (w: number, h: number, d: number, px: number, y: number, pz: number, color: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
        m.position.set(px, y, pz);
        m.castShadow = true;
        g.add(m);
      };
      if (kind === 'pricePillar') {
        part(1.2, 0.12, 0.6, 0, 0.06, 0, 0xb4afa5);
        part(0.95, 2.5, 0.22, 0, 1.37, 0, 0x9a9d9d);
        part(0.74, 1.05, 0.02, 0, 0.95, 0.12, 0xf4f4f2);
        part(0.74, 0.98, 0.02, 0, 1.98, 0.12, 0xd2232f);
      } else if (kind === 'greenCabinet') {
        part(3.1, 2.1, 0.8, 0, 1.1, 0, 0xf1f1ee);
        for (const o of [-1, 0, 1]) part(0.85, 0.6, 0.02, o, 1.6, 0.41, 0x6cc024);
      }
      this.group.add(g);
    }
  }

  private buildWw2Bunker(p: PoiData): void {
    // Authentic Czechoslovak pre-war concrete pillbox bunker LO vz. 37 ("řopík")!
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    const mat = new THREE.MeshLambertMaterial({ map: this.textures.bunkerConcrete });
    const main = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.9, 5.2), mat);
    main.position.y = 1.45;
    main.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 5.6), mat);
    roof.position.y = 3.1;
    const slitMat = new THREE.MeshBasicMaterial({ color: 0x0b0f14 });
    const slit1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.3), slitMat);
    slit1.position.set(-1.6, 1.85, 2.55);
    const slit2 = slit1.clone();
    slit2.position.x = 1.6;
    const signTex = this.textures.createSignTexture(p.name, 'ČS OPEVNENIE 1938', '#3f3f46', '#fde047', '#a1a1aa');
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.25),
      new THREE.MeshLambertMaterial({ map: signTex, side: THREE.DoubleSide })
    );
    sign.position.set(0, 4.4, 0);
    g.add(main, roof, slit1, slit2, sign);
    this.group.add(g);

    this.addCollider({
      minX: p.x - 3.6,
      maxX: p.x + 3.6,
      minZ: p.z - 2.8,
      maxZ: p.z + 2.8,
      cx: p.x,
      cz: p.z,
      kind: 'bunker',
    });
  }

  private buildMemorial(p: PoiData): void {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    const stone = new THREE.MeshLambertMaterial({ color: 0xd6d3d1 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 1.6), stone);
    base.position.y = 0.4;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.4, 0.7), stone);
    pillar.position.y = 2.0;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 0.25), stone);
    cross.position.y = 2.85;
    g.add(base, pillar, cross);
    this.group.add(g);
  }

  /** Crowns seen from the air reach over the walls; in a house one can enter they would hang in the rooms, so they are cut back there. */
  private treesOutsideRooms(): NonNullable<GajaryMapData['trees']> {
    const inside = new Set(Object.values(this.town.places?.rooms ?? {}).map((r) => r.b));
    const houses = this.mapData.buildings.filter((b) => ENTERABLE_IDS.has(b.id) || inside.has(b.id));
    return (this.mapData.trees ?? []).flatMap((tree) => {
      const [x, z, r, kind, h] = tree;
      let room = Infinity;
      for (const b of houses) {
        if (Math.hypot(b.cx - x, b.cz - z) > 60) continue;
        if (pointInPolygon(x, z, b.pts)) return [];
        b.pts.forEach((p, i) => (room = Math.min(room, closestOnSegment(x, z, p, b.pts[(i + 1) % b.pts.length]).d)));
      }
      // Crowns are drawn up to 1.15 times as wide, and lumpy
      const free = room / 1.35;
      if (free >= r) return [tree];
      return free < 0.7 ? [] : [[x, z, free, kind, h] as typeof tree];
    });
  }

  private readonly trees = new Trees();
  private vines: Vineyards | null = null;

  public setSeason(season: Feast['season']): void {
    this.trees.setSeason(season);
    this.freeze(season === 'winter');
  }

  private ponds: THREE.Mesh | null = null;
  private ice: THREE.Group | null = null;

  /** In winter the ponds carry people, and cars as well. The ice is built the first time it is needed. */
  private freeze(on: boolean): void {
    if (on === this.lakes.frozen || !this.ponds) return;
    this.lakes.frozen = on;
    this.ponds.visible = !on;
    if (on && !this.ice) this.group.add((this.ice = buildIce(this.lakes)));
    if (this.ice) this.ice.visible = on;
  }

  private buildStreetFurnitureAndTrees(): void {
    this.buildProps();
    // 1. Real benches around church park & Spoločenský dom
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x7a5636 });
    const legMat = new THREE.MeshLambertMaterial({ color: 0x3a3d40 });
    for (const [bx, bz] of this.mapData.benches) {
      const bench = new THREE.Group();
      bench.position.set(bx, 0, bz);
      const path = this.index.nearestRoad(bx, bz, 25, () => true);
      if (path) bench.rotation.y = Math.atan2(path.x - bx, path.z - bz);
      const part = (w: number, h: number, d: number, y: number, z: number, x = 0, mat = woodMat, tilt = 0) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        m.rotation.x = tilt;
        m.castShadow = true;
        bench.add(m);
      };
      for (let i = 0; i < 3; i++) part(1.6, 0.035, 0.11, 0.45, -0.13 + i * 0.13);
      for (let i = 0; i < 2; i++) part(1.6, 0.11, 0.03, 0.62 + i * 0.15, -0.24 - i * 0.03, 0, woodMat, -0.2);
      for (const x of [-0.62, 0.62]) {
        part(0.05, 0.44, 0.05, 0.22, 0.12, x, legMat);
        part(0.05, 0.84, 0.05, 0.42, -0.24, x, legMat, -0.1);
        part(0.05, 0.04, 0.42, 0.42, -0.04, x, legMat);
      }
      this.group.add(bench);
      const s = Math.sin(bench.rotation.y), c = Math.cos(bench.rotation.y);
      this.edges.push({ ax: bx - 0.8 * c + 0.16 * s, az: bz + 0.8 * s + 0.16 * c, bx: bx + 0.8 * c + 0.16 * s, bz: bz - 0.8 * s + 0.16 * c, y: 0.49 });
    }

    // (Streetlamps, concrete utility poles, overhead power lines, and fences are now built by Phase 1 StreetDetails across all 15 streets!)

    // 2. Trees where the aerial photograph shows them
    this.group.add(this.trees.plant(this.treesOutsideRooms(), (x, z) => this.hills.at(x, z)));
  }

  /** Blue board where the road goes on into the next place. */
  private buildExit(e: RoadBlock & { link: Link }, small: Kit): void {
    const next = TOWNS[e.link.to], half = e.width / 2 + 1.9, g = small.at(e.x, e.z, e.yaw, e.y);
    for (const x of [-1.05, 1.05]) g.cyl(0.05, 0.05, 2.9, half + x, 0, 3, 0x6b7075, 6);
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.08), new THREE.MeshLambertMaterial({ map: this.textures.createSignTexture(next.name, `${e.link.km} km`, '#0b57a4', '#ffffff', '#ffffff') }));
    const [x, y, z] = g.p(half, 2.45, 3.08);
    m.position.set(x, y, z);
    m.rotation.y = e.yaw;
    m.userData.level = 1;
    this.group.add(m);
  }

  /** The next place, for whoever has gone past the board at the end of the map. */
  public exitAt(x: number, z: number, y?: number): (RoadBlock & { link: Link }) | null {
    return this.exits.find((e) => {
      // Under the bridge on which a road leaves the map one is not on that road
      if (y !== undefined && Math.abs(y - e.y) > 4) return false;
      const dx = x - e.x, dz = z - e.z, s = Math.sin(e.yaw), c = Math.cos(e.yaw);
      return dx * s + dz * c < -5 && dx * s + dz * c > -40 && Math.abs(dx * c - dz * s) < e.width / 2 + 5;
    }) ?? null;
  }

  private buildServiceZones(): void {
    for (const z of this.town.zones) {
      const color = { repair: 0x38bdf8, heal: 0x22c55e, fuel: 0xf5a623, wash: 0x7dd3fc }[z.kind];
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(3.4, 0.22, 8, 28),
        new THREE.MeshBasicMaterial({ color })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(z.x, 0.35, z.z);
      ring.userData.live = true;
      this.group.add(ring);

      this.serviceZones.push({ ...z, radius: 5.2, ring });
    }
  }

  private buildStuntRamps(): void {
    const rampMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

    for (const r of this.town.ramps) {
      this.stuntRamps.push(r);
      const shape = new THREE.Shape();
      shape.moveTo(-r.length / 2, 0);
      shape.lineTo(r.length / 2, 0);
      shape.lineTo(r.length / 2, r.height);
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, { depth: r.width, bevelEnabled: false });
      geo.translate(0, 0, -r.width / 2);
      geo.rotateY(-Math.PI / 2);

      const mesh = new THREE.Mesh(geo, rampMat);
      mesh.position.set(r.x, 0.05, r.z);
      mesh.rotation.y = r.yaw;
      mesh.castShadow = true;

      const lip = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.25, 0.4), stripeMat);
      lip.position.set(0, r.height, r.length / 2 - 0.2);
      mesh.add(lip);

      this.group.add(mesh);
    }
  }

  private buildCollectibles(): void {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    });

    this.town.crowns.forEach((s, idx) => {
      const g = new THREE.Group();
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), goldMat);
      gem.position.y = 1.6;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.3, 0.08, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.25;
      g.add(gem, ring);
      g.userData.live = true;
      g.position.set(s.x, 0, s.z);
      this.group.add(g);

      this.collectibles.push({
        id: idx + 1,
        x: s.x,
        z: s.z,
        mesh: g,
        collected: false,
        label: s.label,
      });
    });
  }

  /** Upload static, tree and streamed shared textures to GPU and free their backing canvases. */
  public async hangUp(renderer: THREE.WebGLRenderer, pause: () => Promise<void>): Promise<void> {
    await this.scenery.hangUp(renderer, pause);
    this.trees.hangUp(renderer);
    this.streamer?.hangUp(renderer);
  }

  /** Hide what is too far from the eye to matter, and stream/evict nearby neighborhood cells and aerial blocks. */
  public cull(x: number, z: number, immediate = false): void {
    this.scenery.update(x, z, settings.view, settings.detail);
    this.streamer?.update(x, z, settings.view, settings.detail, immediate);
    if (this.streamer) this.skyline?.update(this.streamer.shows);
    this.satellite.near(x, z);
    this.vines?.update(x, z);
  }

  public updateVisuals(time: number): void {
    this.water.uniforms.time.value = this.riverWater.uniforms.time.value = time;
    for (const sz of this.serviceZones) {
      sz.ring.position.y = 0.35 + Math.sin(time * 3.2) * 0.14;
      sz.ring.rotation.z = time * 0.8;
    }
    for (const c of this.collectibles) {
      if (c.collected) continue;
      c.mesh.children[0].rotation.y = time * 2.4;
      c.mesh.children[0].position.y = 1.6 + Math.sin(time * 3.5 + c.id) * 0.28;
    }
  }
}
