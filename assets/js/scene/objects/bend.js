import * as THREE from 'three';

/**
 * Bends flat paper around a cylinder without stretching it. Points further than `c` along
 * the direction (nx, ny) roll up by at most `angle`, then carry on straight.
 * Writes the new position to `out` and returns how far the surface has turned there.
 */
export function bendPoint(out, x, y, { nx, ny, c, angle, radius }) {
    const s = x * nx + y * ny - c;
    if (s <= 0 || angle === 0) {
        out.set(x, y, 0);
        return 0;
    }
    const arc = radius * angle;
    let turn = angle;
    let along;
    let z;
    if (s < arc) {
        turn = s / radius;
        along = radius * Math.sin(turn);
        z = radius * (1 - Math.cos(turn));
    } else {
        along = radius * Math.sin(angle) + (s - arc) * Math.cos(angle);
        z = radius * (1 - Math.cos(angle)) + (s - arc) * Math.sin(angle);
    }
    out.set(x + nx * (along - s), y + ny * (along - s), z);
    return turn;
}

const point = new THREE.Vector3();

/** A two-sided sheet of paper whose faces share one bendable grid. */
export class BendableSheet {
    constructor(width, height, segments, { front, back, originX = 0 }) {
        const geometry = new THREE.PlaneGeometry(width, height, segments, Math.round((segments * height) / width));
        if (originX) geometry.translate(originX, 0, 0);
        this.flat = geometry.attributes.position.array.slice();
        this.geometry = geometry;
        // The back shares positions and normals; only its picture is mirrored.
        this.backGeometry = geometry.clone();
        this.backGeometry.setAttribute('position', geometry.attributes.position);
        this.backGeometry.setAttribute('normal', geometry.attributes.normal);
        const uv = this.backGeometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));

        this.front = new THREE.Mesh(geometry, front);
        this.back = new THREE.Mesh(this.backGeometry, back);
        this.front.castShadow = this.front.receiveShadow = this.back.receiveShadow = true;
        // Vertices leave the original bounds while bending.
        this.front.frustumCulled = this.back.frustumCulled = false;
        this.group = new THREE.Group();
        this.group.add(this.front, this.back);
    }

    bend(options) {
        const { position, normal } = this.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
            const turn = bendPoint(point, this.flat[i * 3], this.flat[i * 3 + 1], options);
            position.setXYZ(i, point.x, point.y, point.z);
            const sin = Math.sin(turn);
            normal.setXYZ(i, -options.nx * sin, -options.ny * sin, Math.cos(turn));
        }
        position.needsUpdate = normal.needsUpdate = true;
    }

    dispose() {
        this.geometry.dispose();
        this.backGeometry.dispose();
        this.front.material.dispose();
        this.back.material.dispose();
    }
}
