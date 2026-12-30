import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ColliderBox, GajaryMapData, PoiData, RoadData } from '../types';
import type { TextureBundle, WallStyle } from '../textures';
import type { Feast } from '../gameplay/Calendar';
import { SatelliteGround } from './SatelliteGround';
import { HERO_BUILDING_IDS, OWN_FRONT_IDS, ownFrontOf, buildPhase2HeroLandmarks } from './HeroLandmarks';
import type { BarberPlan, BarPlan, HomePlan } from './Venues';
import { Addresses } from './Addresses';
import { MapIndex, MeshBucket, addBuilding, closestOnSegment, plateOf, pointInPolygon, type HouseFront } from './Footprint';
import { buildBarriers, type AddWall } from './Fences';
import { addFucoRoofs, ownRoof } from './Fuco';
import { addSportovaRoofs, buildSportova, ownSaddle } from './Sportova';
import { StaticScene } from './StaticScene';
import { settings } from '../settings';
import { tr } from '../i18n';
import { buildPhase1StreetDetails, cellOf } from './StreetDetails';
import { Kit } from './Kit';
import { buildSkatePark, PARK } from './SkatePark';
import type { Edge } from '../gameplay/skate/SkateRules';
import { buildBusStops } from './BusStops';
import { buildCemetery } from './Cemetery';
import { buildChurch, CHURCH } from './Church';
import { churchFrame } from './ChurchInterior';
import { isSacristy } from './ChurchInterior';
import { buildStadium } from './Stadium';
import { buildSchoolGrounds } from './SchoolGrounds';
import { buildFair } from './Fair';
import { POST_OFFICE, TOWN_HALL, buildTownHall } from './TownHall';
import { hollow } from './Flat';
import { ENTERABLE, ENTERABLE_IDS, buildInteriors, type Door, type Platform, type PubPlan, type Room } from './Interiors';
import type { ShopPlan } from './Shops';
import { buildPonds } from './Ponds';
import { beds, bottles, type Bed } from '../entities/Drunks';
import { buildRoadBlocks, planRoadBlocks, type RoadBlock } from './RoadBlocks';
import { ICE, buildIce } from './Ice';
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
import type { Bell } from '../gameplay/Doorbells';
import type { Gates } from './Gates';

/** POIs whose hero model already carries its own sign. */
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

/** Let the browser draw and answer to touches. */
const breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

export interface ServiceZone {
  id: string;
  kind: 'repair' | 'heal';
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

  /** Rooms that can be walked into. */
  public readonly rooms: Room[] = [];
  /** Raised floors: the stage, its steps, the rows of the grandstand. */
  private readonly platforms: Platform[] = [];
  private readonly paving = new Paving();
  /** Embankment and humps of the race track; everything else is flat. */
  private readonly hills: Relief;
  /** Where boats lie on the river. */
  public moorings: Mooring[] = [];
  /** Stands of the shooting range. */
  public range: RangePlan | null = null;
  /** Ponds one can swim and fish in. */
  public readonly lakes: Lakes;
  private readonly water = waterMaterial();
  /** Police barriers where roads leave the map. */
  public readonly roadBlocks: RoadBlock[];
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
    this.mapData = mapData;
    this.addresses = new Addresses(mapData);
    this.textures = textures;
    this.index = new MapIndex(mapData);
    this.hills = new Relief([...(mapData.morava ? [...leveeRidges(mapData.morava), ...trackRidges()] : []), ...(mapData.range ? rangeRidges() : [])]);
    this.lakes = new Lakes(mapData, (x, z, beside) => this.index.nearestRoad(x, z, 12, () => true, beside) !== null);
    this.drivableRoads = mapData.roads.filter((r) => r.drivable && r.pts.length >= 2);
    this.streetLampLights = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    this.roadBlocks = planRoadBlocks(mapData);

