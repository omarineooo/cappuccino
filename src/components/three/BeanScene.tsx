"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/**
 * The About hero: three roasted coffee beans circling each other, one for each
 * of us, inside a slow drift of smaller beans. The trio follows the pointer and
 * opens up as the page scrolls. Reduced motion keeps a slow idle turn only.
 */

/** A coffee bean: a flattened ellipsoid with the S-shaped crease on its face. */
function beanGeometry(widthSegments: number, heightSegments: number) {
  const geometry = new THREE.SphereGeometry(1, widthSegments, heightSegments);
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const x = v.x * 0.74;
    const y = v.y;
    let z = v.z * 0.56;
    if (z > 0) {
      // Distance to the crease line, which bends like an S along the bean.
      const s = x - 0.1 * Math.sin(y * 2.6);
      const crease = Math.exp(-(s * s) / 0.006) * (1 - Math.abs(y) ** 4);
      z -= 0.3 * crease * (z / 0.56);
    }
    position.setXYZ(i, x, y, z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const roast = new THREE.MeshPhysicalMaterial({
  color: "#5b3825",
  roughness: 0.38,
  metalness: 0,
  clearcoat: 0.9,
  clearcoatRoughness: 0.28,
  sheen: 0.4,
  sheenColor: new THREE.Color("#d5aa83"),
});

const pointer = { x: 0, y: 0 };

function Trio({ side, still }: { side: number; still: boolean }) {
  const group = useRef<THREE.Group>(null);
  const beans = useRef<(THREE.Mesh | null)[]>([]);
  const geometry = useMemo(() => beanGeometry(96, 64), []);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const scroll = Math.min(1, window.scrollY / window.innerHeight);
    const speed = still ? 0.12 : 0.35;

    g.rotation.z += delta * speed * 0.5;
    const tx = still ? 0 : pointer.y * 0.35;
    const ty = still ? 0 : pointer.x * 0.5;
    g.rotation.x += (tx - g.rotation.x) * 0.05;
    g.rotation.y += (ty - g.rotation.y) * 0.05;
    g.position.x = side;
    g.position.y = 0.15 + scroll * 1.6;

    beans.current.forEach((bean, i) => {
      if (!bean) return;
      const angle = (i / 3) * Math.PI * 2;
      // The three open up as the page scrolls, like a team spreading over a problem set.
      const radius = 1.05 + scroll * 0.9;
      bean.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, Math.sin(t * 0.8 + i * 2) * 0.25);
      bean.rotation.x = t * (0.3 + i * 0.08) * (still ? 0.3 : 1) + i;
      bean.rotation.y = t * (0.45 - i * 0.05) * (still ? 0.3 : 1) + i * 2;
    });
  });

  return (
    <group ref={group}>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            beans.current[i] = m;
          }}
          geometry={geometry}
          material={roast}
          scale={0.78}
        />
      ))}
    </group>
  );
}

const FIELD = 55;

/** Fixed layout from a tiny deterministic generator: the same field on every visit. */
const SEEDS = (() => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  return Array.from({ length: FIELD }, () => ({
    x: (rand() - 0.5) * 18,
    y: (rand() - 0.5) * 11,
    z: -2 - rand() * 7,
    s: 0.08 + rand() * 0.16,
    r: rand() * Math.PI * 2,
    v: 0.15 + rand() * 0.35,
  }));
})();

function Field({ still }: { still: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => beanGeometry(28, 18), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    const m = mesh.current;
    if (!m) return;
    const t = state.clock.elapsedTime * (still ? 0.25 : 1);
    SEEDS.forEach((p, i) => {
      // Rises slowly and wraps around, like steam carrying beans.
      const y = ((p.y + t * p.v * 0.4 + 5.5) % 11) - 5.5;
      dummy.position.set(p.x + Math.sin(t * 0.3 + p.r) * 0.3, y, p.z);
      dummy.rotation.set(p.r + t * p.v, p.r * 0.5 + t * p.v * 0.7, 0);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geometry, roast, FIELD]} />;
}

export default function BeanScene({ rtl, still }: { rtl: boolean; still: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [wide, setWide] = useState(true);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    // No frames while the hero is off screen.
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    io.observe(el);
    const query = window.matchMedia("(min-width: 1024px)");
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener("change", sync);
    const move = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      io.disconnect();
      query.removeEventListener("change", sync);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  // On wide screens the trio sits beside the title (left in Arabic), on phones behind it.
  const side = wide ? (rtl ? -1.75 : 1.75) : 0;

  return (
    <div ref={holder} className="absolute inset-0">
      <Canvas
        dpr={[1, 1.75]}
        frameloop={visible ? "always" : "never"}
        camera={{ fov: 35, near: 0.1, far: 40, position: [0, 0, 8] }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.1;
        }}
        aria-hidden
      >
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={3} color="#fff4e6" position={[0, 5, 3]} scale={[8, 3, 1]} rotation-x={Math.PI / 2} />
          <Lightformer form="rect" intensity={2} color="#ffe2c4" position={[-5, 1, 2]} scale={[2, 6, 1]} rotation-y={Math.PI / 2} />
          <Lightformer form="ring" intensity={2} color="#d5aa83" position={[3, -2, 4]} scale={2} />
        </Environment>
        <ambientLight intensity={0.3} color="#ffe9d6" />
        <directionalLight position={[3, 5, 6]} intensity={1.8} color="#fff3e6" />
        <pointLight position={[-3, -2, 3]} intensity={20} color="#d5aa83" distance={14} />
        <Trio side={side} still={still} />
        <Field still={still} />
      </Canvas>
    </div>
  );
}
