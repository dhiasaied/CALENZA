import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { PaperTexture } from '../textures/draw.js';
import { noteFaces } from '../textures/noteFace.js';
import { paper, plastic, metal } from './materials.js';

const PIN_COLORS = ['#c9252b', '#1f7f78', '#c9252b', '#8b8f90'];
const pinMaterials = PIN_COLORS.map(plastic);
const profile = [[0, 0.62], [0.17, 0.62], [0.225, 0.585], [0.24, 0.53], [0.215, 0.47], [0.135, 0.42], [0.105, 0.33], [0.115, 0.24], [0.2, 0.17], [0.27, 0.12], [0.28, 0.07], [0.25, 0.03], [0, 0.02]];
const pinHead = new THREE.LatheGeometry(profile.reverse().map(([x, y]) => new THREE.Vector2(x, y)), 28);
const pinNeedle = new THREE.CylinderGeometry(0.018, 0.012, 0.3, 8);

export function createPin(index = 0) {
    const pin = new THREE.Group();
    const head = new THREE.Mesh(pinHead, pinMaterials[index % pinMaterials.length]);
    const needle = new THREE.Mesh(pinNeedle, metal);
    head.castShadow = true;
    needle.position.y = -0.1;
    pin.add(head, needle);
    pin.rotation.set(Math.PI / 2 - 0.42, 0, 0.16);
    return pin;
}

/** A unit square hanging from its top edge, with the lower-right corner curling away from the wall. */
function noteGeometry() {
    const n = 14;
    const g = new THREE.PlaneGeometry(1, 1, n, n).translate(0, -0.44, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) + 0.5;
        const y = 0.06 - p.getY(i);
        const sag = 0.04 * Math.max(0, y - 0.18) ** 1.6;
        const corner = Math.max(0, x + y - 1.45);
        p.setZ(i, sag + corner ** 2 * 0.3);
    }
    g.computeVertexNormals();
    return g;
}
const geometry = noteGeometry();

/** One sticky note: paper with a drawn face, plus its push pin. */
export class StickyNote {
    #face = '';

    constructor({ size = 1, pin = 0, texture = quality.noteTexture, pinScale = 0.42 } = {}) {
        this.image = new PaperTexture(100, 100, texture / 100, 4);
        this.material = paper(this.image.texture);
        this.material.side = THREE.DoubleSide;
        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.scale.setScalar(size);
        this.mesh.castShadow = this.mesh.receiveShadow = true;
        this.group = new THREE.Group();
        this.group.add(this.mesh);
        this.size = size;
        this.pin = createPin(pin);
        this.pin.scale.setScalar(size * pinScale);
        this.pin.position.z = 0.015;
        this.group.add(this.pin);
    }

    /** Redraws only when something visible changed. */
    show(kind, data, extra) {
        const key = JSON.stringify([kind, data, extra]);
        if (key === this.#face) return false;
        this.#face = key;
        this.image.draw(noteFaces[kind](data, extra));
        return true;
    }

    set opacity(value) {
        this.material.transparent = value < 1;
        this.material.opacity = value;
        this.pin.visible = value > 0.5 && this.pinned !== false;
    }

    dispose() {
        this.group.removeFromParent();
        this.material.dispose();
        this.image.dispose();
    }
}
