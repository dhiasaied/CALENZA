import * as THREE from 'three';

const FOV = 28;
const HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const { lerp, clamp, damp } = THREE.MathUtils;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Camera pose that makes `bounds` (world units) fill `rect` (CSS pixels) on a w × h screen.
 * Layout therefore lives in CSS, and the 3D objects follow it on every device.
 */
export function fit(bounds, rect, w, h) {
    const perPixel = Math.max(bounds.w / rect.width, bounds.h / rect.height);
    return {
        x: bounds.x - (rect.left + rect.width / 2 - w / 2) * perPixel,
        y: bounds.y + (rect.top + rect.height / 2 - h / 2) * perPixel,
        z: (perPixel * h) / (2 * HALF),
    };
}

/** Moves one camera along the studio wall: scroll position in, camera pose out. */
export class CameraRig {
    poses = [];
    progress = 0; // smoothed position: 0 = first stop, 1 = second stop…
    target = 0;
    intro = 0; // 1 = far away, before the opening move
    zoom = { k: 0, x: 0, y: 0, z: 10 };
    pointer = new THREE.Vector2();
    #sway = new THREE.Vector2();
    #look = new THREE.Vector3();
    #last = '';

    constructor() {
        this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 160);
    }

    resize(w, h) {
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
    }

    /** Eased position: the camera rests around each stop and glides in between. */
    get place() {
        const last = Math.max(0, this.poses.length - 1);
        const i = Math.min(Math.floor(clamp(this.progress, 0, last)), Math.max(0, last - 1));
        return { i, t: ease(clamp((this.progress - i - 0.12) / 0.76, 0, 1)) };
    }

    /** Returns true while the camera is still moving. */
    update(dt) {
        this.progress = Math.abs(this.target - this.progress) < 0.0004 ? this.target : damp(this.progress, this.target, 10, dt);
        this.#sway.x = damp(this.#sway.x, this.pointer.x, 4, dt);
        this.#sway.y = damp(this.#sway.y, this.pointer.y, 4, dt);

        const { i, t } = this.place;
        const a = this.poses[i];
        const b = this.poses[i + 1] ?? a;
        const arch = Math.sin(Math.PI * t);
        const { camera, zoom, intro } = this;
        let x = lerp(a.x, b.x, t);
        let y = lerp(a.y, b.y, t);
        let z = lerp(a.z, b.z, t);
        const still = { x, y };
        z += arch * 8 + intro * 15;
        x += -arch * 2.2 - intro * 7;
        y += arch * 1.1 + intro * 1.5;
        this.#look.set(still.x + arch * 2, still.y - arch * 1.4 - intro * 1.2, 0);

        if (zoom.k) {
            x = lerp(x, zoom.x, zoom.k);
            y = lerp(y, zoom.y, zoom.k);
            z = lerp(z, zoom.z, zoom.k);
            this.#look.x = lerp(this.#look.x, zoom.x, zoom.k);
            this.#look.y = lerp(this.#look.y, zoom.y, zoom.k);
        }
        const reach = z * 0.04;
        camera.position.set(x + this.#sway.x * reach, y + this.#sway.y * reach * 0.6, z);
        camera.lookAt(this.#look);
        camera.updateMatrixWorld();

        const key = [...camera.position, ...this.#look].map((v) => v.toFixed(3)).join();
        const moved = key !== this.#last;
        this.#last = key;
        return moved;
    }
}
