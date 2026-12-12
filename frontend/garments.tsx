import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Shape, Group, MathUtils } from 'three';

const cream = '#F7F6EF';
const forest = '#1F4D3F';
const sage = '#5FA37A';
const bevel = { depth: 0.13, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.055, bevelThickness: 0.055, curveSegments: 10 };

function garmentShape(jacket: boolean) {
  const s = new Shape();
  s.moveTo(-0.52, -0.85);
  s.quadraticCurveTo(-0.57, -0.3, -0.51, 0.27);
  s.lineTo(-0.85, jacket ? -0.45 : 0.18);
  s.lineTo(jacket ? -1.17 : -1.02, jacket ? -0.33 : 0.43);
  s.lineTo(-0.84, 0.89);
  s.quadraticCurveTo(-0.65, 1.03, -0.28, 1.07);
  s.quadraticCurveTo(0, jacket ? 0.86 : 0.6, 0.28, 1.07);
  s.quadraticCurveTo(0.65, 1.03, 0.84, 0.89);
  s.lineTo(jacket ? 1.17 : 1.02, jacket ? -0.33 : 0.43);
  s.lineTo(0.85, jacket ? -0.45 : 0.18);
  s.lineTo(0.51, 0.27);
  s.quadraticCurveTo(0.57, -0.3, 0.52, -0.85);
  s.quadraticCurveTo(0, -0.91, -0.52, -0.85);
  return s;
}

function Panel({ points, color, z = 0.21 }: { points: number[][]; color: string; z?: number }) {
  const shape = useMemo(() => {
    const s = new Shape();
    points.forEach(([x, y], i) => i === 0 ? s.moveTo(x, y) : s.lineTo(x, y));
    s.closePath();
    return s;
  }, [points]);
  return <mesh position-z={z}>
    <extrudeGeometry args={[shape, { ...bevel, depth: 0.015, bevelSize: 0.016, bevelThickness: 0.012 }]} />
    <meshStandardMaterial color={color} roughness={0.86} />
  </mesh>;
}

function Jacket() {
  const shape = useMemo(() => garmentShape(true), []);
  return <group>
    <mesh><extrudeGeometry args={[shape, bevel]} /><meshStandardMaterial color={forest} roughness={0.88} /></mesh>
    <Panel points={[[-0.23, 1.06], [-0.39, 0.83], [-0.17, 0.45], [0, 0.76]]} color={sage} />
    <Panel points={[[0.23, 1.06], [0.39, 0.83], [0.17, 0.45], [0, 0.76]]} color={sage} />
    <mesh position={[0, -0.14, 0.215]}><boxGeometry args={[0.019, 1.35, 0.015]} /><meshStandardMaterial color={sage} /></mesh>
    {[-1, 1].map((side) => <group key={side} position={[side * 0.3, 0.05, 0.21]}>
      <Panel points={[[-0.13, 0.1], [0.13, 0.1], [0.13, -0.17], [0, -0.23], [-0.13, -0.17]]} color={forest} z={0} />
      <mesh position={[0, 0.075, 0.025]}><boxGeometry args={[0.27, 0.025, 0.014]} /><meshStandardMaterial color={sage} /></mesh>
    </group>)}
    {[0.32, -0.03, -0.38, -0.73].map((y) => <mesh key={y} position={[0.04, y, 0.25]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.022, 0.022, 0.02, 10]} /><meshStandardMaterial color={cream} metalness={0.2} roughness={0.6} />
    </mesh>)}
  </group>;
}

function Shirt() {
  const shape = useMemo(() => garmentShape(false), []);
  return <group>
    <mesh><extrudeGeometry args={[shape, bevel]} /><meshStandardMaterial color={cream} roughness={1} /></mesh>
    <mesh position={[0, 0.94, 0.17]} scale={[1, 0.55, 1]}><torusGeometry args={[0.23, 0.025, 6, 32, Math.PI]} /><meshStandardMaterial color={sage} roughness={0.95} /></mesh>
    <mesh position={[0, -0.79, 0.2]}><boxGeometry args={[0.97, 0.015, 0.015]} /><meshStandardMaterial color={sage} transparent opacity={0.35} /></mesh>
  </group>;
}

function Bag() {
  const shape = useMemo(() => {
    const s = new Shape();
    s.moveTo(-0.55, 0.42); s.lineTo(0.55, 0.42);
    s.lineTo(0.64, -0.5); s.quadraticCurveTo(0, -0.66, -0.64, -0.5); s.closePath();
    return s;
  }, []);
  const handle = useMemo(() => {
    const s = new Shape();
    s.absarc(0, 0, 0.34, 0, Math.PI, false);
    s.lineTo(-0.26, 0); s.absarc(0, 0, 0.26, Math.PI, 0, true); s.closePath();
    return s;
  }, []);
  return <group>
    <mesh><extrudeGeometry args={[shape, { ...bevel, depth: 0.3 }]} /><meshStandardMaterial color={sage} roughness={0.95} /></mesh>
    {[0.035, 0.265].map((z) => <mesh key={z} position={[0, 0.41, z]}><extrudeGeometry args={[handle, { ...bevel, depth: 0.035, bevelSize: 0.01, bevelThickness: 0.01 }]} /><meshStandardMaterial color={forest} roughness={0.8} /></mesh>)}
    <mesh position={[0, 0.31, 0.37]}><boxGeometry args={[1.06, 0.018, 0.014]} /><meshStandardMaterial color={forest} /></mesh>
    <mesh position={[0, -0.09, 0.365]}><torusGeometry args={[0.12, 0.018, 6, 24]} /><meshStandardMaterial color={cream} /></mesh>
  </group>;
}

export function FashionObjects({ running, onReady }: { running: boolean; onReady: () => void }) {
  const root = useRef<Group>(null);
  const jacket = useRef<Group>(null);
  const shirt = useRef<Group>(null);
  const bag = useRef<Group>(null);
  const time = useRef(0);
  const ready = useRef(false);
  useFrame(({ pointer }, delta) => {
    if (!ready.current) { ready.current = true; onReady(); }
    if (!running || !root.current) return;
    time.current += Math.min(delta, 0.05);
    const t = time.current;
    // Pointer response is a gentle change in viewpoint, not an orbit configurator.
    root.current.rotation.y = MathUtils.damp(root.current.rotation.y, pointer.x * 0.12, 3, delta);
    root.current.rotation.x = MathUtils.damp(root.current.rotation.x, -pointer.y * 0.05, 3, delta);
    if (jacket.current) { jacket.current.position.y = 0.25 + Math.sin(t * 0.55) * 0.065; jacket.current.rotation.y = -0.2 + Math.sin(t * 0.3) * 0.09; }
    if (shirt.current) { shirt.current.position.y = 0.62 + Math.sin(t * 0.5 + 1.5) * 0.06; shirt.current.rotation.y = 0.24 + Math.sin(t * 0.28) * 0.08; }
    if (bag.current) { bag.current.position.y = -1.05 + Math.sin(t * 0.6 + 3) * 0.07; bag.current.rotation.y = -0.28 + Math.sin(t * 0.35) * 0.1; }
  });
  return <group ref={root}>
    <group ref={shirt} position={[1.05, 0.62, -0.55]} rotation={[0.04, 0.24, -0.18]} scale={0.82}><Shirt /></group>
    <group ref={jacket} position={[-0.27, 0.25, 0.15]} rotation={[0.03, -0.2, 0.13]} scale={1.16}><Jacket /></group>
    <group ref={bag} position={[0.72, -1.05, 0.75]} rotation={[-0.08, -0.28, -0.12]} scale={0.94}><Bag /></group>
  </group>;
}
