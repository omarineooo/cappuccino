"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

/**
 * The hero scene: the Cappuccino mark in 3D.
 * A glazed cup between two code brackets, a swirling crema shader and rising steam.
 * `progress` (0 → 1) is written by the scroll timeline and drives the camera dive.
 */

export type ProgressRef = { current: number };

const CREMA = new THREE.Color("#f5efe6");
const CARAMEL = new THREE.Color("#d5aa83");
const CAPPUCCINO = new THREE.Color("#b98a65");
const MOCHA = new THREE.Color("#8b5e3c");

/* ----------------------------- Crema shader ----------------------------- */

const cremaVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const cremaFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uCrema;
  uniform vec3 uCaramel;
  uniform vec3 uCappuccino;
  uniform vec3 uMocha;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x);

    // Slow spiral swirl, like milk folded into espresso
    float swirl = a + uTime * 0.18 + r * 3.2;
    vec2 q = vec2(cos(swirl), sin(swirl)) * r * 2.4;
    float n = fbm(q + uTime * 0.04);

    // Rosetta-like rings, bent by the noise
    float rings = sin(r * 10.0 - uTime * 0.45 + n * 6.0 + sin(a * 2.0 + uTime * 0.2) * 0.8) * 0.5 + 0.5;
    float art = smoothstep(0.7, 0.95, rings) * (1.0 - smoothstep(0.5, 0.86, r));

    vec3 col = mix(uCaramel, uCappuccino, smoothstep(0.25, 0.85, n));
    col = mix(col, uCrema, art * 0.9);
    // Darker espresso ring at the wall
    col = mix(col, uMocha, smoothstep(0.82, 1.0, r));
    // Soft highlight
    col += 0.06 * smoothstep(0.5, 0.0, length(p - vec2(-0.25, 0.3)));

    gl_FragColor = vec4(col, 1.0);
  }
`;

function Crema() {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uCrema: { value: CREMA },
      uCaramel: { value: CARAMEL },
      uCappuccino: { value: CAPPUCCINO },
      uMocha: { value: MOCHA },
    }),
    [],
  );
  useFrame((_, dt) => {
    if (mat.current) mat.current.uniforms.uTime.value += dt;
  });
  return (
    <mesh position={[0, 1.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.965, 96]} />
      <shaderMaterial ref={mat} vertexShader={cremaVertex} fragmentShader={cremaFragment} uniforms={uniforms} />
    </mesh>
  );
}

/* --------------------------------- Cup --------------------------------- */

function Cup() {
  const body = useMemo(() => {
    const pts = [
      [0, 0],
      [0.6, 0],
      [0.7, 0.05],
      [0.84, 0.32],
      [0.96, 0.76],
      [1.03, 1.12],
      [1.06, 1.3],
      [1.05, 1.34],
      [1.0, 1.33],
      [0.98, 1.22],
      [0.94, 0.86],
      [0.82, 0.42],
      [0.58, 0.16],
      [0, 0.14],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 112);
  }, []);

  return (
    <group>
      <mesh geometry={body}>
        <meshPhysicalMaterial
          color="#4a2f24"
          roughness={0.32}
          metalness={0}
          clearcoat={1}
          clearcoatRoughness={0.12}
          sheen={0.4}
          sheenColor="#d5aa83"
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Handle: a partial torus centered on the +x side */}
      <mesh position={[1.0, 0.72, 0]} rotation={[0, 0, -Math.PI * 0.62]}>
        <torusGeometry args={[0.3, 0.075, 24, 64, Math.PI * 1.24]} />
        <meshPhysicalMaterial color="#4a2f24" roughness={0.32} clearcoat={1} clearcoatRoughness={0.12} />
      </mesh>
      <Crema />
    </group>
  );
}

/* -------------------------------- Steam -------------------------------- */

const steamVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixel;
  attribute float aSeed;
  attribute float aLane;
  varying float vAlpha;
  void main() {
    float t = fract(uTime * (0.09 + aSeed * 0.05) + aSeed);
    vec3 p = vec3(0.0);
    p.y = 1.3 + t * 2.4;
    // Particles share one S-curve per lane, so they read as two wisps like the logo
    float wave = sin(p.y * 2.4 - uTime * 0.9 + aLane * 4.0);
    p.x = aLane * 0.34 + wave * 0.16 * (0.35 + t) + (aSeed - 0.5) * 0.06;
    p.z = cos(p.y * 1.7 - uTime * 0.6 + aLane) * 0.08 * t;
    vAlpha = smoothstep(0.0, 0.18, t) * (1.0 - smoothstep(0.55, 1.0, t));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (18.0 + t * 46.0) * uPixel / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const steamFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vAlpha * 0.2;
    gl_FragColor = vec4(uColor, a);
  }
`;

