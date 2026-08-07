/**
 * GLSL for the mercury simulation and its screen-space fluid renderer.
 *
 * Written against GLSL ES 1.00, which WebGL2 contexts still accept, so the same
 * source runs everywhere without a second code path.
 *
 * The passes, in order per frame:
 *   1. density  — points splat additively into a coarse field
 *   2. blur     — one separable smoothing of that field
 *   3. velocity — forces integrate against the field
 *   4. position — advection
 *   5. fluid    — points splat colour and thickness at screen resolution
 *   6. composite— thickness becomes a surface, shaded as liquid metal
 */

/** Shared by every full-screen compute pass. */
export const quadVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * A cheap divergence-light flow field. Real curl noise is overkill for what
 * this does — keep the surface breathing so the metal never looks frozen.
 */
const FLOW = /* glsl */ `
vec3 flowField(vec3 p, float t) {
  return vec3(
    sin(p.y * 3.1 + t * 0.90) * cos(p.z * 2.3 - t * 0.61),
    sin(p.z * 2.7 - t * 0.72) * cos(p.x * 3.3 + t * 0.83),
    sin(p.x * 2.9 + t * 0.54) * cos(p.y * 2.1 - t * 0.95)
  );
}
`;

/**
 * Gaussian tightness of a splat, at rest and once loose. Exported because the
 * per-point weight normalisation needs the same numbers on both sides.
 */
export const SHARP_REST = 2.2;
export const SHARP_LOOSE = 1.5;

/**
 * Per-point support gate.
 *
 * uSupport is remapped so that a global 1.0 holds every point rigidly and 0.0
 * releases every point, while in between points let go in the order baked into
 * their release threshold — low mass first, so the emblem fails from underneath.
 */
const SUPPORT = /* glsl */ `
const float RELEASE_BAND = 0.16;
const float SHARP_REST_C = ${SHARP_REST.toFixed(2)};
const float SHARP_LOOSE_C = ${SHARP_LOOSE.toFixed(2)};
float localSupport(float release, float support) {
  float s = support * (1.0 + 2.0 * RELEASE_BAND) - RELEASE_BAND;
  return smoothstep(release - RELEASE_BAND, release + RELEASE_BAND, s);
}
`;

