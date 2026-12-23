import * as THREE from 'three';
import { gsap } from 'gsap';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { quality } from '../core/quality.js';
import { BlurPass } from './BlurPass.js';
import { CameraRig, fit } from './CameraRig.js';
import { NoteEditor } from './NoteEditor.js';
import { Pointer } from './Pointer.js';
import { createStudio } from './Studio.js';
import { WallCalendar } from './objects/WallCalendar.js';
import { Planner } from './objects/Planner.js';
import { Pinboard } from './objects/Pinboard.js';
import { FocusDial } from './objects/FocusDial.js';

const STOPS = [0, 27, 55, 80];
const SUN = new THREE.Vector3(-6, 9, 15);

/** Owns the renderer, the room and its four stations. Frames are drawn only when something changes. */
export class World {
    stations = [];
    index = 0;
    writing = false;
    #awake = 0;
    #shadows = 0;
    #dirty = new Set();
    #entered = '';

    constructor(canvas, ctx, frames) {
        this.canvas = canvas;
        this.ctx = ctx;
        this.frames = frames;
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(quality.dpr);
        renderer.toneMapping = THREE.NeutralToneMapping;
        renderer.toneMappingExposure = 1.07;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        renderer.shadowMap.autoUpdate = false;
        renderer.autoClear = false;
        this.renderer = renderer;

        this.scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
        this.scene.environmentIntensity = 0.42;
        pmrem.dispose();

        this.scene.add(new THREE.HemisphereLight('#ffffff', '#efe6d8', 1.35));
        this.sun = new THREE.DirectionalLight('#fff8ee', 2.1);
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.setScalar(quality.shadowMapSize);
        Object.assign(this.sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 50 });
        this.sun.shadow.normalBias = 0.03;
        this.sun.shadow.radius = 5;
        this.scene.add(this.sun, this.sun.target);
        this.scene.add(createStudio(STOPS.slice(1).map((x, i) => (x + STOPS[i]) / 2)));

