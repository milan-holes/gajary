import * as THREE from 'three';
import type { GajaryWorld } from '../world/GajaryWorld';
import { settings } from '../settings';
import { hero } from './Characters';
import { Humanoid, villagerLook } from './Humanoid';

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  hp: number;
  inVehicle: boolean;
  animTime: number;
}

interface Pedestrian {
  mesh: THREE.Group;
  body: Humanoid;
  phase: number;
  /** Seconds left standing still (chatting, looking around). */
  idle: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  homeX: number;
  homeZ: number;
  turnTimer: number;
  fleeing: number;
  knockedDown: number;
}

export class PlayerAndPeds {
  public readonly group = new THREE.Group();
  public readonly state: PlayerState;

  private body = new Humanoid(hero().look);
  private peds: Pedestrian[] = [];
  private tick = 0;
  private world: GajaryWorld;

  constructor(world: GajaryWorld) {
    this.world = world;
    this.state = {
      x: -30,
      y: 0,
      z: 36,
      vy: 0,
      yaw: 0.4,
      hp: 100,
      inVehicle: false,
      animTime: 0,
    };

    this.body.setDetail(true);
    this.playerMesh.position.set(this.state.x, 0, this.state.z);
    this.group.add(this.playerMesh);

    this.spawnVillagers();
  }

  public get playerMesh(): THREE.Group {
    return this.body.root;
  }

  /** The player picked another character: same place, new body. */
  public changePlayer(): void {
    const old = this.body;
    this.body = new Humanoid(hero().look);
    this.body.setDetail(true);
    this.body.root.position.copy(old.root.position);
    this.body.root.rotation.copy(old.root.rotation);
    this.body.root.visible = old.root.visible;
    this.group.remove(old.root);
    old.dispose();
    this.group.add(this.body.root);
  }

  /** Bring the number of villagers up to the setting; the surplus just stays hidden. */
  public spawnVillagers(): void {
    // Spawn lively Gajary locals around real landmarks: Kostol, Pizzeria Kino, COOP Jednota, Spoločenský dom, ŠK Gajary, pubs!
    const hubs = [
      { x: -16, z: 32 },   // Kostol / Hlavná
      { x: -64, z: -16 },  // Pizzeria Kino
      { x: 96, z: 72 },    // COOP Jednota
      { x: 76, z: 112 },   // Pošta / Obecný úrad
      { x: 86, z: -20 },   // Spoločenský dom / Fontána
      { x: 16, z: -42 },   // DHZO Gajary
      { x: -102, z: -555 },// ŠK Gajary
      { x: 376, z: 180 },  // Pohostinstvo Čermák
      { x: -390, z: -380 },// Pohostinstvo Fabiš
      { x: 188, z: -220 }, // RAJA PNEU / Levárska
    ];

    for (let i = this.peds.length; i < settings.people; i++) {
      const hub = hubs[i % hubs.length];
      const px = hub.x + (Math.random() - 0.5) * 32;
      const pz = hub.z + (Math.random() - 0.5) * 32;
      const col = this.world.resolveCircleCollision(px, pz, 1.2);
      const h = new Humanoid(villagerLook(i));
      h.root.position.set(col.x, 0, col.z);
      this.group.add(h.root);
      this.peds.push({
        mesh: h.root,
        body: h,
        phase: Math.random() * 6,
        idle: Math.random() < 0.4 ? Math.random() * 8 : 0,
        x: col.x,
        z: col.z,
        yaw: Math.random() * Math.PI * 2,
        speed: 1.1 + Math.random() * 0.5,
        homeX: hub.x,
        homeZ: hub.z,
        turnTimer: 1 + Math.random() * 4,
        fleeing: 0,
        knockedDown: 0,
      });
    }
  }

  /** Seat the player on a motorbike or bicycle; `null` hides them inside a closed vehicle. */
  public updatePlayerRiding(
    bike: { pose: 'moto' | 'bicycle'; saddle: number; seatZ: number; crank: number; steer: number; frame: THREE.Object3D } | null
  ): void {
    this.playerMesh.visible = bike !== null;
    if (!bike) return;
    this.body.ride(bike.pose, bike.saddle, bike.crank, bike.steer);
    this.playerMesh.position.set(0, 0, bike.seatZ).applyEuler(bike.frame.rotation).add(bike.frame.position);
    this.playerMesh.rotation.copy(bike.frame.rotation);
  }