export const velocityFragment = /* glsl */ `
precision highp float;

uniform sampler2D tPosition;
uniform sampler2D tVelocity;
uniform sampler2D tHome;
uniform sampler2D tAttributes;
uniform sampler2D tDensity;

uniform float uDt;
uniform float uTime;
uniform float uSupport;

uniform float uStiffness;
uniform float uGravity;
uniform float uCohesion;
uniform float uTargetDensity;
uniform float uMaxSpeed;

uniform float uFloorY;
uniform float uFloorStiffness;
uniform float uFloorDamping;
uniform float uSpread;
/** Inward pull that gathers the landed mass, rather than letting it sheet. */
uniform float uGather;

uniform vec2 uDomain;      // half extents of the density field, world units
uniform vec2 uPointer;     // world-space pointer
uniform float uPointerStrength;

uniform float uRestFlow;   // surface motion while the emblem is intact
uniform float uFlow;       // surface motion once it is running
/**
 * Extra drag, on top of each point's own damping. Raised while the mass is
 * pooling: without it the pressure term and the density grid feed each other
 * and the puddle combs itself into regular ridges.
 */
uniform float uDamping;
/** Strength of the velocity-averaging term; see the XSPH note below. */
uniform float uXsph;

varying vec2 vUv;

${FLOW}
${SUPPORT}

vec2 toDensityUv(vec2 world) {
  return world / (2.0 * uDomain) + 0.5;
}

float densityAt(vec2 world) {
  vec2 uv = toDensityUv(world);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  return texture2D(tDensity, uv).r;
}

/** Local mass-weighted mean velocity, for the XSPH term. */
vec2 meanVelocityAt(vec2 world) {
  vec2 uv = toDensityUv(world);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec2(0.0);
  vec4 f = texture2D(tDensity, uv);
  return f.gb / max(f.r, 1e-4);
}

void main() {
  vec3 pos = texture2D(tPosition, vUv).xyz;
  vec3 vel = texture2D(tVelocity, vUv).xyz;
  vec4 home = texture2D(tHome, vUv);
  vec4 attr = texture2D(tAttributes, vUv);

  float mass = attr.x;
  float coh = attr.y;
  float damping = attr.z;
  float rnd = attr.w;

  float local = localSupport(home.w, uSupport);

  vec3 force = vec3(0.0);

  // The structural force. This is the only thing holding the emblem together.
  force += (home.xyz - pos) * uStiffness * local;

  // Gravity never switches off; while support holds, the spring simply wins,
  // which leaves the resting emblem sitting under a little load rather than
  // floating free of it.
  force.y -= uGravity * mass * mix(1.0, 0.10, local);

  // Cohesion and incompressibility from the density field. Under-dense points
  // are pulled into the mass, over-dense points push apart — that pairing is
  // what merges falling streams, lets droplets tear off, and then draws them
  // back into the body when they land close enough.
  float d = densityAt(pos.xy);
  // Sample the gradient well outside one density texel. A tight stencil makes
  // the pressure force resolve the grid itself, which shows up as ridges at the
  // texel spacing rather than as fluid.
  float e = 2.0 * uDomain.x / 48.0;
  float dx = densityAt(pos.xy + vec2(e, 0.0)) - densityAt(pos.xy - vec2(e, 0.0));
  float dy = densityAt(pos.xy + vec2(0.0, e)) - densityAt(pos.xy - vec2(0.0, e));
  vec2 grad = vec2(dx, dy) / (2.0 * e);
  float pressure = uTargetDensity - d;
  force.xy += grad * pressure * uCohesion * coh * (1.0 - local * 0.72);

  // Keep the slab from dispersing through depth once it is loose.
  force.z += (home.z - pos.z) * 1.8 * (1.0 - local) - pos.z * 0.6;

  // Gather. Landed metal is heavy and cohesive: it pools and then narrows,
  // rather than sheeting outward until it runs off the edges of the viewport.
  force.x -= pos.x * uGather * (1.0 - local);

  // Floor. Mass piles up, and the pressure term above turns the pile into a
  // spreading puddle rather than a heap.
  if (pos.y < uFloorY) {
    float pen = uFloorY - pos.y;
    force.y += pen * uFloorStiffness;
    vel.y *= uFloorDamping;
    float side = sign(pos.x + (rnd - 0.5) * 0.35);
    force.x += side * pen * uSpread;
  }

  // Pointer. Spring-smoothed on the CPU; strength is zero on touch devices.
  vec2 toPointer = pos.xy - uPointer;
  float pd = length(toPointer);
  force.xy += normalize(toPointer + 1e-5) * uPointerStrength * exp(-pd * pd * 5.0);

  // Surface life. Small while intact so the logo stays readable, larger once
  // the mass is moving so streams churn as they fall.
  vec3 flow = flowField(pos * 2.2 + rnd * 3.0, uTime);
  force += flow * mix(uFlow, uRestFlow, local);

  vel += force * uDt;

  /**
   * XSPH: pull each point's velocity toward the local mean.
   *
   * The pressure term above has many discrete equilibria, and a packed mass
   * settles into one of them — a regular lattice of evenly spaced blobs at the
   * smoothing length, which is unmistakably synthetic. Blending velocities with
   * the neighbourhood removes the relative motion that sustains the lattice and
   * has the side effect of making the metal behave as one cohesive body.
   */
  vec2 meanVel = meanVelocityAt(pos.xy);
  vel.xy = mix(vel.xy, meanVel, clamp(uXsph * uDt * 60.0, 0.0, 0.9));

  vel *= pow(damping * uDamping, uDt * 60.0);

  float speed = length(vel);
  if (speed > uMaxSpeed) vel *= uMaxSpeed / speed;

  gl_FragColor = vec4(vel, 1.0);
}
`;

