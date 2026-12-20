"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";

/**
 * The hero scene: the Cappuccino mark in 3D.
 * A porcelain cup on its saucer between two glazed code brackets, a poured rosetta and rising steam.
 * It keeps a slow idle motion at all times; reduced motion only drops the pointer parallax.
 * `progress` (0 → 1) is written by the scroll timeline and drives the camera dive.
 */

export type ProgressRef = { current: number };


/* ----------------------------- Crema shader ----------------------------- */

const cremaVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// A poured rosetta on a tiger-striped crema, with micro-foam and a soft gloss.
const cremaFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uMilk;
  uniform vec3 uCrema;
  uniform vec3 uDeep;
  uniform vec3 uEdge;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);

    // The foam drifts very slowly, like a freshly poured cup settling
    float ang = uTime * 0.05;
    mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
    vec2 q = rot * p;
    float flow = fbm(q * 3.0 + vec2(uTime * 0.03, -uTime * 0.02));
    q += (flow - 0.5) * 0.06;

    // Crema: darker at the wall, golden toward the middle, with tiger flecks
    vec3 col = mix(uCrema, uDeep, smoothstep(0.35, 0.98, r + (flow - 0.5) * 0.25));
    float fleck = fbm(q * 18.0);
    col = mix(col, uDeep, smoothstep(0.55, 0.8, fleck) * 0.35);

    // Rosetta: curved leaves stacked along a stem, inside a teardrop envelope
    float y = q.y;
    float env = (0.62 - abs(y + 0.05) * 0.55) * smoothstep(-0.72, -0.35, y) * (1.0 - smoothstep(0.42, 0.62, y));
    float leaves = sin((y + q.x * q.x * 1.9) * 30.0);
    float leaf = smoothstep(0.05, 0.35, leaves) * (1.0 - smoothstep(env - 0.05, env, abs(q.x)));
    // Heart at the top of the rosetta
    vec2 h = (q - vec2(0.0, 0.5)) * vec2(1.0, 1.15);
    float heart = length(vec2(h.x, h.y - sqrt(abs(h.x)) * 0.45)) - 0.2;
    float milk = max(leaf, 1.0 - smoothstep(-0.02, 0.02, heart));
    // Stem pulled through the pattern
    milk = max(milk, (1.0 - smoothstep(0.008, 0.02, abs(q.x))) * smoothstep(-0.78, -0.6, y) * (1.0 - smoothstep(0.35, 0.5, y)));
    // Milk edges soften into the crema
    milk *= 0.85 + 0.15 * fbm(q * 40.0);
    col = mix(col, uMilk, milk * 0.94);

    // Micro-foam grain
    col *= 0.94 + 0.08 * noise(q * 160.0);
    // Ring where the liquid meets the porcelain
    col = mix(col, uEdge, smoothstep(0.9, 1.0, r));
    // Soft wet gloss from the key light
    col += 0.09 * smoothstep(0.55, 0.0, length(p - vec2(-0.32, 0.38)));

    gl_FragColor = vec4(col, 1.0);
  }
