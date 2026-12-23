import * as THREE from 'three';
import { gsap } from 'gsap';
import { quality } from '../../core/quality.js';
import { addMonths, compareMonths, monthOf, today } from '../../core/dates.js';
import { PaperTexture, random } from '../textures/draw.js';
import { calendarLayout, drawCalendarSheet } from '../textures/calendarSheet.js';
import { BendableSheet, bendPoint } from './bend.js';
import { StickyNote } from './StickyNote.js';
import { card, darkMetal, paper, solid } from './materials.js';

const TILT = 0.22; // The tear line leans, so the sheet comes off corner first.
const FLAT = { nx: Math.cos(TILT), ny: -Math.sin(TILT), c: 0, angle: 0, radius: 2 };
const Z = new THREE.Vector3(0, 0, 1);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** One printed month with its pinned notes. The notes ride on the paper while it bends. */
class MonthSheet {
    key = '';
    hits = [];
    notes = new Map();

    constructor(layout, compact) {
        this.layout = layout;
        this.compact = compact;
        this.w = layout.w / 100;
        this.h = layout.h / 100;
        this.image = new PaperTexture(layout.w, layout.h, (quality.paperDensity / 100) * (compact ? 0.86 : 1));
        const back = paper();
        back.color.set('#f1eee6');
        back.side = THREE.BackSide;
        this.sheet = new BendableSheet(this.w, this.h, quality.segments, { front: paper(this.image.texture), back });
        // The sheet turns around its top-left corner, the last place where it is still attached.
        this.pivot = new THREE.Group();
        this.pivot.position.set(-this.w / 2, this.h / 2, 0);
        this.sheet.group.position.set(this.w / 2, -this.h / 2, 0);
        this.pivot.add(this.sheet.group);
        this.pose(0, 0);
    }

    print(month, tasks) {
        const now = today();
        const key = JSON.stringify([month, now, tasks]);
        if (key === this.key) return;
        this.key = key;
        this.month = month;
        this.hits = this.image.draw((ctx) => drawCalendarSheet(ctx, { layout: this.layout, month, tasks, today: now, compact: this.compact }));

        const wanted = new Map(this.hits.filter((h) => h.note).map((h) => [h.note.id, h]));
        for (const [id, entry] of this.notes) {
            if (!wanted.has(id)) {
                entry.note.dispose();
                this.notes.delete(id);
            }
        }
        for (const [id, cell] of wanted) {
            const size = Math.min(cell.w * this.layout.noteW, cell.h * 0.86) / 100;
            let entry = this.notes.get(id);
            if (!entry) {
                entry = { note: new StickyNote({ size, texture: 192, pinScale: 0.5 }), tilt: (parseInt(id.slice(0, 4), 16) / 65535 - 0.5) * 0.14, drop: 0 };
                this.sheet.group.add(entry.note.group);
                this.notes.set(id, entry);
            }
            entry.note.group.scale.setScalar(size / entry.note.size);
            entry.x = (cell.x + cell.w * this.layout.noteX) / 100 - this.w / 2;
            entry.y = this.h / 2 - (cell.y + cell.h * 0.1) / 100;
            entry.note.show('mini', cell.note);
        }
        this.pose(this.tear, this.fall);
    }

    /** `tear` 0→1 pulls the sheet off the binding, `fall` 0→1 drops it out of view. */
    pose(tear, fall) {
        this.tear = tear;
        this.fall = fall;
        const top = this.w / 2 - tear * this.w;
        const bend = {
            ...FLAT,
            c: FLAT.nx * top + FLAT.ny * (this.h / 2),
            angle: 0.85 * Math.min(1, tear * 5) * (1 - 0.5 * tear) * (1 - 0.45 * fall),
        };
        this.sheet.bend(bend);
        this.pivot.rotation.z = -0.16 * tear ** 3 - 0.95 * smooth(0, 1, fall);
        this.pivot.position.set(-this.w / 2 - 1.6 * fall, this.h / 2 - (this.h + 6) * fall ** 1.7, this.lift + 1.4 * smooth(0, 0.4, fall));

        const opacity = 1 - smooth(0.62, 1, fall);
        for (const mesh of [this.sheet.front, this.sheet.back]) {
            mesh.material.transparent = opacity < 1;
            mesh.material.opacity = opacity;
        }
        this.sheet.front.castShadow = tear > 0;
        for (const { note, x, y, tilt, drop } of this.notes.values()) {
            const { group } = note;
            const turn = bendPoint(group.position, x, y, bend);
            const normal = new THREE.Vector3(-bend.nx * Math.sin(turn), -bend.ny * Math.sin(turn), Math.cos(turn));
            // A stiff note bridges the curve of the sheet, so it stands off a little while the paper bends.
            group.position.addScaledVector(normal, 0.018 + 0.07 * Math.min(1, tear * 8) + drop);
            group.quaternion.setFromUnitVectors(Z, normal).multiply(new THREE.Quaternion().setFromAxisAngle(Z, tilt + drop * 0.12));
            note.opacity = opacity;
        }
    }

