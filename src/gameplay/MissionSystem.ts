import * as THREE from 'three';
import type { MissionDef, MissionStep } from '../types';
import { setSettings, settings } from '../settings';
import { zah } from '../zahoractina';

export const GAJARY_MISSIONS: MissionDef[] = [
  {
    id: 'pizza_kino',
    title: 'Horúca Pizza z Kina',
    subtitle: 'Rozvez čerstvú pizzu z Pizzeria Kino hladným Gajaranom!',
    reward: 650,
    timeLimit: 135,
    steps: [
      {
        label: 'Pizzeria Kino',
        x: -69.4,
        z: -14.0,
        radius: 9,
        hint: 'Zastav pri Pizzeria Kino a vyzdvihni horúce pizze.',
      },
      {
        label: 'COOP Jednota Centrum',
        x: 92.0,
        z: 85.0,
        radius: 10,
        hint: 'Doruč 1. pizzu predavačkám do COOP Jednota.',
      },
      {
        label: 'ŠK Gajary — Futbalové ihrisko',
        x: -102.0,
        z: -545.0,
        radius: 13,
        hint: 'Doruč 2. pizzu futbalistom na ihrisko ŠK Gajary (po Športovej)!',
      },
      {
        label: 'Pohostinstvo Čermák',
        x: 384.0,
        z: 196.0,
        radius: 11,
        hint: 'Posledná donáška do Pohostinstva Čermák — ponáhľaj sa!',
      },
    ],
  },
  {
    id: 'alzabox_run',
    title: 'Balíček z AlzaBoxu',
    subtitle: 'Vyber záhadný balík z Hlavnej 105 a doruč ho do krčmy Fabiš!',
    reward: 900,
    timeLimit: 120,
    wantedOnStart: 1,
    steps: [
      {
        label: 'AlzaBox / Slovenská pošta (Hlavná 105)',
        x: 82.0,
        z: 122.0,
        radius: 9,
        hint: 'Zober balík pri AlzaBoxe a Z-Boxe pri Pošte na Hlavnej 105.',
      },
      {
        label: 'Pohostinstvo Fabiš',
        x: -386.0,
        z: -372.8,
        radius: 11,
        hint: 'Unikni Polícii SR a doruč balík ku krčme Fabiš na západe obce!',
      },
    ],
  },
  {
    id: 'zahoracky_drift',
    title: 'Záhorácky Drift Rally',
    subtitle: 'Pretek cez Hlavnú, Levársku a Športovú na čas!',
    reward: 1200,
    timeLimit: 115,
    steps: [
      {
        label: 'Štart: Hlavná ulica (Východ)',
        x: 316.0,
        z: 184.5,
        radius: 13,
        hint: 'Prejdi štartovacím checkpointom na východnej Hlavnej!',
      },
      {
        label: 'Levárska — pri RAJA PNEU',
        x: 185.0,
        z: -225.0,
        radius: 13,
        hint: 'Plný plyn hore po Levárskej okolo RAJA PNEU!',
      },
      {
        label: 'Kovian / Severná zákruta',
        x: 145.0,
        z: -515.0,
        radius: 14,
        hint: 'Prejdi okolo Kovianu a stoč to na západ k ihrisku!',
      },
      {
        label: 'ŠK Gajary — Športová',
        x: -102.0,
        z: -540.0,
        radius: 14,
        hint: 'Drift okolo štadióna ŠK Gajary a šprint späť do centra!',
      },
      {
        label: 'Cieľ: Kostol Zvestovania Pána',
        x: -24.0,
        z: 38.0,
        radius: 13,
        hint: 'Cieľová rovinka pred Kostolom Zvestovania Pána!',
      },
    ],
  },
  {
    id: 'ww2_bunker',
    title: 'Tajný Bunker LO vz. 37',
    subtitle: 'Vyzdvihni skrýšu z predvojnových bunkrov pri Morave a zbav sa Polície!',
    reward: 1500,
    timeLimit: 180,
    wantedOnStart: 2,
    steps: [
      {
        label: 'Bunker LV/147/A-160 Z',
        x: -395.4,
        z: -644.0,
        radius: 13,
        hint: 'Choď k betónovému bunkru LV/147 severozápadne od Gajar.',
      },
      {
        label: 'Bunker LV/238/A-160',
        x: 184.2,
        z: -992.0,
        radius: 14,
        hint: 'Pokračuj na sever k druhému bunkru LV/238 po poľných cestách!',
      },
      {
        label: 'RAJA PNEU — Pay & Spray',
        x: 185.4,
        z: -222.0,
        radius: 10,
        hint: 'Striasni Políciu! Vbehni do servisu RAJA PNEU a premaľuj auto.',
      },
    ],
  },
  {
    id: 'kral_gajar',
    title: 'Kráľ Gajar — Grand Tour',
    subtitle: 'Navštív legendárne miesta obce a staň sa legendou Záhoria!',
    reward: 2000,
    steps: [
      {
        label: 'DHZO Gajary (Hasiči)',
        x: 30.8,
        z: -62.4,
        radius: 10,
        hint: 'Zastav sa pred hasičskou zbrojnicou DHZO Gajary.',
      },
      {
        label: 'Dom smútku / Levárska',
        x: 218.0,
        z: -326.2,
        radius: 12,
        hint: 'Vybehni hore Levárskou k Domu smútku.',
      },
      {
        label: 'Pohostinstvo Matelko',
        x: -49.2,
        z: -600.2,
        radius: 12,
        hint: 'Pozdrav štamgastov pri Pohostinstve Matelko.',
      },
      {
        label: 'Spoločenský dom & Fontána',
        x: 88.1,
        z: -8.2,
        radius: 11,
        hint: 'Víťazný návrat do srdca Gajar pred Spoločenský dom!',
      },
    ],
  },
];

