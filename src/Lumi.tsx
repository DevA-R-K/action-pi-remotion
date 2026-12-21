import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, Easing, useCurrentFrame, staticFile, Audio} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {loadFont} from '@remotion/google-fonts/Fraunces';

const {fontFamily} = loadFont('normal', {weights: ['400', '600'], subsets: ['latin']});
export const LUMI_DURATION = 900;
const W = 1080, H = 1920;
const SEA_Y = -60;

// deterministic random
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const ease = Easing.bezier(0.45, 0, 0.25, 1);
const key = (f: number, frames: number[], vals: number[]) =>
  interpolate(f, frames, vals, {easing: ease, extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

// ---------- glow texture ----------
const useGlowTex = () =>
  useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.15, 'rgba(255,255,255,0.75)');
    grd.addColorStop(0.4, 'rgba(255,255,255,0.18)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

const Glow: React.FC<{tex: THREE.Texture; color: string; size: number; opacity?: number; position?: [number, number, number]}> = ({tex, color, size, opacity = 1, position}) => (
  <sprite position={position} scale={[size, size, 1]}>
    <spriteMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
  </sprite>
);

// ---------- camera ----------
const CameraRig: React.FC<{f: number}> = ({f}) => {
  const {camera} = useThree();
  const K = [0, 180, 380, 420, 520, 660, 780, 899];
  const px = key(f, K, [0, 0, 0, 0, 0, -5, -1, 0]);
  const py = key(f, K, [3, 1.5, 0.5, 0.5, -49, -55, -54, -50]);
  const pz = key(f, K, [34, 20, 11, 11, 15, 9, 13, 24]);
  const lx = key(f, K, [0, 0, 0, 0, 0, 3, 1, 0]);
  const ly = key(f, K, [0, 0, 0, -2, -56, -58.5, -57, -57]);
  const lz = key(f, K, [0, 0, 0, 0, -5, -10, -7, -9]);
  camera.position.set(px + Math.sin(f / 70) * 0.3, py + Math.sin(f / 53) * 0.15, pz);
  camera.lookAt(lx, ly, lz);
  return null;
};

// ---------- sky ----------
const Starfield: React.FC<{f: number}> = ({f}) => {
  const geo = useMemo(() => {
    const r = rng(7);
    const n = 4000;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, th = r() * Math.PI * 2, rad = 150 + r() * 150;
      const s = Math.sqrt(1 - u * u);
      pos.set([rad * s * Math.cos(th), rad * u, rad * s * Math.sin(th)], i * 3);
      const warm = r();
      col.set(warm > 0.7 ? [1, 0.85, 0.7] : warm > 0.4 ? [0.75, 0.85, 1] : [1, 1, 1], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }, []);
  return (
    <points geometry={geo} rotation={[0, f * 0.0004, 0]}>
      <pointsMaterial size={0.9} sizeAttenuation vertexColors transparent opacity={0.9} depthWrite={false} />
    </points>
  );
};

const GIANTS: {p: [number, number, number]; c: string; s: number}[] = [
  {p: [-7, 5, -6], c: '#cfe0ff', s: 1.3},
  {p: [8, 7, -10], c: '#ffffff', s: 1.6},
  {p: [-11, -3, -12], c: '#ffd6a8', s: 1.4},
  {p: [6, -6, -5], c: '#a8c8ff', s: 1.1},
  {p: [-3, 10, -14], c: '#ffffff', s: 1.8},
  {p: [13, 1, -16], c: '#ffe2c4', s: 1.5},
  {p: [-15, 9, -20], c: '#bcd4ff', s: 2},
  {p: [2, -11, -12], c: '#ffffff', s: 1.2},
  {p: [-6, -9, -3], c: '#ffeedd', s: 0.9},
];

const Giants: React.FC<{f: number; tex: THREE.Texture}> = ({f, tex}) => (
  <group>
    {GIANTS.map((g, i) => {
      const tw = 1 + Math.sin(f / 9 + i * 1.7) * 0.06;
      return (
        <group key={i} position={g.p}>
          <mesh>
            <sphereGeometry args={[g.s * 0.45, 32, 32]} />
            <meshBasicMaterial color={g.c} toneMapped={false} />
          </mesh>
          <Glow tex={tex} color={g.c} size={g.s * 7 * tw} opacity={0.9} />
          <Glow tex={tex} color={g.c} size={g.s * 16 * tw} opacity={0.25} />
        </group>
      );
    })}
  </group>
);

// ---------- Lumi ----------
const lumiPos = (f: number): [number, number, number] => {
  const t = interpolate(f, [400, 520], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.quad)});
  const hover = f > 520 ? Math.sin((f - 520) / 20) * 0.25 : 0;
  const swirl = Math.sin(t * Math.PI) * 2.5;
  return [swirl, interpolate(t, [0, 1], [0, -55]) + hover, interpolate(t, [0, 1], [0, -5])];
};
const lumiPower = (f: number) => {
  // tries to shine (pulses) then fades; glows at the end
  const tries = f > 180 && f < 380 ? Math.max(0, Math.sin(((f - 180) / 200) * Math.PI * 3)) * interpolate(f, [180, 380], [1.2, 0.3]) : 0;
  const base = key(f, [0, 180, 380, 520, 680, 760, 899], [0.6, 0.6, 0.25, 0.45, 0.45, 3.2, 3.6]);
  return base + tries;
};

const Lumi: React.FC<{f: number; tex: THREE.Texture}> = ({f, tex}) => {
  const p = lumiPos(f);
  const pw = lumiPower(f);
  const flick = 1 + Math.sin(f / 4) * 0.05;
  const trail = [];
  if (f > 400 && f < 560) {
    for (let k = 1; k <= 14; k++) {
      const pp = lumiPos(f - k * 2);
      const a = (1 - k / 15) * interpolate(f, [520, 560], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
      trail.push(<Glow key={k} tex={tex} color="#ffc46b" size={(2.2 - k * 0.12) * Math.max(pw, 0.6)} opacity={a * 0.7} position={pp} />);
    }
  }
  return (
    <group>
      {trail}
      <group position={p}>
        <mesh scale={0.16 + pw * 0.04}>
          <icosahedronGeometry args={[1, 4]} />
          <meshBasicMaterial color="#fff4d6" toneMapped={false} />
        </mesh>
        <Glow tex={tex} color="#ffd27a" size={2.2 * pw * flick} />
        <Glow tex={tex} color="#ff9e3d" size={6 * pw * flick} opacity={0.45} />
        {f > 700 && <Glow tex={tex} color="#ffb85c" size={26 * (pw / 3.6)} opacity={0.18} />}
        <pointLight color="#ffc070" intensity={f > 500 ? 60 * pw * pw : 0} distance={80} decay={1.6} />
      </group>
    </group>
  );
};

// ---------- sea ----------
const Sea: React.FC<{f: number}> = ({f}) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(220, 220, 110, 110);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo]);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const t = f / 30;
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3], z = base[i * 3 + 2];
    const y = Math.sin(x * 0.18 + t * 1.1) * 0.35 + Math.sin(z * 0.23 - t * 0.9) * 0.3 + Math.sin((x + z) * 0.5 + t * 1.7) * 0.08;
    pos.setY(i, y);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return (
    <mesh geometry={geo} position={[0, SEA_Y, -20]}>
      <meshStandardMaterial color="#0a1a33" roughness={0.18} metalness={0.6} />
    </mesh>
  );
};