export const positionFragment = /* glsl */ `
precision highp float;

uniform sampler2D tPosition;
uniform sampler2D tVelocity;
uniform float uDt;
uniform float uFloorY;
uniform vec2 uDomain;

varying vec2 vUv;

void main() {
  vec3 pos = texture2D(tPosition, vUv).xyz;
  vec3 vel = texture2D(tVelocity, vUv).xyz;

  pos += vel * uDt;

  // Hard stops so nothing can escape the simulated volume.
  pos.y = max(pos.y, uFloorY - 0.12);
  pos.x = clamp(pos.x, -uDomain.x, uDomain.x);
  pos.z = clamp(pos.z, -0.5, 0.5);

  gl_FragColor = vec4(pos, 1.0);
}
`;

/**
 * Additive splat of every point into the coarse field.
 *
 * The red channel carries density; green and blue carry weighted velocity, so
 * one pass yields both the field the pressure term differentiates and the local
 * mean velocity the XSPH term needs. The velocity is free — it rides in
 * channels the density pass was leaving empty.
 */
export const densityVertex = /* glsl */ `
precision highp float;

uniform sampler2D tPosition;
uniform sampler2D tVelocity;
uniform vec2 uDomain;
uniform float uSplat;

attribute vec2 aRef;

varying vec2 vVel;

void main() {
  vec3 pos = texture2D(tPosition, aRef).xyz;
  vVel = texture2D(tVelocity, aRef).xy;
  vec2 ndc = pos.xy / uDomain;
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = uSplat;
}
`;

export const densityFragment = /* glsl */ `
precision highp float;

uniform float uWeight;

varying vec2 vVel;

void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d, d) * 4.0;
  if (r2 > 1.0) discard;
  float w = exp(-r2 * 2.6) * uWeight;
  gl_FragColor = vec4(w, vVel * w, 1.0);
}
`;

/**
 * Separable smoothing of the fluid accumulation.
 *
 * This is what turns a spray of splats into one body. As the mass spreads its
 * points move apart, local coverage drops, and without this step the surface
 * breaks into thousands of separate beads instead of running metal.
 *
 * Width is built by repeating this pass, not by stretching it. The offsets are
 * the linear-sampling Gaussian taps, which assume roughly one texel of spacing;
 * scaling them up to reach a wide radius in one go undersamples the buffer and
 * lays visible comb banding across the whole mass. Iterating a compact kernel
 * grows sigma as the square root of the pass count with no aliasing.
 *
 * The pass count is driven by support, so at rest it is zero, the buffer is
 * passed through untouched, and the emblem keeps every pixel of its detail.
 * There is no second renderer to cut to — the same buffer simply stops being
 * filtered.
 */
export const fluidBlurFragment = /* glsl */ `
precision highp float;

uniform sampler2D tSource;
uniform vec2 uTexel;
uniform vec2 uDirection;

varying vec2 vUv;

/** Spacing between taps, in texels. Beyond about two this starts to alias. */
const float SPACING = 1.6;

void main() {
  vec2 step = uTexel * uDirection * SPACING;
  vec4 sum = texture2D(tSource, vUv) * 0.2270270270;
  sum += texture2D(tSource, vUv + step * 1.3846153846) * 0.3162162162;
  sum += texture2D(tSource, vUv - step * 1.3846153846) * 0.3162162162;
  sum += texture2D(tSource, vUv + step * 3.2307692308) * 0.0702702703;
  sum += texture2D(tSource, vUv - step * 3.2307692308) * 0.0702702703;
  gl_FragColor = sum;
}
`;

export const blurFragment = /* glsl */ `
precision highp float;

uniform sampler2D tSource;
uniform vec2 uTexel;
uniform vec2 uDirection;

varying vec2 vUv;

void main() {
  vec2 o = uTexel * uDirection;
  vec4 sum = texture2D(tSource, vUv) * 0.334;
  sum += texture2D(tSource, vUv + o) * 0.244;
  sum += texture2D(tSource, vUv - o) * 0.244;
  sum += texture2D(tSource, vUv + o * 2.0) * 0.089;
  sum += texture2D(tSource, vUv - o * 2.0) * 0.089;
  gl_FragColor = sum;
}
`;

