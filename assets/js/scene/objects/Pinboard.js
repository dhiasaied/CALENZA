import * as THREE from 'three';
import { gsap } from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { quality } from '../../core/quality.js';
import { today } from '../../core/dates.js';
import { boardFilters, boardSorts } from '../../core/boardRules.js';
import { corkTexture, woodTexture } from '../textures/surfaces.js';
import { StickyNote } from './StickyNote.js';
import { solid } from './materials.js';

/** Cork board. Notes can be ticked, opened, and dragged into a new order. */
export class Pinboard {
    name = 'pinboard';
    notes = new Map();
    view = { filter: 'pinned', project: '', sort: 'next', page: 0 };
    held = null;
    arrived = false;

    constructor(ctx, compact) {
        this.ctx = ctx;
        [this.cols, this.rows, this.w, this.h, this.size] = compact ? [2, 3, 7.4, 10.4, 2.75] : [4, 2, 14.8, 7.9, 2.85];
        this.perPage = this.cols * this.rows;
        this.group = new THREE.Group();

        this.cork = corkTexture(this.w, this.h, quality.tier === 'high' ? 110 : 80);
        const surface = new THREE.Mesh(new THREE.PlaneGeometry(this.w, this.h), new THREE.MeshStandardMaterial({ map: this.cork.texture, bumpMap: this.cork.texture, bumpScale: 1.2, roughness: 1 }));
        surface.receiveShadow = true;
        this.group.add(surface);

        const wood = new THREE.MeshStandardMaterial({ map: woodTexture('#cf9a61', '#93602f', 8), roughness: 0.55 });
        const rail = 0.3;
        for (const s of [-1, 1]) {
            this.group.add(solid(new RoundedBoxGeometry(this.w + rail * 2, rail, 0.42, 3, 0.07), wood, 0, s * (this.h / 2 + rail / 2), 0.06));
            const post = solid(new RoundedBoxGeometry(this.h, rail, 0.42, 3, 0.07), wood, s * (this.w / 2 + rail / 2), 0, 0.055);
            post.rotation.z = Math.PI / 2;
            this.group.add(post);
        }
    }

    get bounds() { return { x: 0, y: 0, w: this.w + 0.6, h: this.h + 0.6 }; }