/** English texts by mission: title, subtitle, then label and hint of every step. */
const ENGLISH: Record<string, [string, string, ...[string, string][]]> = {
  pizza_kino: ['Hot Pizza from Kino', 'Deliver fresh pizza from Pizzeria Kino to the hungry people of Gajary!',
    ['Pizzeria Kino', 'Stop at Pizzeria Kino and pick up the hot pizzas.'],
    ['COOP Jednota Centre', 'Deliver the 1st pizza to the shop assistants at COOP Jednota.'],
    ['ŠK Gajary — football ground', 'Deliver the 2nd pizza to the footballers at the ŠK Gajary ground (along Športová)!'],
    ['Čermák Pub', 'The last delivery goes to the Čermák pub — hurry up!']],
  alzabox_run: ['Parcel from the AlzaBox', 'Pick up a mysterious parcel at Hlavná 105 and take it to the Fabiš pub!',
    ['AlzaBox / Post office (Hlavná 105)', 'Take the parcel from the lockers by the post office at Hlavná 105.'],
    ['Fabiš Pub', 'Escape the police and bring the parcel to the Fabiš pub in the west of the village!']],
  zahoracky_drift: ['Záhorie Drift Rally', 'A timed race along Hlavná, Levárska and Športová!',
    ['Start: Hlavná street (east)', 'Drive through the starting checkpoint on the eastern part of Hlavná!'],
    ['Levárska — by RAJA PNEU', 'Full throttle up Levárska past RAJA PNEU!'],
    ['Kovian / northern bend', 'Pass Kovian and turn west towards the football ground!'],
    ['ŠK Gajary — Športová', 'Drift round the ŠK Gajary ground and sprint back to the centre!'],
    ['Finish: Church of the Annunciation', 'The home straight in front of the church!']],
  ww2_bunker: ['The Secret Bunker LO vz. 37', 'Collect the stash from the pre-war bunkers by the Morava and shake off the police!',
    ['Bunker LV/147/A-160 Z', 'Go to the concrete bunker LV/147 north-west of Gajary.'],
    ['Bunker LV/238/A-160', 'Carry on north along the field tracks to the second bunker, LV/238!'],
    ['RAJA PNEU — Pay & Spray', 'Shake off the police! Pull into RAJA PNEU and respray the car.']],
  kral_gajar: ['King of Gajary — Grand Tour', 'Visit the legendary places of the village and become a legend of Záhorie!',
    ['DHZO Gajary (fire brigade)', 'Stop in front of the DHZO Gajary fire station.'],
    ['Funeral hall / Levárska', 'Drive up Levárska to the funeral hall.'],
    ['Matelko Pub', 'Say hello to the regulars at the Matelko pub.'],
    ['Community hall', 'A triumphant return to the heart of Gajary, to the community hall!']],
};

