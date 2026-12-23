import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { random } from './textures/draw.js';
import { wallTexture, woodTexture } from './textures/surfaces.js';
import { solid } from './objects/materials.js';

const matte = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
const lathe = (points) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 48);
const DESK = -6.4;

function plant() {
    const g = new THREE.Group();
    g.add(solid(lathe([[0, 0], [0.95, 0], [1.05, 0.1], [1.3, 1.9], [1.34, 2], [1.2, 2], [1.1, 1.7], [0, 1.7]]), matte('#c96f4a')));
    // A leaf is a folded, drooping diamond; one instanced mesh draws them all.
    const leaf = new THREE.PlaneGeometry(1, 1, 4, 10).translate(0, 0.5, 0);
    const p = leaf.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const t = p.getY(i);
        const half = Math.sin(Math.PI * t ** 0.7) * 0.32 + 0.012;
        const x = p.getX(i) * 2 * half;
        p.setXYZ(i, x, t * 3.6 - t * t * 0.5, -(t ** 2.2) * 1.5 + Math.abs(x) * 0.35);
    }
    leaf.computeVertexNormals();
    const leaves = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, side: THREE.DoubleSide }), 26);
    const rnd = random(12);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < 26; i++) {
        o.position.set((rnd() - 0.5) * 0.5, 1.6, (rnd() - 0.5) * 0.5);
        o.rotation.set(0, i * 2.4, 0);
        o.rotateX(-0.1 - rnd() * 0.5);
        o.scale.setScalar(0.65 + rnd() * 0.65);
        o.updateMatrix();
        leaves.setMatrixAt(i, o.matrix);
        leaves.setColorAt(i, c.setHSL(0.36 + rnd() * 0.05, 0.38, 0.22 + rnd() * 0.14));
    }
    leaves.castShadow = leaves.receiveShadow = true;
    g.add(leaves);
    return g;
}

function books() {
    const g = new THREE.Group();
    let y = 0;
    [['#24505f', 3.5, 0.42], ['#d9b56b', 3.1, 0.34], ['#b8322f', 3.3, 0.5], ['#e8e0cd', 2.7, 0.3]].forEach(([color, w, h], i) => {
        const book = new THREE.Group();
        const cover = matte(color, 0.7);
        for (const s of [0, 1]) book.add(solid(new THREE.BoxGeometry(w, 0.05, 2.3), cover, 0, s * (h - 0.05) + 0.025, 0));
        book.add(solid(new THREE.BoxGeometry(w, h, 0.06), cover, 0, h / 2, 1.13));
        book.add(solid(new THREE.BoxGeometry(w - 0.12, h - 0.1, 2.16), matte('#f5efdf', 0.95), 0, h / 2, 0));
        book.position.y = y;
        book.rotation.y = [0.05, -0.12, 0.09, -0.2][i];
        g.add(book);
        y += h;
    });
    return g;
}

function mug() {
    const g = new THREE.Group();
    const glaze = new THREE.MeshPhysicalMaterial({ color: '#f3eee1', roughness: 0.3, clearcoat: 0.6 });
    g.add(solid(lathe([[0, 0], [0.66, 0], [0.74, 0.08], [0.78, 1.45], [0.74, 1.5], [0.7, 1.45], [0.66, 0.2], [0, 0.2]]), glaze));
    const handle = solid(new THREE.TorusGeometry(0.42, 0.09, 12, 30, Math.PI), glaze, 0.75, 0.78, 0);
    handle.rotation.z = -Math.PI / 2;
    g.add(handle);
    const coffee = solid(new THREE.CircleGeometry(0.7, 32), matte('#3a2015', 0.2), 0, 1.28, 0);
    coffee.rotation.x = -Math.PI / 2;
    g.add(coffee);
    return g;
}

function pencils() {
    const g = new THREE.Group();
    g.add(solid(lathe([[0, 0], [0.72, 0], [0.74, 1.6], [0.66, 1.6], [0.64, 0.1], [0, 0.1]]), matte('#24505f', 0.5)));
    ['#d9a227', '#c9252b', '#2f8f83', '#e8e0cd', '#5b7fb8'].forEach((color, i) => {
        const pencil = new THREE.Group();
        pencil.add(solid(new THREE.CylinderGeometry(0.075, 0.075, 2.5, 6), matte(color, 0.45), 0, 1.25, 0));
        pencil.add(solid(new THREE.ConeGeometry(0.075, 0.24, 6), matte('#e6c79c'), 0, 2.62, 0));
        pencil.position.set(Math.cos(i * 1.26) * 0.3, 0.1, Math.sin(i * 1.26) * 0.3);
        pencil.rotation.set(Math.sin(i * 1.26) * 0.18, 0, -Math.cos(i * 1.26) * 0.18);
        g.add(pencil);
    });
    return g;
}

function lamp() {
    const g = new THREE.Group();
    const red = new THREE.MeshPhysicalMaterial({ color: '#bf1f24', roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide });
    const brass = new THREE.MeshStandardMaterial({ color: '#c9a35d', metalness: 1, roughness: 0.3 });
    g.add(solid(new THREE.CylinderGeometry(1.1, 1.18, 0.18, 48), red, 0, 0.09, 0));
    const arm = (x1, y1, x2, y2) => {
        const rod = solid(new THREE.CylinderGeometry(0.06, 0.06, Math.hypot(x2 - x1, y2 - y1), 12), brass, (x1 + x2) / 2, (y1 + y2) / 2, 0);
        rod.rotation.z = Math.atan2(x1 - x2, y2 - y1);
        g.add(rod);
        g.add(solid(new THREE.SphereGeometry(0.13, 20, 14), brass, x2, y2, 0));
    };
    arm(0, 0.1, -0.9, 3.6);
    arm(-0.9, 3.6, 1.2, 6);
    const shade = solid(lathe([[0.25, 0.5], [0.36, 0.45], [1.15, -0.75], [1.1, -0.75], [0.3, 0.38]]), red, 1.5, 5.7, 0);
    shade.rotation.z = 0.5;
    g.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff0c4' }));
    bulb.position.set(1.72, 5.28, 0);
    g.add(bulb);
    return g;
}

/** The room itself: one long wall and desk, with props between the four stops. */
export function createStudio(gaps) {
    const group = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(190, 48), new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 1 }));
    wall.position.set(36, 4, -0.34);
    wall.receiveShadow = true;
    group.add(wall);

    const oak = woodTexture('#dcb383', '#a87b4b', 21);
    oak.repeat.set(14, 1);
    const desk = solid(new RoundedBoxGeometry(190, 0.6, 12, 3, 0.1), new THREE.MeshStandardMaterial({ map: oak, roughness: 0.6 }), 36, DESK - 0.3, 5.6);
    desk.castShadow = false;
    group.add(desk);

    const place = (object, x, z, scale = 1, turn = 0) => {
        object.position.set(x, DESK, z);
        object.scale.setScalar(scale);
        object.rotation.y = turn;
        group.add(object);
    };
    place(plant(), gaps[0] - 1.6, 2.2, 1.25);
    place(books(), gaps[0] + 2.6, 2.6, 1, 0.3);
    place(mug(), gaps[1] - 1.8, 3.2, 1.05, 0.5);
    place(pencils(), gaps[1] + 1.3, 2.4, 1.1);
    place(lamp(), gaps[2] - 0.6, 2.4, 1.15);
    place(books(), gaps[2] + 4, 2.8, 0.85, -0.4);
    place(plant(), -14, 2.4, 1.5, 1);
    return group;
}