    #slot(i) {
        const sx = this.w / (this.cols + 0.12);
        const sy = this.h / (this.rows + 0.04);
        const jitter = Math.sin(i * 12.9) * 0.06;
        return {
            x: ((i % this.cols) - (this.cols - 1) / 2) * sx + jitter,
            y: ((this.rows - 1) / 2 - Math.floor(i / this.cols)) * sy + this.size * 0.45 - Math.cos(i * 7.3) * 0.05,
            tilt: Math.sin(i * 4.7 + 1) * 0.045,
        };
    }

    /** Every task the current filters let through, in display order. */
    list() {
        const { filter, project, sort } = this.view;
        return this.ctx.store.all().filter((t) => boardFilters[filter](t) && (!project || t.project === project)).sort(boardSorts[sort]);
    }

    setView(changes) {
        Object.assign(this.view, { page: 0 }, changes);
        this.refresh();
    }

    refresh() {
        const list = this.list();
        this.pages = Math.max(1, Math.ceil(list.length / this.perPage));
        this.view.page = Math.min(this.view.page, this.pages - 1);
        const shown = list.slice(this.view.page * this.perPage, (this.view.page + 1) * this.perPage);
        const ids = new Set(shown.map((t) => t.id));

        for (const [id, item] of this.notes) if (!ids.has(id)) this.#dropOff(id, item);
        shown.forEach((task, i) => {
            const slot = this.#slot(i);
            let item = this.notes.get(task.id);
            const isNew = !item;
            if (isNew) {
                item = { note: new StickyNote({ size: this.size, pin: parseInt(task.id.slice(-2), 16), pinScale: 0.32 }) };
                this.notes.set(task.id, item);
                this.group.add(item.note.group);
            }
            item.task = task;
            item.slot = i;
            item.note.show('board', task, today());
            if (isNew) this.#pinUp(item, slot, i);
            else if (this.held?.item !== item) this.#settleAt(item, slot);
        });
        this.ctx.emit('board', { total: list.length, page: this.view.page, pages: this.pages });
        this.ctx.wake(0.3, true);
    }

    #animate(target, vars) {
        return gsap.to(target, { ...vars, overwrite: 'auto', onUpdate: () => this.ctx.wake(0.1, true) });
    }

    #pinUp(item, slot, i) {
        const { group } = item.note;
        group.position.set(slot.x, slot.y, 0.04);
        group.rotation.set(0, 0, slot.tilt);
        if (!this.arrived || quality.reducedMotion) return;
        group.position.z = 5;
        group.rotation.x = -0.5;
        group.visible = false;
        const delay = i * 0.055;
        gsap.delayedCall(delay, () => { group.visible = true; });
        this.#animate(group.position, { z: 0.04, duration: 0.5, delay, ease: 'power3.in' });
        this.#animate(group.rotation, { x: 0, duration: 0.45, delay: delay + 0.2, ease: 'power2.out' });
        gsap.from(group.rotation, { z: slot.tilt + 0.22, duration: 0.9, delay: delay + 0.35, ease: 'elastic.out(1, 0.5)' });
        gsap.delayedCall(delay + 0.5, () => this.ctx.sound.pin());
    }

    #settleAt(item, slot) {
        const { position, rotation } = item.note.group;
        const d = quality.reducedMotion ? 0 : 0.45;
        this.#animate(position, { x: slot.x, y: slot.y, z: 0.04, duration: d, ease: 'power3.out' });
        this.#animate(rotation, { x: 0, duration: d, ease: 'power2.out' });
        this.#animate(rotation, { z: slot.tilt, duration: d * 1.6, ease: 'back.out(3)' });
    }

    #dropOff(id, item) {
        this.notes.delete(id);
        const { group } = item.note;
        gsap.killTweensOf([group.position, group.rotation]);
        if (quality.reducedMotion || !this.arrived) { item.note.dispose(); return; }
        const state = { o: 1 };
        this.#animate(group.position, { y: group.position.y - 5, z: 1.6, duration: 0.6, ease: 'power2.in' });
        this.#animate(group.rotation, { z: 0.7 - item.slot * 0.15, duration: 0.6 });
        gsap.to(state, { o: 0, duration: 0.25, delay: 0.35, onUpdate: () => { item.note.opacity = state.o; }, onComplete: () => { item.note.dispose(); this.ctx.wake(0.1, true); } });
    }

    enter() {
        if (this.arrived) return;
        this.arrived = true;
        [...this.notes.values()].forEach((item) => this.#pinUp(item, this.#slot(item.slot), item.slot));
    }

    pick(p) {
        let best = null;
        for (const item of this.notes.values()) {
            const { position, rotation } = item.note.group;
            const dx = p.x - position.x;
            const dy = p.y - position.y;
            const x = (dx * Math.cos(-rotation.z) - dy * Math.sin(-rotation.z)) / this.size;
            const y = (dx * Math.sin(-rotation.z) + dy * Math.cos(-rotation.z)) / this.size;
            if (Math.abs(x) < 0.5 && y < 0.1 && y > -0.94) best = { item, type: x > 0.22 && y < -0.66 ? 'toggle' : 'note', cursor: 'pointer', drag: 'hold' };
        }
        return best;
    }

    hover(hit) {
        const item = hit?.item ?? null;
        if (item === this.hovered || this.held) return;
        for (const it of [this.hovered, item]) {
            if (it && this.notes.has(it.task.id)) this.#animate(it.note.group.rotation, { x: it === item ? -0.07 : 0, duration: 0.35, ease: 'power2.out' });
        }
        this.hovered = item;
    }

    press(hit, p) {
        const { position } = hit.item.note.group;
        this.held = { item: hit.item, dx: position.x - p.x, dy: position.y - p.y, moved: false };
    }

    drag(p) {
        const { held } = this;
        if (!held) return;
        const { position, rotation } = held.item.note.group;
        if (!held.moved) {
            held.moved = true;
            gsap.killTweensOf([position, rotation]);
            this.#animate(position, { z: 0.85, duration: 0.2 });
        }
        const x = THREE.MathUtils.clamp(p.x + held.dx, -this.w / 2, this.w / 2);
        const y = THREE.MathUtils.clamp(p.y + held.dy, -this.h / 2 + 1, this.h / 2 + 0.3);
        rotation.z += (THREE.MathUtils.clamp((position.x - x) * 1.2, -0.35, 0.35) - rotation.z) * 0.25;
        rotation.x = -0.12;
        position.x = x;
        position.y = y;
        this.ctx.wake(0.1, true);
    }

    release(cancelled) {
        const { held } = this;
        this.held = null;
        if (!held?.moved) return;
        const { item } = held;
        const { position } = item.note.group;
        const slots = [...this.notes.values()].map((it) => it.slot);
        const to = cancelled ? item.slot : slots.reduce((a, b) => {
            const d = (i) => { const s = this.#slot(i); return Math.hypot(s.x - position.x, s.y - position.y); };
            return d(b) < d(a) ? b : a;
        });
        this.ctx.sound.pin();
        if (to === item.slot) { this.#settleAt(item, this.#slot(item.slot)); return; }
        const ids = this.list().map((t) => t.id);
        const offset = this.view.page * this.perPage;
        ids.splice(offset + to, 0, ...ids.splice(offset + item.slot, 1));
        this.view.sort = 'manual';
        this.ctx.emit('reorder', ids);
    }

    tap(hit) {
        if (hit.type === 'toggle') this.ctx.emit('toggle', hit.item.task);
        else this.ctx.emit('open', { day: hit.item.task.date, task: hit.item.task });
    }

    dispose() {
        this.notes.forEach((i) => { gsap.killTweensOf([i.note.group.position, i.note.group.rotation]); i.note.dispose(); });
        this.cork.dispose();
    }
}