    lift = 0;

    /** Notes on the sheet below stay hidden until the sheet above has lifted off them. */
    uncover(above) {
        const top = this.w / 2 - (above ? above.tear : 0) * this.w;
        const c = FLAT.nx * top + FLAT.ny * (this.h / 2);
        for (const { note, x, y } of this.notes.values()) {
            note.group.visible = Boolean(above) && (above.fall > 0.15 || x * FLAT.nx + y * FLAT.ny - c > 0.9);
        }
    }

    reveal() { this.notes.forEach(({ note }) => { note.group.visible = true; }); }

    dispose() {
        this.notes.forEach((e) => e.note.dispose());
        this.sheet.dispose();
        this.image.dispose();
    }
}

/** Wire-bound wall calendar. Pull the corner to tear a month off; months can also fly back on. */
export class WallCalendar {
    name = 'calendar';
    motion = null;
    grip = null;

    constructor(ctx, compact) {
        this.ctx = ctx;
        this.layout = calendarLayout(compact);
        this.w = this.layout.w / 100;
        this.h = this.layout.h / 100;
        this.month = monthOf(today());
        this.group = new THREE.Group();

        this.current = new MonthSheet(this.layout, compact);
        this.spare = new MonthSheet(this.layout, compact);
        this.#stack();
        this.group.add(this.spare.pivot, this.current.pivot);

        // The remaining months and the backing card, each peeking out a little lower.
        for (let i = 0; i < 6; i++) {
            this.group.add(solid(new THREE.BoxGeometry(this.w - 0.02 * i, this.h, 0.012), card, (i % 2 ? 0.012 : -0.01), -0.028 * (i + 1), -0.03 - i * 0.02));
        }
        this.group.add(solid(new THREE.BoxGeometry(this.w + 0.06, this.h + 0.08, 0.05), card, 0, -0.16, -0.19));
        this.#binding();

        this.highlight = new THREE.Mesh(
            new THREE.PlaneGeometry(1, 1),
            new THREE.MeshBasicMaterial({ color: '#d3942c', transparent: true, opacity: 0, depthWrite: false }),
        );
        this.group.add(this.highlight);

        this.crumbs = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.07, 0.045), new THREE.MeshStandardMaterial({ color: '#fbf8ee', side: THREE.DoubleSide }), 34);
        this.crumbs.frustumCulled = false;
        this.crumbs.visible = false;
        this.group.add(this.crumbs);
    }

    get bounds() { return { x: 0, y: 0.1, w: this.w, h: this.h + 0.55 }; }

    #stack() {
        this.current.lift = 0.02;
        this.spare.lift = 0;
        this.current.pose(0, 0);
        this.spare.pose(0, 0);
        this.current.reveal();
        this.spare.uncover(null);
        this.#planAhead();
    }

    /** Prints next month while nothing moves, so pulling the corner never has to wait. */
    #planAhead() {
        clearTimeout(this.ahead);
        this.ahead = setTimeout(() => {
            if (this.motion || this.grip) return;
            this.#prepare(addMonths(this.month, 1));
            this.spare.uncover(null);
        }, 700);
    }

    #binding() {
        const loop = new THREE.TorusGeometry(0.165, 0.022, 10, 26);
        const wires = new THREE.InstancedMesh(loop, darkMetal, 44);
        const m = new THREE.Matrix4();
        const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2 - 0.16);
        for (let i = 0; i < 44; i++) {
            const x = -this.w / 2 + 0.215 + Math.floor(i / 2) * 0.453 + (i % 2 ? 0.09 : 0);
            m.makeTranslation(x, this.h / 2 + 0.06, -0.02).multiply(turn);
            wires.setMatrixAt(i, m);
        }
        wires.castShadow = true;
        this.group.add(wires);
    }

    refresh() {
        this.#planAhead();
        const tasks = this.ctx.store.all();
        const near = (m) => tasks.filter((t) => Math.abs(compareMonths(monthOf(t.date), m)) <= 1);
        const known = new Set(this.current.notes.keys());
        const wasPrinted = Boolean(this.current.key);
        this.current.print(this.month, near(this.month));
        if (wasPrinted) {
            for (const [id, entry] of this.current.notes) if (!known.has(id)) this.#dropNote(entry);
        }
        this.ctx.wake(0.3, true);
    }

    #dropNote(entry) {
        entry.drop = 1.6;
        const sheet = this.current;
        gsap.to(entry, {
            drop: 0, duration: 0.5, delay: 0.25, ease: 'power3.in',
            onUpdate: () => { sheet.pose(sheet.tear, sheet.fall); this.ctx.wake(0.1, true); },
            onComplete: () => this.ctx.sound.pin(),
        });
    }

    /** Prints the month that waits underneath, before anyone pulls the corner. */
    #prepare(month) {
        this.spare.print(month, this.ctx.store.all().filter((t) => Math.abs(compareMonths(monthOf(t.date), month)) <= 1));
    }

    goTo(target) {
        this.settle();
        const direction = Math.sign(compareMonths(target, this.month));
        if (!direction) return;
        this.#prepare(target);
        this.#hover(null);
        this.month = target;
        if (direction > 0) this.#tearOff();
        else this.#flyBack();
        this.ctx.emit('month', target);
    }

    #tearOff(from = 0) {
        const { current: sheet, spare } = this;
        const state = { tear: from, fall: 0 };
        this.current = spare;
        this.spare = sheet;
        this.ctx.sound.tear();
        const slow = quality.reducedMotion ? 0.25 : 1;
        this.motion = gsap.timeline({
            onUpdate: () => { sheet.pose(state.tear, state.fall); spare.uncover(sheet); this.#scatter(state); this.ctx.wake(0.1, true); },
            onComplete: () => { this.motion = null; this.crumbs.visible = false; this.#stack(); this.ctx.wake(0.2, true); },
        })
            .to(state, { tear: 1, duration: 0.75 * (1 - from * 0.6) * slow, ease: 'power1.inOut' })
            .to(state, { fall: 1, duration: 1 * slow, ease: 'power1.in' }, `-=${0.2 * slow}`);
    }

    #flyBack() {
        const { current: below, spare: sheet } = this;
        this.current = sheet;
        this.spare = below;
        sheet.lift = 0.02;
        below.lift = 0;
        below.pose(0, 0);
        const state = { tear: 1, fall: 1 };
        sheet.pose(1, 1);
        sheet.reveal();
        this.ctx.sound.page();
        const slow = quality.reducedMotion ? 0.25 : 1;
        this.motion = gsap.timeline({
            onUpdate: () => { sheet.pose(state.tear, state.fall); below.uncover(sheet); this.ctx.wake(0.1, true); },
            onComplete: () => { this.motion = null; this.#stack(); this.ctx.wake(0.2, true); },
        })
            .to(state, { fall: 0, duration: 0.75 * slow, ease: 'power2.out' })
            .to(state, { tear: 0, duration: 0.6 * slow, ease: 'power2.inOut' }, `-=${0.2 * slow}`);
    }

    /** Finishes any running motion at once, so quick clicks never fight each other. */
    settle() {
        this.motion?.progress(1);
        this.motion = null;
    }

    /** Paper crumbs fall from the binding as the tear line passes. */
    #scatter({ tear, fall }) {
        const rnd = random(5);
        const time = tear + fall * 1.6;
        const m = new THREE.Matrix4();
        const euler = new THREE.Euler();
        this.crumbs.visible = true;
        for (let i = 0; i < this.crumbs.count; i++) {
            const at = rnd();
            const age = Math.max(0, time - at);
            const drift = rnd() - 0.5;
            euler.set(age * 9 * rnd(), age * 7, drift * 6);
            m.makeRotationFromEuler(euler);
            const s = age > 0 ? Math.max(0, 1 - age * 0.55) : 0;
            m.scale(new THREE.Vector3(s, s, s));
            m.setPosition(this.w / 2 - at * this.w + drift * age * 1.6, this.h / 2 - 0.05 - age * age * 4.5, 0.2 + rnd() * age);
            this.crumbs.setMatrixAt(i, m);
        }
        this.crumbs.instanceMatrix.needsUpdate = true;
    }

    /** Where a day's note hangs, in world space. */
    dayPoint(day) {
        const cell = this.current.hits.find((h) => h.day === day);
        if (!cell) return null;
        return this.group.localToWorld(new THREE.Vector3((cell.x + cell.w * 0.6) / 100 - this.w / 2, this.h / 2 - (cell.y + cell.h * 0.45) / 100, 0));
    }

    // Pointer handling: `p` is the pointer on the calendar's own plane.
    pick(p) {
        const x = (p.x + this.w / 2) * 100;
        const y = (this.h / 2 - p.y) * 100;
        const { w, h, foot } = this.layout;
        if (x < 0 || y < 0 || x > w || y > h || this.motion) return null;
        if (x > w - 260 && y > h - foot * 1.5) return { type: 'corner', cursor: 'grab', drag: 'now' };
        const hit = this.current.hits.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
        return hit ? { ...hit, cursor: 'pointer' } : null;
    }

    hover(hit) { this.#hover(hit); }

    #hover(hit) {
        const day = hit?.type === 'day' ? hit : null;
        if (day) {
            this.highlight.scale.set(day.w / 100 - 0.03, day.h / 100 - 0.03, 1);
            this.highlight.position.set((day.x + day.w / 2) / 100 - this.w / 2, this.h / 2 - (day.y + day.h / 2) / 100, 0.034);
        }
        gsap.to(this.highlight.material, { opacity: day ? 0.16 : 0, duration: 0.2, overwrite: true, onUpdate: () => this.ctx.wake(0.05) });
        if (this.motion || this.grip) return;
        const corner = hit?.type === 'corner' ? 0.045 : 0;
        if (this.peek === corner) return;
        this.peek = corner;
        const { current } = this;
        const state = { t: current.tear };
        this.peekTween?.kill();
        this.peekTween = gsap.to(state, { t: corner, duration: 0.3, onUpdate: () => { current.pose(state.t, 0); this.ctx.wake(0.05, true); } });
    }

    press(hit, p) {
        if (hit.type !== 'corner') return;
        this.peekTween?.kill();
        this.peek = 0;
        this.#prepare(addMonths(this.month, 1));
        this.grip = { x: p.x, tear: 0.045 };
        this.current.pose(0.045, 0);
        this.ctx.wake(0.1, true);
    }

    drag(p) {
        if (!this.grip) return;
        this.grip.tear = Math.min(0.92, Math.max(0.02, 0.045 + (this.grip.x - p.x) / this.w));
        this.current.pose(this.grip.tear, 0);
        this.spare.uncover(this.current);
        this.ctx.wake(0.1, true);
    }

    release(cancelled) {
        const { grip, current } = this;
        this.grip = null;
        if (!grip) return;
        if (!cancelled && grip.tear > 0.24) {
            this.month = addMonths(this.month, 1);
            this.#tearOff(grip.tear);
            this.ctx.emit('month', this.month);
            return;
        }
        const state = { t: grip.tear };
        this.motion = gsap.timeline({ onComplete: () => { this.motion = null; this.spare.uncover(null); } })
            .to(state, { t: 0, duration: 0.5, ease: 'power2.out', onUpdate: () => { current.pose(state.t, 0); this.spare.uncover(current); this.ctx.wake(0.1, true); } });
    }

    tap(hit) {
        if (hit.type === 'prev') this.goTo(addMonths(this.month, -1));
        else if (hit.type === 'next' || hit.type === 'corner') this.goTo(addMonths(this.month, 1));
        else if (hit.type === 'today') this.ctx.emit('select', today());
        else if (hit.type === 'day') this.ctx.emit('open', { day: hit.day });
    }

    dispose() {
        this.settle();
        clearTimeout(this.ahead);
        this.peekTween?.kill();
        this.current.dispose();
        this.spare.dispose();
    }
}