`;

function Crema() {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMilk: { value: new THREE.Color("#f6eee2") },
      uCrema: { value: new THREE.Color("#c48a55") },
      uDeep: { value: new THREE.Color("#7a4a28") },
      uEdge: { value: new THREE.Color("#4a2a17") },
    }),
    [],
  );
  useFrame((_, dt) => {
    if (mat.current) mat.current.uniforms.uTime.value += dt;
  });
  return (
    <mesh position={[0, 1.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.975, 128]} />
      <shaderMaterial ref={mat} vertexShader={cremaVertex} fragmentShader={cremaFragment} uniforms={uniforms} />
    </mesh>
  );
}

/* --------------------------------- Cup --------------------------------- */

// Smooth a 2D profile so the lathe has no faceted kinks
function profile(points: [number, number][], samples: number) {
  const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return curve.getPoints(samples);
}

function Porcelain() {
  return (
    <meshPhysicalMaterial
      color="#f4ede3"
      roughness={0.18}
      metalness={0}
      clearcoat={1}
      clearcoatRoughness={0.06}
      sheen={0.25}
      sheenColor="#ffe9d2"
      envMapIntensity={1.1}
      side={THREE.DoubleSide}
    />
  );
}

function Cup() {
  const body = useMemo(() => {
    // Outer wall up to a rounded rim, then the inner wall back down
    const outer = profile(
      [
        [0.0, 0.0],
        [0.46, 0.0],
        [0.56, 0.06],
        [0.74, 0.3],
        [0.9, 0.68],
        [1.0, 1.05],
        [1.04, 1.26],
      ],
      60,
    );
    const rim = [new THREE.Vector2(1.045, 1.3), new THREE.Vector2(1.03, 1.325), new THREE.Vector2(1.0, 1.322)];
    const inner = profile(
      [
        [0.985, 1.29],
        [0.955, 1.05],
        [0.86, 0.68],
        [0.7, 0.33],
        [0.45, 0.12],
        [0.0, 0.1],
      ],
      60,
    );
    return new THREE.LatheGeometry([...outer, ...rim, ...inner], 160);
  }, []);

  const handle = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.94, 1.02, 0),
      new THREE.Vector3(1.32, 1.04, 0),
      new THREE.Vector3(1.5, 0.82, 0),
      new THREE.Vector3(1.4, 0.52, 0),
      new THREE.Vector3(1.1, 0.36, 0),
      new THREE.Vector3(0.8, 0.34, 0),
    ]);
    return new THREE.TubeGeometry(curve, 96, 0.068, 24, false);
  }, []);

  return (
    <group>
      <mesh geometry={body} castShadow>
        <Porcelain />
      </mesh>
      <mesh geometry={handle} castShadow>
        <Porcelain />
      </mesh>
      <Crema />
    </group>
  );
}

/* ----------------------------- Soft shadow ----------------------------- */

// A round falloff painted once: dense in the middle, gone well before the edge,
// so the shadow never shows the outline of the plane it is drawn on.
function useShadowTexture() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "rgba(10,6,4,1)");
    grd.addColorStop(0.45, "rgba(10,6,4,0.72)");
    grd.addColorStop(0.74, "rgba(10,6,4,0.22)");
    grd.addColorStop(0.92, "rgba(10,6,4,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

// Two layers under the saucer: a wide, faint pool that gives the scene depth,
// and a tighter, darker core where the saucer rests. Both breathe with the float:
// when the cup rises the core spreads and fades a little, like a real shadow.
function SoftShadow({ lift }: { lift: RefObject<THREE.Group | null> }) {
  const tex = useShadowTexture();
  const pool = useRef<THREE.Mesh>(null);
  const core = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const y = lift.current?.position.y ?? 0; // about ±0.06
    if (core.current) {
      core.current.scale.setScalar(5 * (1 + y * 1.6));
      (core.current.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - y * 2.4);
    }
    if (pool.current) {
      (pool.current.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - y * 1.2);
    }
  });

  return (
    <group position={[0, -0.115, 0.3]} rotation-x={-Math.PI / 2}>
      <mesh ref={pool} scale={9} renderOrder={-2}>
        <planeGeometry />
        <meshBasicMaterial map={tex} transparent opacity={0.45} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={core} scale={5} position-z={0.002} renderOrder={-1}>
        <planeGeometry />
        <meshBasicMaterial map={tex} transparent opacity={0.85} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Saucer() {
  const geo = useMemo(() => {
    const pts = profile(
      [
        [0.0, 0.0],
        [0.8, 0.0],
        [0.86, -0.06],
        [1.0, -0.07],
        [1.05, -0.02],
        [1.45, 0.04],
        [1.72, 0.16],
        [1.76, 0.19],
        [1.73, 0.2],
        [1.42, 0.1],
        [1.0, 0.05],
        [0.0, 0.04],
      ],
      90,
    );
    return new THREE.LatheGeometry(pts, 160);
  }, []);
  return (
    <mesh geometry={geo} position={[0, -0.04, 0]} receiveShadow>
      <Porcelain />
    </mesh>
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
    gl_PointSize = (26.0 + t * 70.0) * uPixel / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const steamFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vAlpha * 0.11;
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

  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uPixel: { value: 1 }, uColor: { value: new THREE.Color("#fff4e8") } }), []);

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

function Glaze() {
  return <meshPhysicalMaterial color="#efe4d4" roughness={0.2} clearcoat={1} clearcoatRoughness={0.06} envMapIntensity={1.1} />;
}

function Bracket({ side }: { side: -1 | 1 }) {
  const arm = 0.62;
  const off = (arm / 2) * Math.SQRT1_2;
  return (
    <group scale={[side, 1, 1]}>
      <mesh position={[off, off, 0]} rotation={[0, 0, -Math.PI / 4]}>
        <capsuleGeometry args={[0.13, arm, 12, 24]} />
        <Glaze />
      </mesh>
      <mesh position={[off, -off, 0]} rotation={[0, 0, Math.PI / 4]}>
        <capsuleGeometry args={[0.13, arm, 12, 24]} />
        <Glaze />
      </mesh>
    </group>
  );
}

/* --------------------------------- Rig --------------------------------- */

const tmpTarget = new THREE.Vector3();
const camFrom = new THREE.Vector3();
const camTo = new THREE.Vector3();

function Rig({ progress, still, rtl }: { progress: ProgressRef; still: boolean; rtl: boolean }) {
  const root = useRef<THREE.Group>(null);
  const cup = useRef<THREE.Group>(null);
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  // Below 1024px the cup sits above the headline (phones and tablets)
  const mobile = size.width < 1024;
  const smooth = useRef(0);
  const time = useRef(0);

  // Layout is derived from the visible world size at the cup's distance,
  // so the composition holds on any screen ratio.
  const layout = useMemo(() => {
    const dist = mobile ? 10.5 : 9.2;
    const fov = THREE.MathUtils.degToRad(34);
    const visH = 2 * dist * Math.tan(fov / 2);
    const visW = visH * (size.width / size.height);
    const groupW = 5.4; // brackets + cup
    const share = mobile ? 0.92 : 0.42; // share of the screen width the mark may use
    // Also bound by height, so short landscape screens keep room for the headline
    const scale = Math.min(1.15, (visW * share) / groupW, mobile ? (visH * 0.26) / 1.9 : Infinity);
    // In Arabic the headline sits on the right, so the cup moves to the left
    const baseX = mobile ? 0 : visW * 0.24 * (rtl ? -1 : 1);
    const baseY = mobile ? visH * 0.14 : -0.1;
    return { dist, scale, baseX, baseY };
  }, [mobile, rtl, size.width, size.height]);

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

    // Idle motion never stops: a slow turn that shows the handle, and a gentle float.
    // Reduced motion keeps it, only smaller, and ignores the pointer.
    const amp = still ? 0.45 : 1;
    const idle = 1 - ease;
    const px = still ? 0 : state.pointer.x * idle;
    const py = still ? 0 : state.pointer.y * idle;
    if (cup.current) {
      const turn = (Math.sin(t * 0.32) * 0.55 - 0.35) * amp * idle;
      cup.current.rotation.y = THREE.MathUtils.damp(cup.current.rotation.y, turn + px * 0.4, 3, dt);
      cup.current.rotation.x = THREE.MathUtils.damp(cup.current.rotation.x, -py * 0.1, 3, dt);
      cup.current.rotation.z = Math.sin(t * 0.5) * 0.025 * amp * idle;
      cup.current.position.y = Math.sin(t * 0.8) * 0.06 * amp * idle;
    }
    const spread = 2.3 + ease * 3.2;
    if (left.current) {
      left.current.position.set(-spread - px * 0.25, 0.72 + Math.sin(t * 0.9) * 0.08 * amp, 0.2);
      left.current.rotation.y = THREE.MathUtils.damp(left.current.rotation.y, px * 0.5, 3, dt);
    }
    if (right.current) {
      right.current.position.set(spread - px * 0.25, 0.72 + Math.sin(t * 0.9 + 1.4) * 0.08 * amp, 0.2);
      right.current.rotation.y = THREE.MathUtils.damp(right.current.rotation.y, px * 0.5, 3, dt);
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
        <Saucer />
        <Cup />
      </group>
      <SoftShadow lift={cup} />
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
  rtl = false,
  onReady,
}: {
  progress: ProgressRef;
  active: boolean;
  still: boolean;
  rtl?: boolean;
  onReady?: () => void;
}) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      frameloop={active ? "always" : "never"}
      camera={{ fov: 34, near: 0.1, far: 50, position: [0, 3.3, 9.2] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        onReady?.();
      }}
      aria-hidden
    >
      {/* A small built-in studio for reflections on the glaze: no HDR download */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3} color="#fff4e6" position={[0, 5, 2]} scale={[8, 3, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={2.2} color="#ffe2c4" position={[-5, 1.5, 2]} scale={[2, 6, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} color="#d5aa83" position={[5, 1, -1]} scale={[2, 5, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer form="ring" intensity={1.5} color="#fff" position={[2, 3, 5]} scale={1.5} />
      </Environment>
      <ambientLight intensity={0.25} color="#ffe9d6" />
      <directionalLight position={[3, 6, 4]} intensity={1.6} color="#fff3e6" />
      <pointLight position={[-3, 2.5, -2.5]} intensity={18} color="#d5aa83" distance={12} />
      <Rig progress={progress} still={still} rtl={rtl} />
    </Canvas>
  );
}
