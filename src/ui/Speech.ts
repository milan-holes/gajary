import * as THREE from 'three';
import type { Speech } from '../entities/PlayerAndPeds';

/** Speech bubbles above people's heads. */
export class SpeechBubbles {
  private readonly root = document.getElementById('speech')!;
  private readonly pool: HTMLElement[] = [];
  private readonly at = new THREE.Vector3();

  public update(list: Speech[], camera: THREE.Camera, land: { at(x: number, z: number): number } | null = null): void {
    let n = 0;
    for (const s of list) {
      this.at.set(s.x, s.y + (land?.at(s.x, s.z) ?? 0), s.z).project(camera);
      if (this.at.z > 1 || Math.abs(this.at.x) > 1.05 || Math.abs(this.at.y) > 1.05) continue;
      const e = (this.pool[n] ??= this.root.appendChild(document.createElement('div')));
      n++;
      if (e.textContent !== s.text) e.textContent = s.text;
      e.className = s.tag ? (s.mate ? 'tag mate' : 'tag') : '';
      e.hidden = false;
      e.style.transform = `translate(-50%, -100%) translate(${((this.at.x + 1) / 2) * window.innerWidth}px, ${((1 - this.at.y) / 2) * window.innerHeight}px)`;
    }
    for (let i = n; i < this.pool.length; i++) this.pool[i].hidden = true;
  }
}