// ---------- boat ----------
const Boat: React.FC<{f: number}> = ({f}) => {
  const hull = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.6, 0.4);
    s.quadraticCurveTo(-1.2, -0.5, 0, -0.55);
    s.quadraticCurveTo(1.3, -0.5, 1.9, 0.5);
    s.lineTo(-1.6, 0.4);
    const g = new THREE.ExtrudeGeometry(s, {depth: 1.1, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3});
    g.translate(0, 0, -0.55);
    return g;
  }, []);
  const sail = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0, 2.8);
    s.lineTo(1.5, 0.1);
    s.lineTo(0, 0);
    return new THREE.ShapeGeometry(s);
  }, []);
  const turn = key(f, [660, 760], [0, 1]);
  const go = key(f, [720, 899], [0, 1]);
  const x = interpolate(go, [0, 1], [7, 1.5]) + (f < 660 ? Math.sin(f / 60) * 0.8 : 0);
  const z = interpolate(go, [0, 1], [-15, -7.5]);
  const yaw = interpolate(turn, [0, 1], [0.3 + Math.sin(f / 45) * 0.4, 2.55]);
  const t = f / 30;
  const bob = Math.sin(x * 0.18 + t * 1.1) * 0.35 + Math.sin(z * 0.23 - t * 0.9) * 0.3;
  const lanternOn = 0.4;
  return (
    <group position={[x, SEA_Y + 0.35 + bob, z]} rotation={[Math.sin(t * 1.3) * 0.06, yaw, Math.sin(t * 1.1) * 0.08]} scale={0.9}>
      <mesh geometry={hull}>
        <meshStandardMaterial color="#5b3a24" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[3.2, 0.06, 1.0]} />
        <meshStandardMaterial color="#8a6040" roughness={0.8} />
      </mesh>
      <mesh position={[-0.2, 1.9, 0]}>
        <cylinderGeometry args={[0.05, 0.06, 3, 8]} />
        <meshStandardMaterial color="#3a2a1d" />
      </mesh>
      <mesh geometry={sail} position={[-0.1, 0.6, 0.02]}>
        <meshStandardMaterial color="#efe6d2" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[1.4, 0.75, 0]}>
        <sphereGeometry args={[0.09, 12, 12]} />
        <meshBasicMaterial color="#ffcf8a" toneMapped={false} transparent opacity={lanternOn + 0.5 * Math.abs(Math.sin(f / 7)) * (f < 700 ? 1 : 0)} />
      </mesh>
    </group>
  );
};