/**
 * Fluid accumulation. Points write premultiplied colour and a thickness weight.
 * Splat radius is driven by support: tight enough at rest that each point paints
 * close to its own source pixel, widening smoothly as the mass runs, so the
 * emblem becomes fluid without ever cutting between two renderers.
 */
export const fluidVertex = /* glsl */ `
precision highp float;

uniform sampler2D tPosition;
uniform sampler2D tColour;
uniform sampler2D tHome;

uniform float uPointScale;      // world units -> device pixels
uniform float uRadiusRest;
uniform float uRadiusLoose;
uniform float uSupport;
uniform float uPixelWorldSize;  // world size of one artwork pixel
uniform float uCalibration;

attribute vec2 aRef;

varying vec4 vColour;
varying float vSharp;
varying float vWeight;

${SUPPORT}

void main() {
  vec3 pos = texture2D(tPosition, aRef).xyz;
  vec4 home = texture2D(tHome, aRef);
  float local = localSupport(home.w, uSupport);

  vColour = texture2D(tColour, aRef);

  float radius = mix(uRadiusLoose, uRadiusRest, local);
  vSharp = mix(SHARP_LOOSE_C, SHARP_REST_C, local);

  /**
   * Normalise each point's contribution by the kernel it is about to draw with,
   * so that "thickness 1.0" means the same coverage whatever radius this
   * particular point is using.
   *
   * A single global normalisation cannot do this. Radius is chosen per point
   * from that point's own support, so mid-collapse the emblem holds tight
   * splats at its top while loose ones run beneath it; normalising both against
   * one blended radius makes the still-supported parts read as far thinner than
   * they are, and the letters fade out instead of deforming.
   */
  float relative = uPixelWorldSize / max(radius, 1e-6);
  vWeight = uCalibration * relative * relative * 4.0 * vSharp / 3.14159265;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = radius * uPointScale;
}
`;

export const fluidFragment = /* glsl */ `
precision highp float;

varying vec4 vColour;
varying float vSharp;
varying float vWeight;

void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d, d) * 4.0;
  if (r2 > 1.0) discard;

  // Tight kernel at rest keeps the artwork crisp; softer once it is running so
  // neighbouring points fuse into a continuous body instead of reading as dots.
  float w = exp(-r2 * vSharp) * vColour.a * vWeight;

  gl_FragColor = vec4(vColour.rgb * w, w);
}
`;

/**
 * Turns accumulated thickness into a shaded liquid-metal surface.
 * Normals come from the thickness gradient, which for a body this shallow reads
 * as convincingly solid while costing four taps.
 */