    // Base procedural Záhorie ground plane (always present beneath satellite)
    // (subdivided and sunk a little: one huge quad loses depth precision and covers the thin layers above)
    const groundGeo = new THREE.PlaneGeometry(3400, 3400, 34, 34);
    // One more for each part outside the village; the seam lies between two rows of points
    const more = (mapData.meta.beyond ?? []).map((part) => {
      const west = part.minX < mapData.meta.bounds.minX, wide = west ? 150 - 1700 - (part.minX - 600) : part.maxX + 600 - (150 + 1700), far = part.maxZ - part.minZ + 1200;
      const plane = new THREE.PlaneGeometry(wide, far, Math.round(wide / 100), Math.round(far / 100)).translate((west ? -1 : 1) * (1700 + wide / 2), -((part.minZ + part.maxZ) / 2 + 150), 0);
      const uv = plane.attributes.uv, k = [wide / 3400, far / 3400];
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k[0], uv.getY(i) * k[1]);
      return plane;
    });
    if (more.length) groundGeo.copy(mergeGeometries([groundGeo, ...more], false));
    const groundMat = new THREE.MeshLambertMaterial({ map: textures.grassBase });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(150, -0.25, -150);
    ground.receiveShadow = true;
    this.group.add(ground);

    // Fine speckle over the orthophoto, which only resolves ~0.4 m
    const speckle = new THREE.Mesh(
      groundGeo,
      new THREE.MeshLambertMaterial({ map: textures.groundSpeckle, transparent: true, depthWrite: false })
    );
    speckle.rotation.x = -Math.PI / 2;
    speckle.position.set(150, 0.05, -150);
    speckle.receiveShadow = true;
    ground.userData.live = speckle.userData.live = true;
    this.group.add(speckle);

    // Real ESRI satellite aerial imagery layer
    this.satellite = new SatelliteGround(mapData.meta);
    this.satellite.group.userData.live = true;
    this.group.add(this.satellite.group);

  }

  /** Build the village step by step; the page stays alive in between and can show how far it is. */
  public async build(progress: (share: number) => void): Promise<void> {
    let walks = new Set<string>();
    const steps: (() => void)[] = [
      () => this.buildAreasAndWater(),
      () => this.buildRoads(),
      () => this.buildBuildings(),
      () => {
        this.buildHeroLandmarks();
        this.group.add(buildPhase2HeroLandmarks(this.mapData, this.textures));
      },
      () => {
        const street = buildPhase1StreetDetails(this.mapData, this.textures, this.streetLampLights, this.index, this.addWall, this.lamps);
        street.userData.level = 1;
        walks = street.userData.walks as Set<string>;
        this.gates = street.userData.gates as Gates;
        for (const [x, z] of street.userData.bells as [number, number][]) this.bells.push({ x, z, y: 1.7, gate: true });
        this.group.add(street);
      },
      () => this.buildStreetFurnitureAndTrees(),
      () => this.buildPlaces(walks),
      () => {
        this.buildRiver();
        this.buildRange();
        this.buildPark();
        const grass = new THREE.MeshLambertMaterial({ map: this.textures.grassBase, side: THREE.DoubleSide });
        this.group.add(...leveeSkin(this.hills.ridges.filter((r) => r.height > 1.2), grass));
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
    this.scenery = new StaticScene();
    await this.scenery.bakeAll(built, async (share) => {
      progress(0.55 + share * 0.45);
      await breathe();
    });
    this.group.add(this.scenery.group, this.gates.group);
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
    const b = this.mapData.buildings.find((q) => q.kind === 'church');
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
    const mark = ++this.lookups, reach = radius + 2;
    for (let gx = minGX; gx <= maxGX; gx++) {
      for (let gz = minGZ; gz <= maxGZ; gz++) {
        const list = this.colliderGrid.get(gx * 65536 + gz);
        if (!list) continue;
        for (const box of list) {
          // Most walls in the cell are nowhere near; two metres are left for being pushed around
          if (box.maxX < x - reach || box.minX > x + reach || box.maxZ < z - reach || box.minZ > z + reach || box.mark === mark) continue;
          box.mark = mark;
          if (box.off || (box.hole && pointInPolygon(x, z, box.hole))) continue;
          if (box.wet && (box.wet === 'boat' ? water !== 'boat' : water !== 'no' && (box.wet === 'shore' || water === 'in'))) continue;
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
    if (held.x !== rx || held.z !== rz) {
      hit = true;
      if (held.x !== rx) hitNx = Math.sign(held.x - rx);
      if (held.z !== rz) hitNz = Math.sign(held.z - rz);
      rx = held.x;
      rz = held.z;
    }

    return { x: rx, z: rz, hit, nx: hitNx, nz: hitNz };
  }

  /** Is there a bridge, a stage or another raised floor here? */
  public onDeck(x: number, z: number): boolean {
    return this.platforms.some((p) => {
      const dx = x - p.x, dz = z - p.z, s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      return Math.abs(dx * c - dz * s) <= p.hw && Math.abs(dx * s + dz * c) <= p.hd;
    });
  }

  /** Top of the road, pavement or yard drawn here, or of the grass beside it. */
  public pavingHeight(x: number, z: number): number {
    const up = this.hills.at(x, z), paved = this.paving.at(x, z);
    return up > 0 ? Math.max(paved, up + 0.08) : paved;
  }

  /** What carries wheels: the ground itself or the stunt ramp on it. */
  public groundUnder(x: number, z: number): number {
    return Math.max(this.getRampHeight(x, z), this.hills.at(x, z));
  }

  /** Where a boat with a hull of radius `r` ends up: off the banks, jetties and the ropes across the river. */
  public keepAfloat(x: number, z: number, r: number): { x: number; z: number; hit: boolean } {
    const a = this.lakes.afloat(x, z, r), b = this.resolveCircleCollision(a.x, a.z, r, 0, 'boat');
    return { x: b.x, z: b.z, hit: a.hit || b.hit };
  }

  /** Metres the ground itself rises above the plain: embankment, humps of the race track. */
  public hill(x: number, z: number): number {
    return this.hills.at(x, z);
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
  public floorHeight(x: number, z: number): number {
    let y = Math.max(this.getRampHeight(x, z), this.pavingHeight(x, z), this.lakes.icy(x, z) ? ICE : 0);
    for (const p of this.platforms) {
      const dx = x - p.x, dz = z - p.z;
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) > p.hw || Math.abs(lz) > p.hd) continue;
      let t = (p.hd - lz) / (2 * p.hd);
      if (p.steps) t = p.steps > 1 ? Math.min(p.steps - 1, Math.floor(t * p.steps)) / (p.steps - 1) : 1;
      y = Math.max(y, p.y0 + (p.y1 - p.y0) * t);
    }
    return y;
  }

  /** The room a point lies in, if that building can be entered. */
  public roomAt(x: number, z: number): Room | null {
    return this.rooms.find((r) => pointInPolygon(x, z, r.pts)) ?? null;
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
    const bestStreet = near ? near.road.name : tr('Okraj obce Gajary', 'Edge of Gajary');

    const room = this.roomAt(x, z);
    if (room) return { street: bestStreet, zone: tr(room.sk, room.en) };
    let nearestPoi = 'Gajary • Záhorie';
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
    const ponds = new THREE.Mesh(waterSheet(this.lakes.waters.filter((a) => this.lakes.still(a)).map((a) => a.pts), WATER_LEVEL), this.water);
    ponds.userData.live = true;
    ponds.matrixAutoUpdate = false;
    this.group.add(ponds);
    this.ponds = ponds;
    const water = [waterSheet(this.lakes.waters.filter((a) => !this.lakes.still(a)).map((a) => a.pts), WATER_LEVEL)];
    for (const w of this.mapData.waterways) {
      const ribbon = this.buildRibbonGeometry(w.pts, 3.2, 0.08);
      const bank = this.buildRibbonGeometry(w.pts, 5.4, 0.05);
      if (!ribbon || !bank) continue;
      this.group.add(new THREE.Mesh(bank, bankMat));
      const flat = ribbon.toNonIndexed();
      flat.deleteAttribute('uv');
      flat.deleteAttribute('normal');
      water.push(flat);
    }
    const sheet = new THREE.Mesh(mergeGeometries(water, false), this.water);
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

    // Forecourts, gravel lots and aprons: above the sidewalks, below the carriageways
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

    const surfaceLook = {
      asphalt: { map: this.textures.asphaltSide, color: 0xffffff, y: 0.112, scale: 0.22 },
      gravel: { map: this.textures.gravel, color: 0xffffff, y: 0.108, scale: 0.3 },
      concrete: { map: null, color: 0xc3beb2, y: 0.117, scale: 1 },
      grassPaver: { map: this.textures.paverGrey, color: 0xe6eed2, y: 0.11, scale: 0.5 },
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
    const barriers = (this.mapData.barriers ?? []).filter((b) => b.kind === 'hedge' || b.pts.some(([x, z]) => Math.hypot(x, z) > 60));
    this.group.add(buildBarriers(barriers, this.addWall));

    for (const a of this.mapData.areas) {
      if (a.pts.length < 3) continue;

      if (a.kind === 'pitch_soccer') {
        this.buildMuralWall();
        continue;
      }

      const shape = new THREE.Shape();
      shape.moveTo(a.pts[0][0], -a.pts[0][1]);
      for (let i = 1; i < a.pts.length; i++) {
        shape.lineTo(a.pts[i][0], -a.pts[i][1]);
      }
      shape.closePath();

      let color: number, y: number;
      if (a.kind === 'park' || a.kind === 'playground') {
        color = 0x4e8c42;
        y = 0.062;
      } else if (a.kind === 'pitch_tennis') {
        color = 0xb95838; // Clay tennis court behind ZŠ Gajary!
        y = 0.07;
      } else if (a.kind === 'industrial') {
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
      const hilly = this.hills.under(r.pts), geo = hilly ? this.drape(r.pts, r.width, y) : this.buildRibbonGeometry(r.pts, r.width, y);
      if (!geo) return;
      bucket.push(geo);
      if (hilly) return;
      if (r.drivable) {
        for (const [x, z] of [r.pts[0], r.pts[r.pts.length - 1]]) bucket.push(this.buildDisc(x, z, r.width / 2, y));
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

  private buildBuildings(): void {
    // Pack the real mapped house numbers into one texture and one mesh.
    const numbers = [...new Set(this.mapData.buildings.filter((b) => b.num).map(plateOf))].sort();
    const columns = 32;
    const cellW = 64;
    const cellH = 40;
    const canvas = document.createElement('canvas');
    canvas.width = columns * cellW;
    canvas.height = Math.max(1, Math.ceil(numbers.length / columns)) * cellH;
    const ctx = canvas.getContext('2d')!;
    const addressUV = new Map<string, [number, number, number, number]>();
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
    const addressTexture = new THREE.CanvasTexture(canvas);
    addressTexture.colorSpace = THREE.SRGBColorSpace;
    addressTexture.anisotropy = 4;
    const buckets = {
      walls: {
        doubleWhite: new MeshBucket(), doubleBrown: new MeshBucket(), wideWhite: new MeshBucket(), wideBrown: new MeshBucket(),
        raisedWhite: new MeshBucket(), raisedBrown: new MeshBucket(), civic: new MeshBucket(),
      },
      plain: new MeshBucket(),
      roof: new MeshBucket(),
      flatRoof: new MeshBucket(),
      dark: new MeshBucket(),
      addresses: new MeshBucket(),
      addressUV,
      fronts: this.fronts,
    };

    for (const b of this.mapData.buildings) {
      if (isSacristy(b)) continue;
      const xs = b.pts.map((p) => p[0]);
      const zs = b.pts.map((p) => p[1]);
      // Buildings with rooms get solid walls with doorways instead of a solid block
      if (!ENTERABLE_IDS.has(b.id)) this.addCollider({
        minX: Math.min(...xs),
        maxX: Math.max(...xs),
        minZ: Math.min(...zs),
        maxZ: Math.max(...zs),
        cx: b.cx,
        cz: b.cz,
        kind: b.kind,
        pts: b.pts,
        hole: hollow(b),
      });

      if (b.kind === 'church') {
        this.group.add(buildChurch(b, this.mapData.buildings.filter((q) => q.kind === 'bastion'), this.textures, this.index, this.addWall, this.platforms));
        continue;
      }
      if (b.kind === 'bastion' || HERO_BUILDING_IDS.has(b.id) || b.id === ENTERABLE.stand || b.id === ENTERABLE.shed) continue;

      // On corner plots the recorded address identifies the street-facing facade.
      const front = (b.street ? this.index.nearestRoad(b.cx, b.cz, 60, (r) => r.drivable && r.name === b.street) : null)
        ?? this.index.nearestRoad(b.cx, b.cz, 60, (r) => r.drivable && r.name !== '');
      addBuilding(b, front, buckets, (x, z) => { const o = this.index.buildingAt(x, z); return o !== null && o !== b; }, OWN_FRONT_IDS.has(b.id), ENTERABLE_IDS.has(b.id),
        OWN_FRONT_IDS.has(b.id) ? ownFrontOf(this.mapData, b) : null, (x, z) => this.index.fenceNear(x, z, 0.35), ownRoof(b.id) || ownSaddle(b.id));
    }
    addFucoRoofs(this.mapData, buckets);
    addSportovaRoofs(this.mapData, buckets);

    const t = this.textures;
    const mat = (map: THREE.Texture | null) =>
      new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide });
    for (const mesh of [
      ...(Object.keys(buckets.walls) as WallStyle[]).map((k) => buckets.walls[k].build(this.litWall(t.walls[k]))),
      buckets.plain.build(mat(t.wallPlain)),
      buckets.roof.build(mat(t.roofTiles)),
      buckets.flatRoof.build(mat(t.roofFelt)),
      buckets.dark.build(mat(null)),
      buckets.addresses.build(mat(addressTexture)),
    ]) {
      if (mesh) this.group.add(mesh);
    }
  }

  /** Wall whose windows light up after dark, each on its own: every bay has a different integer U. */
  private litWall(tex: { map: THREE.Texture; glow: THREE.Texture }): THREE.MeshLambertMaterial {
    const mat = new THREE.MeshLambertMaterial({ map: tex.map, vertexColors: true, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex.glow });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.windowGlow = this.windowGlow;
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', 'uniform float windowGlow;\nvoid main() {')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float bay = fract(sin(floor(vEmissiveMapUv.x) * 12.9898) * 43758.5453);
          totalEmissiveRadiance *= windowGlow * step(0.62, bay) * (0.45 + 0.75 * fract(bay * 17.0));`
        );
    };
    return mat;
  }

  /** Point on the street-side wall of the building a POI belongs to. */
  private signMount(p: PoiData): { x: number; z: number; yaw: number; h: number } | null {
    let best: { d: number; x: number; z: number; yaw: number; h: number } | null = null;
    const road = this.index.nearestRoad(p.x, p.z, 80, (r) => r.drivable);
    for (const b of this.mapData.buildings) {
      if (b.kind === 'bastion' || Math.hypot(b.cx - p.x, b.cz - p.z) > 45) continue;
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
      shop: { bg: '#c82829', fg: '#ffffff', border: '#f4f4f0', sub: 'POTRAVINY GAJARY' },
      restaurant: { bg: '#1d1e20', fg: '#ffffff', border: '#c82829', sub: 'REŠTAURÁCIA / PIZZA' },
      pub: { bg: '#6e2b2a', fg: '#f2efe9', border: '#d4b483', sub: 'HOSTINEC • PIVO' },
      cafe: { bg: '#4c1d95', fg: '#f5f3ff', border: '#c4b5fd', sub: 'KAVIAREŇ' },
      car_repair: { bg: '#1d4ed8', fg: '#ffffff', border: '#38bdf8', sub: 'AUTOSERVIS • PAY N SPRAY' },
      post_office: { bg: '#f2c229', fg: '#1a1a1a', border: '#1d4ed8', sub: 'OBECNÝ ÚRAD • POŠTA 67' },
      fire_station: { bg: '#dc2626', fg: '#ffffff', border: '#fef08a', sub: 'HASIČSKÁ ZBROJNICA' },
      school: { bg: '#0f766e', fg: '#ffffff', border: '#99f6e4', sub: 'ZÁKLADNÁ ŠKOLA' },
      community: { bg: '#e6dec1', fg: '#2b2d2f', border: '#b6a868', sub: 'KULTÚRNY DOM GAJARY' },
      clinic: { bg: '#059669', fg: '#ffffff', border: '#ffffff', sub: 'ZDRAVIE • MEDKIT' },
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
      if (!style || HERO_SIGNED_POIS.has(p.name)) continue;

      const tex = this.textures.createSignTexture(p.name, style.sub, style.bg, style.fg, style.border);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 1.55, 0.2),
        new THREE.MeshLambertMaterial({ map: tex })
      );
      const at = this.signMount(p);
      if (at) {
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
      const len = Math.hypot(x, z);
      const ox = x / len;
      const oz = z / len;
      const near = road ? this.index.nearestRoad(x + ox * 12, z + oz * 12, 30, (r) => r.id === road.road.id) : null;
      const dx = near && road ? near.x - road.x : ox;
      const dz = near && road ? near.z - road.z : oz;
      const l = Math.hypot(dx, dz) || 1;
      const side = (road?.road.width ?? 6) / 2 + 2.4;
      return { x: (road?.x ?? x) + (dz / l) * side, z: (road?.z ?? z) - (dx / l) * side, rot: Math.atan2(dx, dz) };
    });
    const welcomeTex = this.textures.createSignTexture('GAJARY', '', '#ffffff', '#1a1a1a', '#1a1a1a');
    const shieldTex = this.textures.createSignTexture('ERB', 'OBEC GAJARY', '#2b6a3e', '#f4f2ec', '#c9a449');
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
      part(1.6, 0.4, 0.02, 0, 1.92, 0.41, { map: this.textures.createSignTexture('ALZABOX', '24/7 GAJARY', '#15803d', '#ffffff', '#a3e635') });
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
  private buildPlaces(walks: Set<string>): void {
    const { mapData: map, index, addWall } = this;
    const inside = buildInteriors(map, addWall, this.lamps);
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

    const ground = new Kit();
    this.group.add(buildStadium(ground, addWall, this.platforms, this.lamps));
    this.group.add(ground.build(1, true));

    const school = new Kit(), details = new Kit();
    buildSchoolGrounds(school, details, addWall, this.group);
    this.group.add(school.build(1, true), details.build(2, true));

    const fair = new Kit();
    buildFair(fair, addWall, this.platforms, this.lamps, this.textures, this.group);
    this.group.add(fair.build(0, true));

    const small = new Kit();
    const office = map.buildings.find((b) => b.id === TOWN_HALL);
    if (office) {
      const front = new Kit();
      buildTownHall(office, map.buildings.find((b) => b.id === POST_OFFICE), front, small, addWall);
      this.group.add(front.build(0, true));
    }
    this.group.add(buildBusStops(map.busStops, index, small, addWall));
    if (map.graves) buildCemetery(map.graves, small, addWall);
    buildMonuments(map, small, addWall);
    buildPlayground(small, addWall);
    buildKindergarten(small, addWall);
    buildTrafficGround(map, small);
    this.trafficGround = map.trafficGround;
    plantBeds(map, small);

    const paved = [...(map.surfaces ?? []), ...(map.parkings ?? []), ...(map.beds ?? [])];
    const free = (x: number, z: number, r: number): boolean =>
      !this.resolveCircleCollision(x, z, r).hit
      && index.nearestRoad(x, z, 12, () => true, r + 0.05) === null
      && !walks.has(cellOf(x, z))
      && !paved.some((s) => pointInPolygon(x, z, s.pts));
    this.houseBenches.push(...decorateHouses(this.fronts, small, free));
    this.bells.push(...hangBells(this.fronts, small));
    dressBenches(map, index, small, free);
    detailHouses(this.fronts, map.buildings, small, (x, z) => walks.has(cellOf(x, z)) || index.nearestRoad(x, z, 8, () => true, 0) !== null);
    const places = new Kit();
    buildPonds(map, places, small, addWall, this.platforms);
    this.closeCanals();
    this.beds = beds(map, index);
    bottles(small, this.beds);
    const warning = new THREE.MeshLambertMaterial({ map: this.textures.createSignTexture('STOP — POLÍCIA', 'CESTA UZAVRETÁ', '#f4f3ee', '#b3202c', '#cf2230') });
    buildRoadBlocks(this.roadBlocks, places, small, addWall, (x, z, y, yaw) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.62), warning);
      m.position.set(x, y, z);
      m.rotation.y = yaw;
      m.userData.level = 1;
      this.group.add(m);
    }, (x, z) => this.hills.at(x, z));
    buildSeenHouses(map, places, small, index, addWall);
    buildSportova(map, places, small, this.group, addWall);
    buildSeenPlaces(map, places, small, this.textures, index, addWall, this.group);
    this.group.add(places.build(1), small.build(2, true));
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
    const houses = this.mapData.buildings.filter((b) => ENTERABLE_IDS.has(b.id));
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

  private readonly crownMat = new THREE.MeshLambertMaterial({ color: 0xffffff });

  /** Leaves turn in autumn and are gone in winter: the colour multiplies the green of each crown. */
  public setSeason(season: Feast['season']): void {
    const [r, g, b] = ({ spring: [1, 1.08, 0.95], summer: [1, 1, 1], autumn: [2.3, 1.02, 0.45], winter: [1.15, 0.7, 0.95] } as const)[season];
    this.crownMat.color.setRGB(r, g, b);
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
    let seed = 484666;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const trees = this.treesOutsideRooms();
    const [conifers, thujas] = [1, 2].map((kind) => trees.filter((t) => t[3] === kind));
    this.buildEvergreens(conifers, thujas);
    // Broadleaf crowns; with a height from a photo they also get their real proportions
    const treeSpots = trees.filter((t) => !t[3]).map(([x, z, r, , h]) => ({ h, r, x, z, s: (r / 2.5) * (0.85 + rand() * 0.3) }));

    // Grouped by 160 m cell so that only trees near the view are drawn
    const cells = new Map<string, typeof treeSpots>();
    for (const t of treeSpots) {
      const k = this.gridKey(Math.floor(t.x / 160), Math.floor(t.z / 160));
      const list = cells.get(k);
      if (list) list.push(t);
      else cells.set(k, [t]);
    }
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 3.2, 5, 1, true);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5c4a3b });
    // Lumpy, smooth-shaded crown: jitter depends only on position so shared corners stay joined
    const crownGeo = new THREE.IcosahedronGeometry(2.5, 1);
    const cp = crownGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const [x, y, z] = [cp.getX(i), cp.getY(i), cp.getZ(i)];
      const k = 1 + 0.13 * Math.sin(x * 2.9 + y * 1.7) * Math.cos(z * 2.3 - y);
      cp.setXYZ(i, x * k, y * k, z * k);
      const l = Math.hypot(x, y, z);
      crownGeo.attributes.normal.setXYZ(i, x / l, y / l, z / l);
    }
    // From afar twenty faces look the same as eighty
    const farCrown = new THREE.IcosahedronGeometry(2.6, 0);
    const fp = farCrown.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(fp, i).normalize();
      farCrown.attributes.normal.setXYZ(i, v.x, v.y, v.z);
    }
    const crownMat = this.crownMat;
    crownMat.userData.bare = -0.8;
    const leaf = new THREE.Color();
    const dummy = new THREE.Object3D();
    for (const spots of cells.values()) {
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
      const crowns = new THREE.InstancedMesh(crownGeo, crownMat, spots.length);
      spots.forEach((t, i) => {
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        // A measured tree is bare to a quarter of its height
        const wide = t.h ? t.r / 2.5 : t.s, tall = t.h ? (t.h * 0.75) / 5 : t.s * (1.05 + rand() * 0.3);
        const trunk = t.h ? (t.h * 0.4) / 3.2 : t.s;
        const foot = this.hills.at(t.x, t.z);
        dummy.position.set(t.x, foot + 1.6 * trunk, t.z);
        dummy.scale.set(wide, trunk, wide);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);

        dummy.position.y = foot + (t.h ? t.h * 0.625 : 4.4 * t.s);
        dummy.scale.set(wide, tall, wide);
        dummy.updateMatrix();
        crowns.setMatrixAt(i, dummy.matrix);
        crowns.setColorAt(i, leaf.setHSL(0.24 + rand() * 0.07, 0.32 + rand() * 0.12, 0.25 + rand() * 0.1));
      });
      crowns.castShadow = true;
      trunks.userData.trees = crowns.userData.trees = true;
      trunks.userData.level = 1;
      crowns.userData.far = farCrown;
      this.group.add(trunks, crowns);
    }
  }

  /** Conifers as stacked skirts, thujas as narrow columns: [x, z, radius, kind, height]. */
  private buildEvergreens(conifers: NonNullable<GajaryMapData['trees']>, thujas: NonNullable<GajaryMapData['trees']>): void {
    const skirts = [[0.86, 0.1, 0.36], [1, 0.2, 0.38], [0.88, 0.34, 0.36], [0.7, 0.48, 0.34], [0.5, 0.62, 0.3], [0.3, 0.76, 0.24]].map(([r, y, h], i) => {
      const cone = new THREE.CylinderGeometry(r * 0.3, r, h, 11, 1);
      cone.rotateY(i * 0.4);
      return cone.translate(0, y + h / 2, 0);
    });
    // Radius 1, height 1, widest just above the ground and rounded off at the top
    const column = new THREE.LatheGeometry([[0, 0], [0.75, 0.02], [1, 0.18], [0.95, 0.5], [0.7, 0.8], [0.3, 0.96], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 9);
    const dummy = new THREE.Object3D();
    for (const [trees, geo, color] of [[conifers, mergeGeometries(skirts, false), 0x2f4a30], [thujas, column, 0x35522d]] as const) {
      if (!trees.length) continue;
      const crowns = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), trees.length);
      trees.forEach(([x, z, r, , h = 6], i) => {
        dummy.position.set(x, 0, z);
        dummy.rotation.y = x * 7 + z;
        dummy.scale.set(r, h, r);
        dummy.updateMatrix();
        crowns.setMatrixAt(i, dummy.matrix);
      });
      crowns.castShadow = true;
      crowns.userData.trees = true;
      this.group.add(crowns);
    }
    if (conifers.length) {
      const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 1.6, 6).translate(0, 0.8, 0), new THREE.MeshLambertMaterial({ color: 0x5c4a3b }), conifers.length);
      conifers.forEach(([x, z], i) => trunks.setMatrixAt(i, dummy.matrix.makeTranslation(x, 0, z)));
      trunks.userData.trees = true;
      trunks.userData.level = 1;
      this.group.add(trunks);
    }
  }

  private buildServiceZones(): void {
    const zones: { id: string; kind: 'repair' | 'heal'; name: string; en: string; x: number; z: number }[] = [
      { id: 'raja', kind: 'repair', name: 'RAJA PNEU — Pay & Spray (Oprava + Zrušiť Políciu €100)', en: 'RAJA PNEU — Pay & Spray (repair + lose the police, €100)', x: 185.4, z: -222.0 },
      { id: 'cermak_auto', kind: 'repair', name: 'Autoservis Čermák — Pay & Spray (€100)', en: 'Čermák Garage — Pay & Spray (€100)', x: 365.0, z: 16.0 },
      { id: 'harmonia', kind: 'heal', name: 'Lekáreň Harmónia — Plné zdravie HP', en: 'Harmónia Pharmacy — full health', x: 3.6, z: 79.0 },
      { id: 'zdravotne', kind: 'heal', name: 'Zdravotné stredisko Gajary — Plné zdravie HP', en: 'Gajary Health Centre — full health', x: 65.0, z: -60.0 },
    ];

    for (const z of zones) {
      const color = z.kind === 'repair' ? 0x38bdf8 : 0x22c55e;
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
    // Fun GTA stunt jumps near the football stadium, Hlavná wide stretch, and Kovian industrial yard!
    const ramps: StuntRamp[] = [
      { x: -115, z: -510, yaw: 0, length: 11, width: 5.5, height: 2.6 },
      { x: 120, z: -545, yaw: 0.4, length: 11, width: 5.5, height: 2.8 },
      { x: 255, z: 155, yaw: -1.1, length: 10, width: 5.0, height: 2.4 },
    ];

    const rampMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

    for (const r of ramps) {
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
    // 10 Hidden Golden "Záhorácke Koruny" across famous real Gajary landmarks
    const spots = [
      { x: -12, z: 26, label: 'Kostol Zvestovania Pána' },
      { x: -69, z: -12, label: 'Pizzeria Kino' },
      { x: 84, z: 118, label: 'Z-Box & Pošta Hlavná 105' },
      { x: 97, z: 84, label: 'COOP Jednota Centrum' },
      { x: -76.5, z: -541, label: 'Tribúna ŠK Gajary' },
      { x: -395, z: -644, label: 'WWII Bunker LV/147' },
      { x: 184, z: -992, label: 'WWII Bunker LV/238' },
      { x: 389.5, z: 197, label: 'Pohostinstvo Čermák' },
      { x: -386, z: -372.8, label: 'Pohostinstvo Fabiš' },
      { x: 219.8, z: -333.2, label: 'Dom smútku / Levárska' },
    ];

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    });

    spots.forEach((s, idx) => {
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

  /** Hide what is too far from the eye to matter. */
  public cull(x: number, z: number): void {
    this.scenery.update(x, z, settings.view, settings.detail);
    this.satellite.near(x, z);
  }

  public updateVisuals(time: number): void {
    this.water.uniforms.time.value = time;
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
