import * as THREE from 'three';
import { gsap } from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { quality } from '../../core/quality.js';
import { addDays, today, weekStart } from '../../core/dates.js';
import { PaperTexture } from '../textures/draw.js';
import { PAGE, drawPlannerPage } from '../textures/plannerPage.js';
import { BendableSheet } from './bend.js';
import { card, metal, paper, solid } from './materials.js';

const W = PAGE.w / 100;
const H = PAGE.h / 100;
const LIFT = 0.16;

/** Ring-bound week planner: Monday to Thursday on the left, Friday to Sunday on the right. */
export class Planner {
    name = 'week';
    motion = null;
    side = 'left';

    constructor(ctx, compact) {
        this.ctx = ctx;
        this.compact = compact;
        this.start = weekStart(today());
        this.group = new THREE.Group();
        this.images = Array.from({ length: 4 }, () => new PaperTexture(PAGE.w, PAGE.h, quality.paperDensity / 100));
        const cover = new THREE.MeshPhysicalMaterial({ color: '#1f4a3a', roughness: 0.62, sheen: 0.4, sheenColor: '#8fc0a8' });

        const half = (side) => {
            const pivot = new THREE.Group();
            pivot.add(solid(new RoundedBoxGeometry(W + 0.3, H + 0.5, 0.14, 3, 0.07), cover, side * (W / 2 + 0.17), 0, -0.12));
            for (let i = 0; i < 5; i++) pivot.add(solid(new THREE.BoxGeometry(W + 0.02 - i * 0.012, H + 0.02, 0.018), card, side * (W / 2 + 0.05 - i * 0.012), 0, -0.02 + i * 0.026));
            const page = new THREE.Mesh(this.#archedPage(side), paper());
            page.receiveShadow = page.castShadow = true;
            page.position.set((side * W) / 2, 0, LIFT - 0.03);
            pivot.add(page);
            this.group.add(pivot);
            return { pivot, page };
        };
        this.left = half(-1);
        this.right = half(1);
        [this.left.image, this.right.image] = this.images;
        this.#apply();

        const back = paper();
        back.side = THREE.BackSide;
        this.turner = new BendableSheet(W, H, quality.segments, { front: paper(), back, originX: W / 2 });
        this.turner.group.position.z = LIFT + 0.02;
        this.turner.group.visible = false;
        this.group.add(this.turner.group);

        const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.27, 0.042, 12, 36), metal, 32);
        const m = new THREE.Matrix4();
        for (let i = 0; i < 32; i++) {
            m.makeRotationX(Math.PI / 2 + 0.1).setPosition(0, H / 2 - 0.28 - Math.floor(i / 2) * 0.496 + (i % 2 ? 0.05 : -0.05), 0.12);
            rings.setMatrixAt(i, m);
        }
        rings.castShadow = true;
        this.group.add(rings);
    }

    /** On phones the camera reads one page at a time. */
    get bounds() {
        if (this.compact) return { x: (this.side === 'left' ? -1 : 1) * (W / 2), y: 0, w: W + 0.3, h: H + 0.5 };
        return { x: 0, y: 0, w: W * 2 + 0.7, h: H + 0.5 };
    }

    /** Real pages rise from the rings and settle towards the edge. */
    #archedPage(side) {
        const g = new THREE.PlaneGeometry(W, H, 36, 1);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
            const t = (side * p.getX(i)) / W + 0.5; // 0 at the rings, 1 at the outer edge
            p.setZ(i, 0.2 * (1 - Math.exp(-9 * t)) * Math.exp(-2.4 * t));
        }
        g.computeVertexNormals();
        return g;
    }

    #apply() {
        for (const h of [this.left, this.right]) {
            const first = !h.page.material.map;
            h.page.material.map = h.image.texture;
            if (first) h.page.material.needsUpdate = true;
        }
    }

    #print(image, start, side) {
        const tasks = this.ctx.store.all().filter((t) => t.date >= start && t.date <= addDays(start, 6));
        const days = (side === 'left' ? [0, 1, 2, 3] : [4, 5, 6]).map((n) => addDays(start, n));
        const summary = side === 'right' ? { total: tasks.length, done: tasks.filter((t) => t.done).length } : null;
        image.hits = image.draw((ctx) => drawPlannerPage(ctx, { days, tasks, today: today(), summary, compact: this.compact }));
    }

    refresh() {
        this.settle();
        this.#print(this.left.image, this.start, 'left');
        this.#print(this.right.image, this.start, 'right');
        this.ctx.wake(0.3);
    }

    /** The book opens towards you the moment you arrive. */
    enter() {
        if (quality.reducedMotion) return;
        const state = { a: 0.95 };
        this.opening?.kill();
        const pose = () => {
            this.left.pivot.rotation.y = state.a;
            this.right.pivot.rotation.y = -state.a;
            this.ctx.wake(0.1, true);
        };
        pose();
        this.opening = gsap.to(state, { a: 0, duration: 1, ease: 'power3.out', onUpdate: pose });
    }

    goTo(start) {
        this.settle();
        if (start === this.start) return;
        const forward = start > this.start;
        const [newLeft, newRight] = this.images.filter((i) => i !== this.left.image && i !== this.right.image);
        this.#print(newLeft, start, 'left');
        this.#print(newRight, start, 'right');
        const { left, right, turner } = this;
        const setMap = (mesh, image) => {
            const first = !mesh.material.map;
            mesh.material.map = image.texture;
            if (first) mesh.material.needsUpdate = true;
        };
        // One physical page: its front is a right-hand page, its back the next left-hand page.
        if (forward) {
            setMap(turner.front, right.image);
            setMap(turner.back, newLeft);
            right.image = newRight;
        } else {
            setMap(turner.front, newRight);
            setMap(turner.back, left.image);
            left.image = newLeft;
        }
        this.#apply();
        this.start = start;
        this.ctx.emit('week', start);
        this.ctx.sound.page();

        const state = { a: forward ? 0 : Math.PI };
        const pose = () => {
            turner.bend({ nx: 1, ny: 0, c: 0, angle: Math.max(0.0001, state.a), radius: 0.012 + Math.sin(state.a) * 1.5 });
            this.ctx.wake(0.1, true);
        };
        pose();
        turner.group.visible = true;
        this.motion = gsap.to(state, {
            a: forward ? Math.PI : 0,
            duration: quality.reducedMotion ? 0.2 : 0.95,
            ease: 'power2.inOut',
            onUpdate: pose,
            onComplete: () => {
                left.image = newLeft;
                right.image = newRight;
                this.#apply();
                turner.group.visible = false;
                this.motion = null;
                this.ctx.wake(0.2, true);
            },
        });
    }

    settle() { this.motion?.progress(1); }

    pick(p) {
        if (this.motion || Math.abs(p.x) > W || Math.abs(p.y) > H / 2) return null;
        const half = p.x < 0 ? this.left : this.right;
        const x = (p.x < 0 ? p.x + W : p.x) * 100;
        const y = (H / 2 - p.y) * 100;
        const hit = half.image.hits?.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
        return hit ? { ...hit, cursor: 'pointer' } : null;
    }

    tap(hit) {
        if (hit.type === 'toggle') this.ctx.emit('toggle', hit.task);
        else if (hit.type === 'edit') this.ctx.emit('open', { day: hit.task.date, task: hit.task });
        else this.ctx.emit('open', { day: hit.day });
    }

    dispose() {
        this.settle();
        this.opening?.kill();
        this.images.forEach((i) => i.dispose());
        this.turner.dispose();
    }
}