/** The mission with its texts in the player's language. */
export function missionInLanguage(m: MissionDef): MissionDef {
  const en = settings.lang === 'en' ? ENGLISH[m.id] : undefined;
  if (!en) return settings.lang === 'zah' ? { ...m, title: zah(m.title), subtitle: zah(m.subtitle), steps: m.steps.map((s) => ({ ...s, label: zah(s.label), hint: zah(s.hint) })) } : m;
  const [title, subtitle, ...steps] = en;
  return { ...m, title, subtitle, steps: m.steps.map((s, i) => ({ ...s, label: steps[i]?.[0] ?? s.label, hint: steps[i]?.[1] ?? s.hint })) };
}

export class MissionSystem {
  public readonly group = new THREE.Group();
  private current: MissionDef | null = null;
  private shown: { of: MissionDef; lang: string; text: MissionDef } | null = null;
  public stepIndex = 0;
  public timeLeft = 0;
  public completedCount = 0;

  /** The mission on offer: it moves on when a mission is finished or skipped, never when one is started, stopped or lost. */
  private get offered(): number {
    return settings.mission;
  }

  private set offered(n: number) {
    setSettings({ mission: n % GAJARY_MISSIONS.length });
  }

  private beaconMesh: THREE.Mesh;
  private ringMesh: THREE.Mesh;

  constructor() {
    // Tall glowing golden GTA checkpoint cylinder + pulsing ring
    this.beaconMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 58, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.beaconMesh.position.y = 29;

    this.ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.35, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    this.ringMesh.rotation.x = Math.PI / 2;
    this.ringMesh.position.y = 0.5;

    this.group.add(this.beaconMesh, this.ringMesh);
    this.group.visible = false;
  }

  /** The running mission, in the player's language. */
  public get activeMission(): MissionDef | null {
    if (!this.current) return null;
    if (this.shown?.of !== this.current || this.shown.lang !== settings.lang) this.shown = { of: this.current, lang: settings.lang, text: missionInLanguage(this.current) };
    return this.shown.text;
  }

  /** The mission that `start` would begin, with its place in the row. */
  public get offer(): { mission: MissionDef; no: number; of: number } {
    const i = this.offered % GAJARY_MISSIONS.length;
    return { mission: missionInLanguage(GAJARY_MISSIONS[i]), no: i + 1, of: GAJARY_MISSIONS.length };
  }

  public start(): MissionDef {
    this.current = GAJARY_MISSIONS[this.offered % GAJARY_MISSIONS.length];
    this.stepIndex = 0;
    this.timeLeft = this.current.timeLimit ?? 0;
    this.syncBeacon();
    return this.activeMission!;
  }

  /** Back to free roaming; the same mission stays on offer. Returns what was stopped. */
  public stop(): MissionDef | null {
    const was = this.activeMission;
    this.current = null;
    this.group.visible = false;
    return was;
  }

  /** Put the offered (or running) mission aside and offer the one after it. */
  public skip(): void {
    this.stop();
    this.offered++;
  }

  public getCurrentStep(): MissionStep | null {
    if (!this.activeMission) return null;
    return this.activeMission.steps[this.stepIndex] ?? null;
  }

  private syncBeacon(): void {
    const step = this.getCurrentStep();
    if (!step) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    this.group.position.set(step.x, 0, step.z);
  }

  public update(
    dt: number,
    time: number,
    px: number,
    pz: number
  ): {
    event: 'none' | 'step' | 'complete' | 'failed';
    reward?: number;
    missionTitle?: string;
    stepLabel?: string;
  } {
    if (!this.activeMission) return { event: 'none' };

    const step = this.getCurrentStep();
    if (!step) return { event: 'none' };

    // Animate beacon
    this.ringMesh.position.y = 0.55 + Math.sin(time * 4.5) * 0.25;
    const s = 1 + Math.sin(time * 4.5) * 0.08;
    this.ringMesh.scale.set(s, s, 1);

    // Timer countdown
    if (this.activeMission.timeLimit) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        const title = this.activeMission.title;
        this.current = null;
        this.group.visible = false;
        return { event: 'failed', missionTitle: title };
      }
    }

    // Distance check
    const dist = Math.hypot(px - step.x, pz - step.z);
    if (dist <= step.radius) {
      this.stepIndex++;
      if (this.stepIndex >= this.activeMission.steps.length) {
        const done = this.activeMission;
        this.offered++;
        this.current = null;
        this.group.visible = false;
        this.completedCount++;
        return {
          event: 'complete',
          reward: done.reward,
          missionTitle: done.title,
        };
      } else {
        this.syncBeacon();
        return {
          event: 'step',
          stepLabel: this.activeMission.steps[this.stepIndex].label,
        };
      }
    }

    return { event: 'none' };
  }
}