// ---------- scene ----------
const Scene: React.FC<{f: number}> = ({f}) => {
  const tex = useGlowTex();
  const seaMix = interpolate(f, [430, 520], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const bg = new THREE.Color('#03040c').lerp(new THREE.Color('#071226'), seaMix);
  const fogFar = interpolate(seaMix, [0, 1], [2000, 95]);
  const moon = key(f, [440, 540, 700, 899], [0, 0.6, 0.45, 0.25]);
  return (
    <>
      <color attach="background" args={[bg.getHex()]} />
      <fog attach="fog" args={[bg.getHex(), 8, fogFar]} />
      <ambientLight intensity={0.12} color="#8fa6ff" />
      <directionalLight position={[-30, 20, -40]} intensity={moon} color="#9fb6ff" />
      <CameraRig f={f} />
      <Starfield f={f} />
      {f < 560 && <Giants f={f} tex={tex} />}
      {f > 380 && <Sea f={f} />}
      {f > 380 && <Boat f={f} />}
      <Lumi f={f} tex={tex} />
    </>
  );
};

// ---------- captions ----------
const LINES: {from: number; to: number; text: string}[] = [
  {from: 15, to: 95, text: 'In a sky full of giants…'},
  {from: 95, to: 175, text: 'lived the smallest star.'},
  {from: 180, to: 255, text: 'Her name was Lumi.'},
  {from: 260, to: 320, text: 'Every night, she tried to shine brighter…'},
  {from: 322, to: 395, text: '…and every night, she faded.'},
  {from: 405, to: 465, text: 'Then one night, she fell —'},
  {from: 467, to: 530, text: 'down to a dark, sleeping sea.'},
  {from: 540, to: 600, text: 'Out there, a little boat was lost,'},
  {from: 602, to: 660, text: 'searching for home.'},
  {from: 668, to: 730, text: 'Lumi gathered every spark she had…'},
  {from: 732, to: 780, text: '…and glowed.'},
];

const Caption: React.FC<{f: number}> = ({f}) => {
  const l = LINES.find((x) => f >= x.from && f < x.to);
  if (!l) return null;
  const o = interpolate(f, [l.from, l.from + 10, l.to - 10, l.to], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const y = interpolate(f, [l.from, l.from + 14], [24, 0], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  return (
    <div style={{position: 'absolute', left: 80, right: 170, top: H * 0.68, textAlign: 'center', opacity: o, transform: `translateY(${y}px)`, filter: `blur(${(1 - o) * 6}px)`}}>
      <span style={{fontFamily, fontStyle: 'italic', fontSize: 66, lineHeight: 1.2, color: '#fff6e6', textShadow: '0 4px 30px rgba(0,0,0,0.8), 0 0 18px rgba(255,190,110,0.35)'}}>{l.text}</span>
    </div>
  );
};

const Finale: React.FC<{f: number}> = ({f}) => {
  if (f < 790) return null;
  const o = interpolate(f, [790, 815], [0, 1], {extrapolateRight: 'clamp'});
  const s = interpolate(f, [790, 899], [0.96, 1.04]);
  return (
    <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center', paddingTop: H * 0.2, paddingRight: 90}}>
      <div style={{opacity: o, transform: `scale(${s})`, textAlign: 'center', fontFamily, color: '#fff3dc', textShadow: '0 0 40px rgba(255,180,90,0.55), 0 6px 30px rgba(0,0,0,0.7)'}}>
        <div style={{fontSize: 54, fontStyle: 'italic', opacity: 0.85}}>And for once,</div>
        <div style={{fontSize: 118, fontWeight: 600, letterSpacing: -1, marginTop: 10}}>small was</div>
        <div style={{fontSize: 118, fontWeight: 600, letterSpacing: -1}}>enough.</div>
      </div>
    </AbsoluteFill>
  );
};


export const LumiStory: React.FC = () => {
  const f = useCurrentFrame();
  const fadeIn = interpolate(f, [0, 20], [1, 0], {extrapolateRight: 'clamp'});
  const fadeOut = interpolate(f, [875, 899], [0, 1], {extrapolateLeft: 'clamp'});
  const flash = interpolate(f, [755, 768, 800], [0, 0.35, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{backgroundColor: '#03040c'}}>
      <ThreeCanvas width={W} height={H} camera={{fov: 45, position: [0, 3, 34], near: 0.1, far: 1000}} gl={{antialias: true, toneMapping: THREE.ACESFilmicToneMapping, outputColorSpace: THREE.SRGBColorSpace}} dpr={1}>
        <Scene f={f} />
      </ThreeCanvas>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)'}} />
      <AbsoluteFill style={{background: '#ffd9a0', opacity: flash, mixBlendMode: 'screen'}} />
      <Caption f={f} />
      <Finale f={f} />
      <AbsoluteFill style={{background: '#000', opacity: Math.max(fadeIn, fadeOut)}} />
    </AbsoluteFill>
  );
};
