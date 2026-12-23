import * as THREE from 'three';

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const gaussian = /* glsl */`
    uniform sampler2D map; uniform vec2 step; varying vec2 vUv;
    void main() {
        vec4 c = texture2D(map, vUv) * 0.227027;
        c += (texture2D(map, vUv + step * 1.384615) + texture2D(map, vUv - step * 1.384615)) * 0.316216;
        c += (texture2D(map, vUv + step * 3.230769) + texture2D(map, vUv - step * 3.230769)) * 0.070270;
        gl_FragColor = c;
    }`;

const composite = /* glsl */`
    uniform sampler2D sharp; uniform sampler2D soft; uniform float amount; varying vec2 vUv;
    void main() {
        vec3 color = mix(texture2D(sharp, vUv).rgb, texture2D(soft, vUv).rgb, smoothstep(0.0, 0.3, amount));
        gl_FragColor = vec4(mix(color, vec3(1.0), amount * 0.12), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;

/** Puts the studio out of focus while a note is being written. Costs nothing when unused. */
export class BlurPass {
    #scene = new THREE.Scene();
    #camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    constructor(renderer) {
        this.renderer = renderer;
        const target = (samples) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples });
        this.sharp = target(4);
        this.a = target(0);
        this.b = target(0);
        const material = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false });
        this.blur = material(gaussian, { map: { value: null }, step: { value: new THREE.Vector2() } });
        this.mix = material(composite, { sharp: { value: this.sharp.texture }, soft: { value: this.a.texture }, amount: { value: 0 } });
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blur);
        this.quad.frustumCulled = false;
        this.#scene.add(this.quad);
    }

    get texture() { return this.a.texture; }

    #fit() {
        const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
        if (size.x === this.sharp.width && size.y === this.sharp.height) return;
        this.sharp.setSize(size.x, size.y);
        for (const t of [this.a, this.b]) t.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4));
    }

    #draw(material, target) {
        this.quad.material = material;
        this.renderer.setRenderTarget(target);
        this.renderer.render(this.#scene, this.#camera);
    }

    render(scene, camera, amount) {
        this.#fit();
        this.renderer.setRenderTarget(this.sharp);
        this.renderer.clear();
        this.renderer.render(scene, camera);
        const { map, step } = this.blur.uniforms;
        let source = this.sharp;
        for (const spread of [1, 1.9, 2.8]) {
            const s = spread * amount;
            map.value = source.texture;
            step.value.set(s / this.a.width, 0);
            this.#draw(this.blur, this.b);
            map.value = this.b.texture;
            step.value.set(0, s / this.a.height);
            this.#draw(this.blur, this.a);
            source = this.a;
        }
        this.mix.uniforms.amount.value = amount;
        this.#draw(this.mix, null);
    }
}
