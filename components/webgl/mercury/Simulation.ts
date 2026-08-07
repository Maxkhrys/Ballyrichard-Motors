import * as THREE from 'three';
import type { MercurySeed } from './seed';
import {
  blurFragment,
  fluidBlurFragment,
  compositeFragment,
  densityFragment,
  densityVertex,
  fluidFragment,
  fluidVertex,
  positionFragment,
  quadVertex,
  velocityFragment,
} from './shaders';

export interface SimulationTuning {
  support: number;
  stiffness: number;
  gravity: number;
  cohesion: number;
  targetDensity: number;
  maxSpeed: number;
  floorY: number;
  floorStiffness: number;
  floorDamping: number;
  spread: number;
  /** Inward horizontal pull applied to released mass. */
  gather: number;
  restFlow: number;
  flow: number;
  /** Extra drag multiplier applied on top of each point's own damping. */
  damping: number;
  /** Velocity-averaging strength; suppresses particle clumping in packed mass. */
  xsph: number;
  pointer: THREE.Vector2;
  pointerStrength: number;
  radiusRest: number;
  radiusLoose: number;
  thresholdLo: number;
  thresholdHi: number;
  normalStrength: number;
  /** Number of screen-space smoothing passes; 0 leaves the buffer untouched. */
  fluidBlur: number;
  /** Normalises accumulated thickness to about 1.0 on a solid resting surface. */
  thicknessScale: number;
}

const DENSITY_WIDTH = 256;
const DENSITY_HEIGHT = 192;
/** Splat diameter in density texels. */
const DENSITY_SPLAT = 13;
/**
 * Chosen so the intact emblem sits near 1.0 in the density field, which is what
 * makes uTargetDensity in the choreography mean something absolute. Measured
 * with scripts/probe.mjs: at 3800 the resting field read 4.7 and the resulting
 * pressure term shook the emblem apart, so it is scaled down to match.
 */
const DENSITY_NORMALISATION = 810;

/**
 * Empirical correction on the analytic per-point weight normalisation.
 *
 * The analytic term integrates an untruncated Gaussian over a continuous plane;
 * the real splat is clipped to its inscribed circle and rasterised onto a few
 * pixels, both of which lose weight. Measured against the resting emblem with
 * scripts/calibrate.mjs, the shortfall is a consistent factor of about two.
 */
const THICKNESS_CALIBRATION = 2.1;

/** Half extents of the simulated volume in world units. */
const DOMAIN = new THREE.Vector2(3.4, 2.6);

function pingPong(size: number, type: THREE.TextureDataType) {
  const make = () =>
    new THREE.WebGLRenderTarget(size, size, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    });
  return { read: make(), write: make() };
}