export const compositeFragment = /* glsl */ `
precision highp float;

uniform sampler2D tFluid;
uniform vec2 uTexel;
uniform float uThresholdLo;
uniform float uThresholdHi;
uniform float uNormalStrength;
uniform float uSupport;
uniform float uEdgeFalloff;
/**
 * Normalises accumulated weight so that a solid resting surface reads about
 * 1.0 whatever the point count, splat size or zoom happens to be. Without it
 * every threshold in the choreography would have to be retuned per device.
 */
uniform float uThicknessScale;
/** Debug: 1 shows normalised thickness as greyscale, for calibration. */
uniform float uDebugThickness;

varying vec2 vUv;

float thickness(vec2 uv) {
  return texture2D(tFluid, uv).a * uThicknessScale;
}

// A dark studio: one broad soft-box overhead, a colder fill low down, and a
// hot streak that gives the chrome something to slide across as it moves.
vec3 studio(vec3 r) {
  float up = smoothstep(-0.4, 0.85, r.y);
  vec3 base = mix(vec3(0.012, 0.014, 0.018), vec3(0.84, 0.86, 0.90), up);

  // A broad frontal source. Without it every surface facing the viewer — which
  // is most of a shallow body — reflects only the dim middle of the gradient
  // and the metal reads as charcoal rather than chrome.
  float front = smoothstep(0.55, 1.0, r.z);
  base += vec3(0.52, 0.54, 0.58) * front;

  float box = smoothstep(0.42, 0.95, r.y) * smoothstep(0.75, 0.15, abs(r.x));
  base += vec3(1.0, 0.995, 0.98) * box * 1.22;

  float streak = smoothstep(0.30, 0.02, abs(r.y - 0.10 + r.x * 0.22));
  base += vec3(0.92, 0.95, 1.0) * streak * 0.32;

  float crossStreak = smoothstep(0.22, 0.015, abs(r.y + 0.34 + r.x * 0.58));
  base += vec3(0.82, 0.88, 0.96) * crossStreak * 0.24;

  // One controlled red reflection connects the running material to BRM's
  // accent without tinting the whole surface.
  float redRake = smoothstep(0.18, 0.015, abs(r.x - 0.72 + r.y * 0.18));
  base += vec3(0.50, 0.018, 0.035) * redRake * 0.58;

  float floorBounce = smoothstep(-0.9, -0.2, r.y) * (1.0 - up);
  base += vec3(0.10, 0.10, 0.12) * floorBounce;

  return base;
}

void main() {
  float t = thickness(vUv);
  if (uDebugThickness > 0.5) {
    gl_FragColor = vec4(vec3(t * 0.25), 1.0);
    return;
  }
  float alpha = smoothstep(uThresholdLo, uThresholdHi, t);
  if (alpha <= 0.001) discard;

  vec4 acc = texture2D(tFluid, vUv);
  vec3 tint = acc.rgb / max(acc.a, 1e-4);

  float tl = thickness(vUv - vec2(uTexel.x, 0.0));
  float tr = thickness(vUv + vec2(uTexel.x, 0.0));
  float tb = thickness(vUv - vec2(0.0, uTexel.y));
  float tt = thickness(vUv + vec2(0.0, uTexel.y));

  vec3 N = normalize(vec3(-(tr - tl), -(tt - tb), uEdgeFalloff / uNormalStrength));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 R = reflect(-V, N);

  vec3 env = studio(R);
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);

  // At rest the artwork is already a photograph of liquid metal: it carries its
  // own brushed highlights, its black flanks and its red bleed. Re-lighting it
  // would only degrade it, so the resting surface shows the source colour and
  // environment shading is mixed in as the emblem loses support and its
  // thickness gradients start to mean something. The blend is global and
  // continuous, so the material turns fluid without a seam.
  float melt = 1.0 - uSupport;

  // Liquid metal is a mirror: its brightness comes from what it reflects, not
  // from how bright its own pixels were. Multiplying the environment by the raw
  // source colour therefore doubles up the artwork's shading and drives the
  // running mass almost black. Instead the source colour is reduced to its hue
  // and used to tint reflectivity, so the palette survives — silver stays
  // silver, the red bleed stays red — while the environment supplies the light.
  float peak = max(max(tint.r, tint.g), tint.b);
  vec3 hue = tint / max(peak, 0.04);
  vec3 reflectivity = mix(vec3(0.94, 0.94, 0.95), hue, 0.5);

  float hardSpec = pow(max(0.0, dot(normalize(R), normalize(vec3(-0.28, 0.82, 0.5)))), 22.0);
  vec3 metal = env * reflectivity * 2.45;
  metal += fres * 0.82 * reflectivity;
  metal += hardSpec * vec3(1.0, 0.99, 0.96) * 1.35;
  metal *= 0.94 + 0.42 * smoothstep(uThresholdHi, uThresholdHi * 2.6, t);
  // Filmic compression keeps the extra reflection detail instead of clipping
  // broad highlights to flat white.
  metal = vec3(1.0) - exp(-metal * 1.12);

  vec3 colour = mix(tint, metal, melt);

  // A quiet moving highlight so the resting emblem still reads as a live
  // surface rather than a pasted image.
  colour += fres * 0.12 * uSupport;

  gl_FragColor = vec4(colour, alpha);
}
`;