function Steam({ count }: { count: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const dpr = useThree((s) => s.viewport.dpr);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const seeds = new Float32Array(count);
    const lanes = new Float32Array(count);
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random so the scene looks identical on every load
      seeds[i] = (Math.sin(i * 91.7) * 43758.5453) % 1;
      seeds[i] = Math.abs(seeds[i]);
      lanes[i] = i % 2 === 0 ? -0.55 : 0.55;
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    g.setAttribute("aLane", new THREE.BufferAttribute(lanes, 1));
    return g;
  }, [count]);

  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uPixel: { value: 1 }, uColor: { value: CARAMEL } }), []);

  useFrame((_, dt) => {
    if (!mat.current) return;
    mat.current.uniforms.uTime.value += dt;
    mat.current.uniforms.uPixel.value = dpr * 3;
  });

  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial
        ref={mat}
        vertexShader={steamVertex}
        fragmentShader={steamFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

/* ------------------------------- Brackets ------------------------------- */

function Bracket({ side }: { side: -1 | 1 }) {
  const arm = 0.62;
  const off = (arm / 2) * Math.SQRT1_2;
  return (
    <group scale={[side, 1, 1]}>
      <mesh position={[off, off, 0]} rotation={[0, 0, -Math.PI / 4]}>
        <capsuleGeometry args={[0.11, arm, 10, 20]} />
        <meshStandardMaterial color="#f5efe6" roughness={0.45} />
      </mesh>
      <mesh position={[off, -off, 0]} rotation={[0, 0, Math.PI / 4]}>
        <capsuleGeometry args={[0.11, arm, 10, 20]} />
        <meshStandardMaterial color="#f5efe6" roughness={0.45} />
      </mesh>
    </group>
  );
}

/* --------------------------------- Rig --------------------------------- */

const tmpTarget = new THREE.Vector3();
const camFrom = new THREE.Vector3();
const camTo = new THREE.Vector3();

function Rig({ progress, still }: { progress: ProgressRef; still: boolean }) {
  const root = useRef<THREE.Group>(null);
  const cup = useRef<THREE.Group>(null);
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const mobile = size.width < 768;
  const smooth = useRef(0);
  const time = useRef(0);

  // Layout is derived from the visible world size at the cup's distance,
  // so the composition holds on any screen ratio.
  const layout = useMemo(() => {
    const dist = mobile ? 10.5 : 9.2;
    const fov = THREE.MathUtils.degToRad(34);
    const visH = 2 * dist * Math.tan(fov / 2);
    const visW = visH * (size.width / size.height);
    const groupW = 4.9; // brackets + cup
    const share = mobile ? 0.92 : 0.46; // share of the screen width the mark may use
    const scale = Math.min(1.15, (visW * share) / groupW);
    const baseX = mobile ? 0 : visW * 0.23;
    const baseY = mobile ? visH * 0.14 : -0.1;
    return { dist, scale, baseX, baseY };
  }, [mobile, size.width, size.height]);

  useFrame((state, dt) => {
    time.current += dt;
    const t = time.current;
    const p = THREE.MathUtils.damp(smooth.current, progress.current, 6, dt);
    smooth.current = p;
    const ease = p * p * (3 - 2 * p);

    // Composition: cup sits right of the headline on desktop, above it on mobile
    const { baseX, baseY, scale, dist } = layout;
    if (root.current) {
      root.current.position.x = THREE.MathUtils.lerp(baseX, 0, ease);
      root.current.position.y = THREE.MathUtils.lerp(baseY, 0, ease);
      root.current.scale.setScalar(THREE.MathUtils.lerp(scale, 1, ease));
    }

    // Pointer parallax (disabled while diving)
    const px = still ? 0 : state.pointer.x * (1 - ease);
    const py = still ? 0 : state.pointer.y * (1 - ease);
    if (cup.current) {
      cup.current.rotation.y = THREE.MathUtils.damp(cup.current.rotation.y, px * 0.45 + (still ? 0 : Math.sin(t * 0.3) * 0.08), 4, dt);
      cup.current.rotation.x = THREE.MathUtils.damp(cup.current.rotation.x, -py * 0.12, 4, dt);
      cup.current.position.y = still ? 0 : Math.sin(t * 0.8) * 0.04;
    }
    const spread = 2.05 + ease * 3.2;
    if (left.current) {
      left.current.position.set(-spread - px * 0.25, 0.72 + (still ? 0 : Math.sin(t * 0.9) * 0.06), 0.2);
      left.current.rotation.y = THREE.MathUtils.damp(left.current.rotation.y, px * 0.6, 3, dt);
    }
    if (right.current) {
      right.current.position.set(spread - px * 0.25, 0.72 + (still ? 0 : Math.sin(t * 0.9 + 1.4) * 0.06), 0.2);
      right.current.rotation.y = THREE.MathUtils.damp(right.current.rotation.y, px * 0.6, 3, dt);
    }

    // Camera dives from a three-quarter view into the crema
    // A three-quarter top view so the crema swirl is visible
    camFrom.set(0, dist * 0.36, dist);
    camTo.set(0, 4.2, 0.35);
    camera.position.lerpVectors(camFrom, camTo, ease);
    tmpTarget.set(0, THREE.MathUtils.lerp(0.55, 1.2, ease), 0);
    camera.lookAt(tmpTarget);
  });

  return (
    <group ref={root}>
      <group ref={cup}>
        <Cup />
      </group>
      <group ref={left}>
        <Bracket side={1} />
      </group>
      <group ref={right}>
        <Bracket side={-1} />
      </group>
      <Steam count={mobile ? 90 : 160} />
    </group>
  );
}

export default function CupScene({
  progress,
  active,
  still,
  onReady,
}: {
  progress: ProgressRef;
  active: boolean;
  still: boolean;
  onReady?: () => void;
}) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      frameloop={active ? (still ? "demand" : "always") : "never"}
      camera={{ fov: 34, near: 0.1, far: 50, position: [0, 3.3, 9.2] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        onReady?.();
      }}
      aria-hidden
    >
      <ambientLight intensity={0.55} color="#ffe9d6" />
      <directionalLight position={[3, 5, 4]} intensity={2.4} color="#fff3e6" />
      <pointLight position={[-3, 2.5, -2.5]} intensity={28} color="#d5aa83" distance={12} />
      <pointLight position={[3.5, 1, -2]} intensity={14} color="#b98a65" distance={10} />
      <spotLight position={[0, 6, 2]} angle={0.5} penumbra={0.8} intensity={30} color="#fff6ea" />
      <Rig progress={progress} still={still} />
    </Canvas>
  );
}
