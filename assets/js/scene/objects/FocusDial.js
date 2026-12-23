import * as THREE from 'three';
import { gsap } from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { quality } from '../../core/quality.js';
import { dialTexture } from '../textures/surfaces.js';
import { solid } from './materials.js';

const R = 3.5;
const lathe = (points, segments = 96) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments).rotateX(Math.PI / 2);

/** Wind-up kitchen timer. Turning the red knob sets the minutes; it creeps back as time runs. */
export class FocusDial {
    name = 'focus';

    constructor(ctx) {
        this.ctx = ctx;
        this.group = new THREE.Group();
        const steel = new THREE.MeshStandardMaterial({ color: '#dddbd4', metalness: 1, roughness: 0.34 });

        // Knurled rim: a cylinder whose radius ripples like machined teeth.
        const rim = new THREE.CylinderGeometry(R, R * 1.02, 0.62, quality.tier === 'low' ? 360 : 900, 1, true).rotateX(Math.PI / 2);
        const p = rim.attributes.position;
        for (let i = 0; i < p.count; i++) {
            const a = Math.atan2(p.getY(i), p.getX(i));
            const k = 1 + 0.0045 * Math.sin(a * 150);
            p.setX(i, p.getX(i) * k);
            p.setY(i, p.getY(i) * k);
        }
        rim.computeVertexNormals();
        this.group.add(solid(rim, steel, 0, 0, 0.31));
        this.group.add(solid(lathe([[R * 1.0, 0.56], [R * 0.985, 0.66], [R * 0.95, 0.7], [R * 0.915, 0.68], [R * 0.9, 0.58]]), steel));

        this.face = dialTexture(quality.tier === 'high' ? 1400 : 1000);
        const face = new THREE.Mesh(new THREE.CircleGeometry(R * 0.915, 96), new THREE.MeshStandardMaterial({ map: this.face.texture, roughness: 0.6 }));
        face.position.z = 0.58;
        face.receiveShadow = true;
        this.group.add(face);

        const red = new THREE.MeshPhysicalMaterial({ color: '#c3161c', roughness: 0.36, clearcoat: 0.8, clearcoatRoughness: 0.22 });
        this.knob = new THREE.Group();
        this.knob.position.z = 0.6;
        this.knob.add(solid(lathe([[2.08, 0], [2.1, 0.1], [2.06, 0.26], [1.98, 0.36], [1.86, 0.41], [1.2, 0.47], [0, 0.49]].map(([x, y]) => [x, y])), red));
        this.knob.add(solid(new RoundedBoxGeometry(0.74, 3.86, 0.62, 5, 0.2), red, 0, 0, 0.52));
        this.knob.add(solid(new RoundedBoxGeometry(0.17, 1.02, 0.1, 3, 0.045), new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.4 }), 0, 1.28, 0.81));
        this.group.add(this.knob);

        this.minutes = ctx.timer.left / 60;
        this.#turn();
    }

    get bounds() { return { x: 0, y: 0, w: R * 2.06, h: R * 2.06 }; }

    #turn() { this.knob.rotation.z = -(this.minutes / 60) * Math.PI * 2; }

    refresh() {
        const target = this.ctx.timer.left / 60;
        if (Math.abs(target - this.minutes) < 0.001) return;
        gsap.to(this, {
            minutes: target,
            duration: this.gripping ? 0.08 : Math.abs(target - this.minutes) < 0.1 ? 0.2 : 0.55,
            ease: 'power2.out',
            overwrite: true,
            onUpdate: () => { this.#turn(); this.ctx.wake(0.1, true); },
        });
    }

    enter() {
        if (quality.reducedMotion) return;
        gsap.killTweensOf(this);
        this.minutes = 0;
        this.#turn();
        gsap.to(this, { minutes: this.ctx.timer.left / 60, duration: 1.1, delay: 0.1, ease: 'back.out(1.2)', overwrite: true, onUpdate: () => { this.#turn(); this.ctx.wake(0.1, true); } });
    }

    pick(p) {
        const d = Math.hypot(p.x, p.y);
        if (d > R || this.ctx.timer.running) return d <= R ? { type: 'locked', cursor: 'not-allowed' } : null;
        return { type: 'dial', cursor: 'grab', drag: 'now' };
    }

    press(hit, p) {
        if (hit.type !== 'dial') return;
        this.gripping = true;
        this.drag(p);
    }

    drag(p) {
        if (!this.gripping || Math.hypot(p.x, p.y) < 0.25) return;
        const clockwise = (Math.atan2(p.x, p.y) / (Math.PI * 2) + 1) % 1;
        const minutes = Math.round(clockwise * 60) || 60;
        if (minutes === this.ctx.timer.minutes) return;
        this.ctx.sound.click();
        this.ctx.timer.setMinutes(minutes);
    }

    release() { this.gripping = false; }
    tap(hit) { if (hit.type === 'locked') this.ctx.emit('toast', 'Pause the timer to turn the dial.'); }

    dispose() {
        gsap.killTweensOf(this);
        this.face.dispose();
    }
}