  public updatePlayerOnFoot(
    dt: number,
    moveX: number,
    moveZ: number,
    sprint: boolean,
    jump: boolean,
    cameraYaw: number
  ): void {
    if (this.state.inVehicle) return;
    this.playerMesh.visible = true;

    const len = Math.hypot(moveX, moveZ);
    // A touch stick pushed half way means a stroll
    const speed = (sprint ? 10.5 : 5.6) * Math.min(1, len);

    if (len > 0.05) {
      // Camera-relative world movement
      const inputAngle = Math.atan2(moveX, moveZ);
      const targetYaw = cameraYaw + inputAngle;
      let diff = targetYaw - this.state.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.state.yaw += diff * Math.min(1, dt * 12);

      const nx = this.state.x + Math.sin(targetYaw) * speed * dt;
      const nz = this.state.z + Math.cos(targetYaw) * speed * dt;
      const col = this.world.resolveCircleCollision(nx, nz, 0.4, this.state.y);
      // Too high to step onto: the side of a stage or of a ramp
      if (this.world.floorHeight(col.x, col.z) <= this.state.y + 0.5) {
        this.state.x = col.x;
        this.state.z = col.z;
      }

      // Stride length grows with speed so the feet do not skate.
      this.state.animTime += dt * (sprint ? 13 : 4.5 + 5.5 * Math.min(1, len));
      this.body.walk(this.state.animTime, speed, dt);
    } else {
      this.body.walk(this.state.animTime, 0, dt);
    }

    // Jump & gravity
    const groundY = this.world.floorHeight(this.state.x, this.state.z);
    if (jump && this.state.y <= groundY + 0.06) {
      this.state.vy = 7.4;
    }
    this.state.vy -= 21 * dt;
    this.state.y += this.state.vy * dt;
    if (this.state.y <= groundY) {
      this.state.y = groundY;
      this.state.vy = 0;
    }

    if (this.state.y > groundY + 0.12) this.body.airborne();

    this.playerMesh.position.set(this.state.x, this.state.y, this.state.z);
    this.playerMesh.rotation.set(0, this.state.yaw, 0);
  }

  public updatePedestrians(
    step: number,
    playerCar: { x: number; z: number; speed: number } | null,
    onPedestrianHit: () => void
  ): void {
    this.tick++;
    const reach = Math.min(170, settings.view * 0.3);
    for (const [i, p] of this.peds.entries()) {
      const away = Math.hypot(p.x - this.state.x, p.z - this.state.z);
      const shown = i < settings.people && away < reach;
      if (p.mesh.visible !== shown) p.mesh.visible = shown;
      // Out of sight they only take a step now and then
      if (i >= settings.people || (!shown && (this.tick + i) % 6)) continue;
      if (shown) p.body.setDetail(away < 13);
      const dt = shown ? step : step * 6;
      if (p.knockedDown > 0) {
        p.knockedDown -= dt;
        p.mesh.rotation.set(-Math.PI / 2, 0, p.yaw);
        p.mesh.position.set(p.x, 0.16, p.z);
        if (p.knockedDown <= 0) {
          p.mesh.rotation.set(0, p.yaw, 0);
          p.fleeing = 4;
        }
        continue;
      }

      // Check car danger / collision
      if (playerCar) {
        const dx = p.x - playerCar.x;
        const dz = p.z - playerCar.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 2.2 && Math.abs(playerCar.speed) > 4.5) {
          p.knockedDown = 5.5;
          p.x += (dx / (dist || 1)) * 2.5;
          p.z += (dz / (dist || 1)) * 2.5;
          onPedestrianHit();
          continue;
        } else if (dist < 11 && Math.abs(playerCar.speed) > 8) {
          p.fleeing = 3.0;
          p.yaw = Math.atan2(dx, dz);
        }
      }

      if (p.fleeing > 0) {
        p.fleeing -= dt;
      } else {
        p.turnTimer -= dt;
        if (p.turnTimer <= 0) {
          p.turnTimer = 2 + Math.random() * 4;
          if (Math.random() < 0.25) p.idle = 3 + Math.random() * 7;
          const distHome = Math.hypot(p.homeX - p.x, p.homeZ - p.z);
          if (distHome > 42) {
            p.yaw = Math.atan2(p.homeX - p.x, p.homeZ - p.z) + (Math.random() - 0.5) * 0.6;
          } else {
            p.yaw += (Math.random() - 0.5) * 2.2;
          }
        }
      }

      if (p.idle > 0) p.idle -= dt;
      const spd = p.fleeing > 0 ? 5.2 : p.idle > 0 ? 0 : p.speed;
      const nx = p.x + Math.sin(p.yaw) * spd * dt;
      const nz = p.z + Math.cos(p.yaw) * spd * dt;
      const col = this.world.resolveCircleCollision(nx, nz, 0.55);
      p.x = col.x;
      p.z = col.z;
      if (col.hit) p.yaw += Math.PI * 0.7;

      p.phase += dt * (spd > 3 ? 10.5 : 1.6 + spd * 3.4) * (spd > 0 ? 1 : 0);
      if (p.mesh.visible) p.body.walk(p.phase, spd, dt);
      p.mesh.position.set(p.x, 0, p.z);
      p.mesh.rotation.set(0, p.yaw, 0);
    }
  }
}
