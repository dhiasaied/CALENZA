import * as THREE from 'three';

/** Materials shared by several objects, created once. */
export const metal = new THREE.MeshStandardMaterial({ color: '#8d8f90', metalness: 1, roughness: 0.28 });
export const darkMetal = new THREE.MeshStandardMaterial({ color: '#6a6e70', metalness: 1, roughness: 0.32 });
export const card = new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: 0.95 });

export const paper = (map = null) => new THREE.MeshStandardMaterial({ map, color: '#ffffff', roughness: 0.92, envMapIntensity: 0.75 });
export const plastic = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.18 });

export function solid(geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
}