        this.rig = new CameraRig();
        this.blur = new BlurPass(renderer);
        this.#furnish();
        this.pointer = new Pointer(canvas, this);
        window.addEventListener('pointermove', (e) => {
            if (e.pointerType === 'mouse' && !quality.reducedMotion) this.rig.pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
        }, { passive: true });
        canvas.addEventListener('webglcontextrestored', () => { this.markDirty(); this.wake(1, true); });
    }

    /** Prints, uploads and compiles everything behind the loading screen, so nothing stutters later. */
    async prepare() {
        this.stations.forEach((s) => s.refresh());
        this.#dirty.clear();
        const { renderer, scene, rig, editor } = this;
        rig.update(0.016);
        const maps = new Set();
        scene.traverse((o) => { if (o.material?.map) maps.add(o.material.map); });
        maps.forEach((map) => renderer.initTexture(map));
        await renderer.compileAsync(scene, rig.camera);
        // The out-of-focus view draws into a texture, which needs its own shader variants.
        renderer.setRenderTarget(this.blur.sharp);
        await renderer.compileAsync(scene, rig.camera);
        renderer.setRenderTarget(null);
        await renderer.compileAsync(editor.scene, editor.camera);

        // Some drivers finish a shader only when it first draws: visit every stop, and the props between them, once out of sight.
        const { progress, intro } = rig;
        rig.intro = 0;
        for (let i = 0; i <= this.stations.length - 1; i += 0.5) {
            rig.progress = rig.target = i;
            rig.update(0);
            this.#followWithSun();
            renderer.shadowMap.needsUpdate = true;
            renderer.render(scene, rig.camera);
            this.blur.render(scene, rig.camera, 0.5);
            await new Promise(requestAnimationFrame);
        }
        renderer.setRenderTarget(null);
        renderer.shadowMap.needsUpdate = true;
        renderer.render(editor.scene, editor.camera);
        Object.assign(rig, { progress, target: progress, intro });
        this.wake(1, true);
    }

    get compact() { return this.frames.compact(); }
    get station() { return this.stations[this.index]; }

    /** The station that accepts the pointer: only while the camera rests on it. */
    get reachable() {
        return !this.writing && Math.abs(this.rig.progress - this.index) < 0.1 && this.rig.intro < 0.15 ? this.station : null;
    }

    /** Builds the stations for the current layout. Phones get larger type and other proportions. */
    #furnish() {
        const kept = Object.fromEntries(this.stations.map((s) => [s.name, s]));
        this.stations.forEach((s) => { s.dispose(); s.group.removeFromParent(); });
        this.editor?.dispose();
        this.built = this.compact;
        const { ctx } = this;
        this.stations = [new WallCalendar(ctx, this.built), new Planner(ctx, this.built), new Pinboard(ctx, this.built), new FocusDial(ctx)];
        const [calendar, week, board] = this.stations;
        if (kept.calendar) {
            calendar.month = kept.calendar.month;
            week.start = kept.week.start;
            Object.assign(board, { view: kept.pinboard.view, arrived: kept.pinboard.arrived });
        }
        this.stations.forEach((s, i) => {
            s.group.position.x = STOPS[i];
            this.scene.add(s.group);
        });
        this.editor = new NoteEditor(ctx, this.blur.texture, this.scene.environment, this.built);
        this.markDirty();
    }

    /** Keeps frames coming for `seconds`; ask for `shadows` when an object moved. */
    wake(seconds, shadows = false) {
        const until = performance.now() / 1000 + seconds;
        this.#awake = Math.max(this.#awake, until);
        if (shadows) this.#shadows = Math.max(this.#shadows, until);
    }

    markDirty(names = this.stations.map((s) => s.name)) { names.forEach((n) => this.#dirty.add(n)); }

    resize() {
        const w = window.innerWidth;
        const h = this.canvas.clientHeight || window.innerHeight;
        if (this.compact !== this.built) this.#furnish();
        this.renderer.setSize(w, h, false);
        this.rig.resize(w, h);
        this.rig.poses = this.stations.map((s) => {
            const b = s.bounds;
            return fit({ ...b, x: b.x + s.group.position.x }, this.frames.rect(s.name), w, h);
        });
        const card = this.frames.rect('editor'); // Empty while the editor is closed.
        if (card.width) this.editor.resize(card, w, h, this.renderer.getDrawingBufferSize(new THREE.Vector2()));
        this.size = { w, h };
        this.wake(0.5, true);
    }

    /** Glides to the other planner page on phones. */
    reframe() {
        const from = this.rig.poses.map((p) => ({ ...p }));
        this.resize();
        this.rig.poses.forEach((pose, i) => gsap.from(pose, { ...from[i], duration: 0.6, ease: 'power3.inOut', onUpdate: () => this.wake(0.1) }));
    }

    #ray = new THREE.Raycaster();

    /** Pointer position on a station's own plane, in its local units. */
    pointOn(station, clientX, clientY) {
        this.#ray.setFromCamera(new THREE.Vector2((clientX / this.size.w) * 2 - 1, 1 - (clientY / this.size.h) * 2), this.rig.camera);
        const { origin, direction } = this.#ray.ray;
        const plane = station.name === 'focus' ? 0.6 : 0.05;
        const t = (plane - origin.z) / direction.z;
        return t > 0 ? new THREE.Vector3(origin.x + direction.x * t - station.group.position.x, origin.y + direction.y * t, plane) : null;
    }

    /** Pushes the camera towards a point while the studio goes out of focus. */
    focusOn(point) {
        const { zoom, poses } = this.rig;
        const pose = poses[this.index];
        const to = point ?? pose;
        Object.assign(zoom, { x: pose.x + (to.x - pose.x) * 0.45, y: pose.y + (to.y - pose.y) * 0.45, z: pose.z * 0.66 });
        gsap.to(zoom, { k: 1, duration: quality.reducedMotion ? 0.15 : 0.8, ease: 'power3.inOut', overwrite: true, onUpdate: () => this.wake(0.1) });
        this.writing = true;
        this.canvas.style.cursor = '';
    }

    unfocus() {
        gsap.to(this.rig.zoom, { k: 0, duration: quality.reducedMotion ? 0.15 : 0.8, ease: 'power3.inOut', overwrite: true, onUpdate: () => this.wake(0.1) });
        this.writing = false;
    }

    /** Where a world point will be on screen (−1…1) once the camera is back at its stop. */
    screenPoint(point) {
        const pose = this.rig.poses[this.index];
        const camera = this.rig.camera.clone();
        camera.position.set(pose.x, pose.y, pose.z);
        camera.lookAt(pose.x, pose.y, 0);
        camera.updateMatrixWorld();
        return point.clone().project(camera);
    }

    /** Draws the real timer model into a small 2D canvas in the side panel. */
    drawMiniDial(target) {
        const dial = this.stations[3];
        this.mini ??= (() => {
            const scene = new THREE.Scene();
            scene.environment = this.scene.environment;
            scene.environmentIntensity = 0.5;
            const light = new THREE.DirectionalLight('#fff3df', 2.4);
            light.position.set(-4, 6, 8);
            const camera = new THREE.PerspectiveCamera(20, 1, 1, 60);
            camera.position.set(0, 0, 21.4);
            scene.add(light, new THREE.HemisphereLight('#fff', '#e9dcc9', 1));
            return { scene, camera };
        })();
        const { scene, camera } = this.mini;
        const px = target.width;
        const css = px / this.renderer.getPixelRatio();
        const home = this.scene;
        const { x } = dial.group.position;
        scene.add(dial.group);
        dial.group.position.x = 0;
        this.renderer.setViewport(0, 0, css, css);
        this.renderer.setScissor(0, 0, css, css);
        this.renderer.setScissorTest(true);
        this.renderer.setRenderTarget(null);
        this.renderer.clear();
        this.renderer.render(scene, camera);
        const c = target.getContext('2d');
        c.clearRect(0, 0, px, px);
        c.drawImage(this.canvas, 0, this.canvas.height - px, px, px, 0, 0, px, px);
        dial.group.position.x = x;
        home.add(dial.group);
        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, this.size.w, this.size.h);
    }

    /** The shadow-casting light travels with the camera, so one small shadow map is enough. */
    #followWithSun() {
        const { i, t } = this.rig.place;
        const x = THREE.MathUtils.lerp(STOPS[i], STOPS[i + 1], t);
        const { sun } = this;
        if (Math.abs(sun.target.position.x - x) <= 0.02) return false;
        sun.target.position.set(x, 0, 0);
        sun.position.copy(SUN).add(sun.target.position);
        return true;
    }

    #refreshDirty(now) {
        if (!this.#dirty.size) return;
        // The station in view updates at once; the others wait for a quiet moment.
        const name = this.#dirty.has(this.station.name) ? this.station.name : now > this.#awake + 0.15 ? [...this.#dirty][0] : null;
        if (!name) return;
        this.#dirty.delete(name);
        this.stations.find((s) => s.name === name).refresh();
    }

    tick(dt) {
        const now = performance.now() / 1000;
        const moved = this.rig.update(Math.min(dt, 0.1));
        const index = Math.round(this.rig.progress);
        if (index !== this.index) {
            this.index = index;
            this.ctx.emit('station', this.stations[index].name);
        }
        this.#refreshDirty(now);
        const travelling = Math.abs(this.rig.progress - index) > 0.24;
        if (travelling !== this.travelling) {
            this.travelling = travelling;
            this.ctx.emit('travel', travelling);
        }
        const settled = Math.abs(this.rig.progress - index) < 0.3 ? this.station.name : '';
        if (settled !== this.#entered) {
            this.#entered = settled;
            if (settled) this.station.enter?.();
        }

        const wantsMini = this.index === 0 && this.miniCanvas && this.miniStale;
        if (!moved && now > this.#awake && !wantsMini) return;

        const { renderer, rig } = this;
        const sunMoved = this.#followWithSun();
        if (wantsMini) {
            this.miniStale = false;
            this.drawMiniDial(this.miniCanvas);
        }
        renderer.shadowMap.needsUpdate = sunMoved || now < this.#shadows + 0.05;
        const { open } = this.editor;
        renderer.setRenderTarget(null);
        renderer.clear();
        if (open > 0.001) {
            this.blur.render(this.scene, rig.camera, open);
            renderer.setRenderTarget(null);
            renderer.clearDepth();
            renderer.shadowMap.needsUpdate = true;
            renderer.render(this.editor.scene, this.editor.camera);
        } else renderer.render(this.scene, rig.camera);
    }
}