function dataTexture(
  data: Float32Array | Uint8Array,
  size: number,
  type: THREE.TextureDataType,
  colorSpace: string = THREE.NoColorSpace
) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, type);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = colorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class MercurySimulation {
  /** Calibration aid; see scripts/calibrate.mjs. */
  static debugThickness = false;

  readonly seed: MercurySeed;

  private renderer: THREE.WebGLRenderer;
  private size: number;

  private position: { read: THREE.WebGLRenderTarget; write: THREE.WebGLRenderTarget };
  private velocity: { read: THREE.WebGLRenderTarget; write: THREE.WebGLRenderTarget };
  private densityA: THREE.WebGLRenderTarget;
  private densityB: THREE.WebGLRenderTarget;
  private fluid: THREE.WebGLRenderTarget;
  private fluidScratch: THREE.WebGLRenderTarget;

  private tHome: THREE.DataTexture;
  private tColour: THREE.DataTexture;
  private tAttributes: THREE.DataTexture;

  private quadScene = new THREE.Scene();
  private quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quadMesh: THREE.Mesh;

  private velocityMaterial: THREE.ShaderMaterial;
  private positionMaterial: THREE.ShaderMaterial;
  private blurMaterial: THREE.ShaderMaterial;
  private fluidBlurMaterial: THREE.ShaderMaterial;
  private compositeMaterial: THREE.ShaderMaterial;

  private densityScene = new THREE.Scene();
  private densityMaterial: THREE.ShaderMaterial;

  private fluidScene = new THREE.Scene();
  private fluidMaterial: THREE.ShaderMaterial;

  private compositeScene = new THREE.Scene();
  private compositeMesh: THREE.Mesh;

  private disposed = false;

  constructor(renderer: THREE.WebGLRenderer, seed: MercurySeed) {
    this.renderer = renderer;
    this.seed = seed;
    this.size = seed.size;

    // Float render targets give the positions the precision they need. Half
    // float is the fallback; it costs a little smoothness but keeps the effect
    // alive on hardware without the float colour buffer extension.
    const canFloat = renderer.capabilities.isWebGL2
      ? renderer.extensions.has('EXT_color_buffer_float')
      : false;
    const computeType = canFloat ? THREE.FloatType : THREE.HalfFloatType;

    this.position = pingPong(this.size, computeType);
    this.velocity = pingPong(this.size, computeType);

    const densityOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    } as const;
    this.densityA = new THREE.WebGLRenderTarget(DENSITY_WIDTH, DENSITY_HEIGHT, densityOpts);
    this.densityB = new THREE.WebGLRenderTarget(DENSITY_WIDTH, DENSITY_HEIGHT, densityOpts);

    const fluidOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    } as const;
    this.fluid = new THREE.WebGLRenderTarget(2, 2, fluidOpts);
    this.fluidScratch = new THREE.WebGLRenderTarget(2, 2, fluidOpts);

    this.tHome = dataTexture(seed.home, this.size, THREE.FloatType);
    // The artwork's pixels are sRGB. Tagging them lets three decode to linear
    // for shading and re-encode on output, so the resting emblem matches the
    // source file rather than drifting a stop brighter.
    this.tColour = dataTexture(
      seed.colour,
      this.size,
      THREE.UnsignedByteType,
      THREE.SRGBColorSpace
    );
    this.tAttributes = dataTexture(seed.attributes, this.size, THREE.FloatType);

    // --- compute passes -----------------------------------------------------
    const quad = new THREE.PlaneGeometry(2, 2);
    this.quadMesh = new THREE.Mesh(quad, new THREE.MeshBasicMaterial());
    this.quadScene.add(this.quadMesh);

    this.velocityMaterial = new THREE.ShaderMaterial({
      vertexShader: quadVertex,
      fragmentShader: velocityFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tPosition: { value: null },
        tVelocity: { value: null },
        tHome: { value: this.tHome },
        tAttributes: { value: this.tAttributes },
        tDensity: { value: null },
        uDt: { value: 1 / 60 },
        uTime: { value: 0 },
        uSupport: { value: 1 },
        uStiffness: { value: 120 },
        uGravity: { value: 3.2 },
        uCohesion: { value: 0.9 },
        uTargetDensity: { value: 1 },
        uMaxSpeed: { value: 4 },
        uFloorY: { value: -1.15 },
        uFloorStiffness: { value: 90 },
        uFloorDamping: { value: 0.42 },
        uSpread: { value: 3.2 },
        uGather: { value: 0 },
        uDomain: { value: DOMAIN },
        uPointer: { value: new THREE.Vector2(999, 999) },
        uPointerStrength: { value: 0 },
        uRestFlow: { value: 0.045 },
        uFlow: { value: 0.5 },
        uDamping: { value: 1 },
        uXsph: { value: 0 },
      },
    });

    this.positionMaterial = new THREE.ShaderMaterial({
      vertexShader: quadVertex,
      fragmentShader: positionFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tPosition: { value: null },
        tVelocity: { value: null },
        uDt: { value: 1 / 60 },
        uFloorY: { value: -1.15 },
        uDomain: { value: DOMAIN },
      },
    });

    this.blurMaterial = new THREE.ShaderMaterial({
      vertexShader: quadVertex,
      fragmentShader: blurFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tSource: { value: null },
        uTexel: { value: new THREE.Vector2(1 / DENSITY_WIDTH, 1 / DENSITY_HEIGHT) },
        uDirection: { value: new THREE.Vector2(1, 0) },
      },
    });

    this.fluidBlurMaterial = new THREE.ShaderMaterial({
      vertexShader: quadVertex,
      fragmentShader: fluidBlurFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tSource: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
        uDirection: { value: new THREE.Vector2(1, 0) },
      },
    });

    // --- point passes -------------------------------------------------------
    const refs = new Float32Array(this.size * this.size * 2);
    for (let i = 0; i < this.size * this.size; i++) {
      refs[i * 2] = ((i % this.size) + 0.5) / this.size;
      refs[i * 2 + 1] = (Math.floor(i / this.size) + 0.5) / this.size;
    }
    const pointGeometry = new THREE.BufferGeometry();
    pointGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.size * this.size * 3), 3));
    pointGeometry.setAttribute('aRef', new THREE.BufferAttribute(refs, 2));
    pointGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 100);

    this.densityMaterial = new THREE.ShaderMaterial({
      vertexShader: densityVertex,
      fragmentShader: densityFragment,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneFactor,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tPosition: { value: null },
        tVelocity: { value: null },
        uDomain: { value: DOMAIN },
        uSplat: { value: DENSITY_SPLAT },
        // Normalised so a resting emblem reads about 1.0 in the field
        // regardless of quality tier, which keeps every pressure and cohesion
        // constant in the choreography meaningful across devices.
        uWeight: { value: DENSITY_NORMALISATION / (this.size * this.size) },
      },
    });
    this.densityScene.add(new THREE.Points(pointGeometry, this.densityMaterial));

    this.fluidMaterial = new THREE.ShaderMaterial({
      vertexShader: fluidVertex,
      fragmentShader: fluidFragment,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneFactor,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tPosition: { value: null },
        tColour: { value: this.tColour },
        tHome: { value: this.tHome },
        uPointScale: { value: 200 },
        uRadiusRest: { value: 0.008 },
        uRadiusLoose: { value: 0.05 },
        uSupport: { value: 1 },
        uPixelWorldSize: { value: seed.pixelWorldSize },
        uCalibration: { value: THICKNESS_CALIBRATION },
      },
    });
    this.fluidScene.add(new THREE.Points(pointGeometry, this.fluidMaterial));

    this.compositeMaterial = new THREE.ShaderMaterial({
      vertexShader: quadVertex,
      fragmentShader: compositeFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tFluid: { value: this.fluid.texture },
        uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
        uThresholdLo: { value: 0.12 },
        uThresholdHi: { value: 0.45 },
        uNormalStrength: { value: 1 },
        uSupport: { value: 1 },
        uEdgeFalloff: { value: 0.06 },
        uThicknessScale: { value: 1 },
        uDebugThickness: { value: 0 },
      },
    });
    this.compositeMesh = new THREE.Mesh(quad, this.compositeMaterial);
    this.compositeScene.add(this.compositeMesh);

    this.reset();
  }

  /** Writes the seeded home positions into the live state. */
  reset() {
    const { size } = this;
    const posData = new Float32Array(size * size * 4);
    posData.set(this.seed.home);
    // The fourth channel of home carries the release threshold; the position
    // buffer does not need it, and leaving it in would be confusing later.
    for (let i = 0; i < size * size; i++) posData[i * 4 + 3] = 1;

    const seedPos = dataTexture(posData, size, THREE.FloatType);
    const seedVel = dataTexture(new Float32Array(size * size * 4), size, THREE.FloatType);

    this.blit(seedPos, this.position.read);
    this.blit(seedPos, this.position.write);
    this.blit(seedVel, this.velocity.read);
    this.blit(seedVel, this.velocity.write);

    seedPos.dispose();
    seedVel.dispose();
  }

  private copyMaterial?: THREE.ShaderMaterial;

  private blit(source: THREE.Texture, target: THREE.WebGLRenderTarget) {
    if (!this.copyMaterial) {
      this.copyMaterial = new THREE.ShaderMaterial({
        vertexShader: quadVertex,
        fragmentShader: `
          precision highp float;
          uniform sampler2D tSource;
          varying vec2 vUv;
          void main() { gl_FragColor = texture2D(tSource, vUv); }
        `,
        depthTest: false,
        depthWrite: false,
      });
      this.copyMaterial.uniforms = { tSource: { value: null } };
    }
    this.copyMaterial.uniforms.tSource.value = source;
    this.runQuad(this.copyMaterial, target);
  }

  private runQuad(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    const previous = this.renderer.getRenderTarget();
    this.quadMesh.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCamera);
    this.renderer.setRenderTarget(previous);
  }

  setViewport(width: number, height: number, pixelRatio: number) {
    const w = Math.max(2, Math.floor(width * pixelRatio));
    const h = Math.max(2, Math.floor(height * pixelRatio));
    if (this.fluid.width !== w || this.fluid.height !== h) {
      this.fluid.setSize(w, h);
      this.fluidScratch.setSize(w, h);
      this.compositeMaterial.uniforms.uTexel.value.set(1 / w, 1 / h);
      this.fluidBlurMaterial.uniforms.uTexel.value.set(1 / w, 1 / h);
    }
  }

  /** Advances the simulation by one fixed step. */
  step(dt: number, time: number, tuning: SimulationTuning) {
    if (this.disposed) return;

    // 1. density field
    this.densityMaterial.uniforms.tPosition.value = this.position.read.texture;
    this.densityMaterial.uniforms.tVelocity.value = this.velocity.read.texture;
    const previous = this.renderer.getRenderTarget();
    const previousClear = this.renderer.autoClear;
    this.renderer.autoClear = true;
    this.renderer.setRenderTarget(this.densityA);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.densityScene, this.quadCamera);
    this.renderer.setRenderTarget(previous);
    this.renderer.autoClear = previousClear;

    // 2. smooth it. Two separable passes rather than one: the pressure force
    // differentiates this field, and a field smooth enough to look right is not
    // smooth enough to differentiate without the grid showing through.
    for (let i = 0; i < 2; i++) {
      this.blurMaterial.uniforms.tSource.value = this.densityA.texture;
      this.blurMaterial.uniforms.uDirection.value.set(1, 0);
      this.runQuad(this.blurMaterial, this.densityB);
      this.blurMaterial.uniforms.tSource.value = this.densityB.texture;
      this.blurMaterial.uniforms.uDirection.value.set(0, 1);
      this.runQuad(this.blurMaterial, this.densityA);
    }

    // 3. velocity
    const vu = this.velocityMaterial.uniforms;
    vu.tPosition.value = this.position.read.texture;
    vu.tVelocity.value = this.velocity.read.texture;
    vu.tDensity.value = this.densityA.texture;
    vu.uDt.value = dt;
    vu.uTime.value = time;
    vu.uSupport.value = tuning.support;
    vu.uStiffness.value = tuning.stiffness;
    vu.uGravity.value = tuning.gravity;
    vu.uCohesion.value = tuning.cohesion;
    vu.uTargetDensity.value = tuning.targetDensity;
    vu.uMaxSpeed.value = tuning.maxSpeed;
    vu.uFloorY.value = tuning.floorY;
    vu.uFloorStiffness.value = tuning.floorStiffness;
    vu.uFloorDamping.value = tuning.floorDamping;
    vu.uSpread.value = tuning.spread;
    vu.uGather.value = tuning.gather;
    vu.uPointer.value.copy(tuning.pointer);
    vu.uPointerStrength.value = tuning.pointerStrength;
    vu.uRestFlow.value = tuning.restFlow;
    vu.uFlow.value = tuning.flow;
    vu.uDamping.value = tuning.damping;
    vu.uXsph.value = tuning.xsph;
    this.runQuad(this.velocityMaterial, this.velocity.write);
    [this.velocity.read, this.velocity.write] = [this.velocity.write, this.velocity.read];

    // 4. position
    const pu = this.positionMaterial.uniforms;
    pu.tPosition.value = this.position.read.texture;
    pu.tVelocity.value = this.velocity.read.texture;
    pu.uDt.value = dt;
    pu.uFloorY.value = tuning.floorY;
    this.runQuad(this.positionMaterial, this.position.write);
    [this.position.read, this.position.write] = [this.position.write, this.position.read];
  }

  /** Renders the fluid and composites it to whatever target is bound. */
  draw(camera: THREE.Camera, pointScale: number, tuning: SimulationTuning) {
    if (this.disposed) return;

    const fu = this.fluidMaterial.uniforms;
    fu.tPosition.value = this.position.read.texture;
    fu.uPointScale.value = pointScale;
    fu.uRadiusRest.value = tuning.radiusRest;
    fu.uRadiusLoose.value = tuning.radiusLoose;
    fu.uSupport.value = tuning.support;
    fu.uPixelWorldSize.value = this.seed.pixelWorldSize;

    const previous = this.renderer.getRenderTarget();
    const previousClear = this.renderer.autoClear;
    this.renderer.autoClear = true;
    this.renderer.setRenderTarget(this.fluid);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.fluidScene, camera);
    this.renderer.setRenderTarget(previous);
    this.renderer.autoClear = previousClear;

    // Smooth the accumulation into a single surface. Skipped outright while the
    // emblem holds together, so the resting artwork is never filtered.
    const passes = Math.round(tuning.fluidBlur);
    for (let i = 0; i < passes; i++) {
      this.fluidBlurMaterial.uniforms.tSource.value = this.fluid.texture;
      this.fluidBlurMaterial.uniforms.uDirection.value.set(1, 0);
      this.runQuad(this.fluidBlurMaterial, this.fluidScratch);
      this.fluidBlurMaterial.uniforms.tSource.value = this.fluidScratch.texture;
      this.fluidBlurMaterial.uniforms.uDirection.value.set(0, 1);
      this.runQuad(this.fluidBlurMaterial, this.fluid);
    }
    const source = this.fluid;

    const cu = this.compositeMaterial.uniforms;
    cu.tFluid.value = source.texture;
    cu.uThresholdLo.value = tuning.thresholdLo;
    cu.uThresholdHi.value = tuning.thresholdHi;
    cu.uNormalStrength.value = tuning.normalStrength;
    cu.uSupport.value = tuning.support;
    cu.uThicknessScale.value = tuning.thicknessScale;
    cu.uDebugThickness.value = MercurySimulation.debugThickness ? 1 : 0;

    this.quadMesh.material = this.compositeMaterial;
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  dispose() {
    this.disposed = true;
    for (const t of [
      this.position.read,
      this.position.write,
      this.velocity.read,
      this.velocity.write,
      this.densityA,
      this.densityB,
      this.fluid,
      this.fluidScratch,
    ]) {
      t.dispose();
    }
    this.tHome.dispose();
    this.tColour.dispose();
    this.tAttributes.dispose();
    for (const m of [
      this.velocityMaterial,
      this.positionMaterial,
      this.blurMaterial,
      this.fluidBlurMaterial,
      this.densityMaterial,
      this.fluidMaterial,
      this.compositeMaterial,
      this.copyMaterial,
    ]) {
      m?.dispose();
    }
    this.quadMesh.geometry.dispose();
    this.compositeMesh.geometry.dispose();
  }
}
