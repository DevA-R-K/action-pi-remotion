import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const buildCoupe = require('../car/supercar.js');
const VIEWS: [number[], number[], number][] = [
  [[4.2, 1.1, 4.6], [0.1, 0.55, 0], 32],   // photo 3/4 front
  [[0, 0.7, 7.5], [0, 0.6, 0], 30],         // side
  [[7, 0.7, 0], [0, 0.6, 0], 22],           // front
  [[-3.8, 1.6, 3.8], [0, 0.6, 0], 32],      // rear 3/4
];
const Cam: React.FC = () => {
  const f = useCurrentFrame();
  const {camera, gl, scene} = useThree();
  const v = VIEWS[f % VIEWS.length];
  (camera as THREE.PerspectiveCamera).fov = v[2];
  camera.position.set(v[0][0], v[0][1], v[0][2]);
  camera.lookAt(v[1][0], v[1][1], v[1][2]);
  (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
  useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  }, [gl, scene]);
  return null;
};
const Car: React.FC = () => {
  const car = useMemo(() => buildCoupe(THREE, {}), []);
  return <primitive object={car.group} />;
};
export const CarPreview: React.FC = () => (
  <AbsoluteFill style={{background: 'linear-gradient(#0b0c18,#1a1030)'}}>
    <ThreeCanvas width={1600} height={900} camera={{fov: 32, position: [4, 1, 4], near: 0.05, far: 100}} gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping}} shadows dpr={1}>
      <Cam />
      <ambientLight intensity={0.25} /><pointLight position={[-4, 2.5, 4]} intensity={40} color="#ff2bd6" /><pointLight position={[4, 2.5, -4]} intensity={40} color="#22d3ff" />
      <directionalLight position={[6, 5, 3]} intensity={2.4} color="#ffd9b0" castShadow shadow-mapSize={[2048, 2048]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[12, 64]} /><meshStandardMaterial color="#15161c" roughness={0.3} metalness={0.5} /></mesh>
      <Car />
    </ThreeCanvas>
  </AbsoluteFill>
);
