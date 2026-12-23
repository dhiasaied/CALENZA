import * as THREE from 'three';
import { gsap } from 'gsap';
import { quality } from '../core/quality.js';
import { MONTHS, WEEKDAYS, parts } from '../core/dates.js';
import { FONT, PaperTexture, text } from './textures/draw.js';
import { StickyNote } from './objects/StickyNote.js';
import { fit } from './CameraRig.js';

const glassShader = {
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
        uniform sampler2D backdrop; uniform vec2 screen; uniform vec2 size; uniform float opacity;
        varying vec2 vUv;
        float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r; }
        void main() {
            vec2 p = (vUv - 0.5) * size;
            float d = box(p, size * 0.5, 0.42);
            float aa = fwidth(d);
            float inside = 1.0 - smoothstep(-aa, aa, d);
            // Light bends most where the glass curves away, along its edge.
            float edge = smoothstep(-0.55, 0.0, d);
            vec2 uv = gl_FragCoord.xy / screen - normalize(p + 1e-4) * edge * edge * 0.05;
            vec3 color = mix(texture2D(backdrop, uv).rgb, vec3(1.0, 0.995, 0.97), 0.56);
            float rim = smoothstep(-0.07, -0.02, d);
            color += rim * (0.10 + 0.22 * smoothstep(-1.0, 1.0, p.y / size.y * 2.0 - p.x / size.x));
            gl_FragColor = vec4(color, inside * opacity);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }`,
};

/** Glass day card with a real sticky note on it, rendered sharp above the blurred studio. */
export class NoteEditor {
    open = 0;
    #blink = null;
    #state = { value: '', color: 'yellow', caret: false };

    constructor(ctx, backdrop, environment, compact) {
        this.ctx = ctx;
        this.scene = new THREE.Scene();
        this.scene.environment = environment;
        this.scene.environmentIntensity = 0.5;
        this.camera = new THREE.PerspectiveCamera(28, 1, 0.5, 100);
        this.size = compact ? { w: 6.2, h: 8.8 } : { w: 10, h: 5.6 };
        const { w, h } = this.size;

        this.card = new THREE.Group();
        this.glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
            ...glassShader, transparent: true, depthWrite: false,
            uniforms: { backdrop: { value: backdrop }, screen: { value: new THREE.Vector2() }, size: { value: new THREE.Vector2(w, h) }, opacity: { value: 0 } },
        }));
        this.shade = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, h - 0.4), new THREE.ShadowMaterial({ opacity: 0, color: '#3a2c22' }));
        this.shade.position.z = 0.01;
        this.shade.receiveShadow = true;
        this.label = new PaperTexture(w * 100, h * 100, 1.6);
        this.print = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.label.texture, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
        this.print.position.z = 0.02;
        this.card.add(this.glass, this.shade, this.print);

        this.rest = compact ? { x: 0, y: 0.5, size: 4.5 } : { x: 2.4, y: 2.05, size: 4.1 };
        this.note = new StickyNote({ size: this.rest.size, texture: Math.min(1024, quality.noteTexture * 2), pinScale: 0.2 });
        this.note.mesh.receiveShadow = false;
        this.card.add(this.note.group);
        this.scene.add(this.card);

        const sun = new THREE.DirectionalLight('#fff6e6', 2.1);
        sun.position.set(-3, 5, 12);
        sun.castShadow = true;
        sun.shadow.mapSize.setScalar(1024);
        Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 });
        sun.shadow.radius = 6;
        this.scene.add(sun, new THREE.HemisphereLight('#ffffff', '#e8dccb', 0.9));
        this.compact = compact;
    }

    resize(rect, w, h, buffer) {
        const pose = fit({ x: 0, y: 0, ...this.size }, rect, w, h);
        this.camera.aspect = w / h;
        this.camera.position.set(pose.x, pose.y, pose.z);
        this.camera.updateProjectionMatrix();
        this.camera.updateMatrixWorld();
        this.glass.material.uniforms.screen.value.copy(buffer);
    }

    /** Screen rectangle of the note, so the invisible text field can sit exactly on it. */
    noteRect(w, h) {
        const { x, y, size } = this.rest;
        const p = (px, py) => {
            const v = new THREE.Vector3(px, py, 0).project(this.camera);
            return [(v.x + 1) * w / 2, (1 - v.y) * h / 2];
        };
        const [left, top] = p(x - size / 2, y + size * 0.06);
        const [right, bottom] = p(x + size / 2, y - size * 0.94);
        return { left, top, width: right - left, height: bottom - top };
    }

    #label(day, count) {
        const d = parts(day);
        this.label.draw((ctx, w, h) => {
            const x = this.compact ? w / 2 : w * 0.25;
            const y = this.compact ? 60 : 118;
            const k = this.compact ? 0.86 : 1.12;
            text(ctx, `${MONTHS[d.month]} ${d.year}`, x, y, { font: FONT.text(25 * k, 600), align: 'center' });
            text(ctx, String(d.date), x, y + 184 * k, { font: FONT.display(228 * k), align: 'center', spacing: '-8px' });
            text(ctx, WEEKDAYS[d.weekday], x, y + 240 * k, { font: FONT.display(44 * k, 600), align: 'center' });
            text(ctx, count ? `${count} ${count === 1 ? 'task' : 'tasks'}` : 'Nothing planned', x, y + 281 * k, { font: FONT.text(22 * k), align: 'center' });
        });
    }

    relabel(day, count) {
        this.#label(day, count);
        this.ctx.wake(0.1);
    }

    #pose() {
        const k = this.open;
        this.glass.material.uniforms.opacity.value = k;
        this.print.material.opacity = k;
        this.shade.material.opacity = 0.24 * k;
        this.card.scale.setScalar(0.92 + 0.08 * k);
        this.card.rotation.x = -0.1 * (1 - k);
        this.ctx.wake(0.1, true);
    }

    show({ day, count, value, color, pinned }) {
        this.#label(day, count);
        this.#state = { value, color, caret: false };
        this.draw();
        this.note.pinned = pinned;
        this.note.pin.scale.setScalar(this.rest.size * 0.2);
        this.note.opacity = 1;
        const { group } = this.note;
        gsap.killTweensOf([this, group.position, group.rotation, group.scale]);
        const slow = quality.reducedMotion ? 0.2 : 1;
        const onUpdate = () => this.#pose();
        group.position.set(this.rest.x + 1.4, this.rest.y - 5, 3.4);
        group.rotation.set(-0.5, 0.5, 0.5);
        group.scale.setScalar(1);
        gsap.to(this, { open: 1, duration: 0.55 * slow, ease: 'power2.out', onUpdate });
        gsap.to(group.position, { x: this.rest.x, y: this.rest.y, z: 0.12, duration: 0.8 * slow, delay: 0.15 * slow, ease: 'power3.out', onUpdate });
        gsap.to(group.rotation, { x: 0, y: 0, z: -0.045, duration: 0.95 * slow, delay: 0.15 * slow, ease: 'back.out(1.5)', onUpdate });
        clearInterval(this.#blink);
        this.#blink = setInterval(() => { this.#state.caret = !this.#state.caret && this.focused; this.draw(); }, 530);
    }

    draw() { if (this.note.show('editor', { ...this.#state })) this.ctx.wake(0.1); }

    write(value) {
        Object.assign(this.#state, { value, caret: true });
        this.draw();
    }

    /** A new colour arrives with a quick flick of the paper. */
    recolor(color) {
        if (color === this.#state.color) return;
        const { rotation } = this.note.group;
        const onUpdate = () => this.ctx.wake(0.1, true);
        gsap.killTweensOf(rotation);
        gsap.timeline()
            .to(rotation, { y: 0.5, x: -0.12, duration: 0.13, ease: 'power1.in', onUpdate, onComplete: () => { this.#state.color = color; this.draw(); } })
            .to(rotation, { y: 0, x: 0, z: -0.045, duration: 0.5, ease: 'back.out(2.6)', onUpdate });
    }

    setPinned(pinned) {
        const { pin } = this.note;
        this.note.pinned = pinned;
        pin.visible = true;
        const scale = this.rest.size * 0.2;
        gsap.fromTo(pin.position, { z: pinned ? 2 : 0.015 }, { z: pinned ? 0.015 : 2, duration: 0.3, ease: pinned ? 'power3.in' : 'power2.out', overwrite: true, onUpdate: () => this.ctx.wake(0.1, true) });
        gsap.fromTo(pin.scale, { x: pinned ? 0 : scale, y: pinned ? 0 : scale, z: pinned ? 0 : scale }, {
            x: pinned ? scale : 0, y: pinned ? scale : 0, z: pinned ? scale : 0, duration: 0.3, overwrite: true,
            onComplete: () => { pin.visible = this.note.pinned; this.ctx.wake(0.1, true); if (pinned) this.ctx.sound.pin(); },
        });
    }

    /** `flyTo` is a screen point: a saved note shrinks towards its place on the calendar. */
    hide(flyTo) {
        clearInterval(this.#blink);
        const { group } = this.note;
        gsap.killTweensOf([this, group.position, group.rotation, group.scale]);
        const d = quality.reducedMotion ? 0.15 : 0.55;
        const onUpdate = () => { this.note.opacity = Math.min(1, this.open * 2.2); this.#pose(); };
        if (flyTo) {
            const v = new THREE.Vector3(flyTo.x, flyTo.y, 0.5).unproject(this.camera).sub(this.camera.position);
            const at = this.camera.position.clone().addScaledVector(v, -this.camera.position.z / v.z);
            gsap.to(group.position, { x: at.x, y: at.y, z: 0.4, duration: d, ease: 'power2.inOut', onUpdate });
            gsap.to(group.scale, { x: 0.2, y: 0.2, z: 0.2, duration: d, ease: 'power2.inOut' });
        } else gsap.to(group.position, { y: this.rest.y - 4, z: 2, duration: d, ease: 'power2.in', onUpdate });
        return gsap.to(this, { open: 0, duration: d, ease: 'power2.in', onUpdate });
    }

    dispose() {
        clearInterval(this.#blink);
        const { group } = this.note;
        gsap.killTweensOf([this, group.position, group.rotation, group.scale]);
        this.note.dispose();
        this.label.dispose();
    }
}
