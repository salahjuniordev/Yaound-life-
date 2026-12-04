import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../state/store';
import { qualityTiers, type QualityTier } from './controls';
import { daylight } from './sun';

interface SkyProps {
  quality: QualityTier;
}

/**
 * Distance of the directional light from the player. It does not affect the sky
 * (the shader takes a unit vector) and it must stay inside the shadow camera's
 * far plane, so it is a constant rather than a function of the clock.
 */
const SUN_DISTANCE = 236;

export function SkyAndWeather({ quality }: SkyProps) {
  const skyRef = useRef<THREE.Mesh>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const rainRef = useRef<THREE.Points>(null);
  const cameraPos = useRef(new THREE.Vector3());
  const sunDirection = useRef(new THREE.Vector3(0, 1, 0));
  const skyTop = useRef(new THREE.Color());
  const skyBottom = useRef(new THREE.Color());
  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const { scene } = useThree();
  const tier = qualityTiers[quality] ?? qualityTiers.mid;

  useFrame(({ camera }) => {
    cameraPos.current.copy(camera.position);
  });

  const uniforms = useMemo(
    () => ({
      topColor: { value: new THREE.Color('#4a90d9') },
      bottomColor: { value: new THREE.Color('#cfe3f0') },
      sunDirection: { value: new THREE.Vector3(0, 1, 0) },
      sunColor: { value: new THREE.Color('#fff2dd') },
    }),
    [],
  );

  const rainGeo = useMemo(() => {
    const count = 1100;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 70;
      positions[i * 3 + 1] = Math.random() * 40;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  const fog = useMemo(() => new THREE.Fog('#cfe3f0', 60, 260), []);
  scene.fog = fog;

  useFrame((_, dt) => {
    const engine = useGame.getState().engine;
    if (!engine) return;
    const { minute, weather } = engine.state.world;
    // Solar position, sun colour/intensity and sky fill for this clock and
    // weather. See src/render/sun.ts for the Yaoundé morning model.
    const light = daylight(minute, weather);

    skyTop.current.set(light.sky.top);
    skyBottom.current.set(light.sky.bottom);
    uniforms.topColor.value.copy(skyTop.current);
    uniforms.bottomColor.value.copy(skyBottom.current);
    uniforms.sunColor.value.set(light.sky.sunColor);
    if (skyRef.current) skyRef.current.position.set(cameraPos.current.x, 0, cameraPos.current.z);

    fog.color.copy(skyBottom.current);
    fog.near = quality === 'low' ? 30 : quality === 'mid' ? 45 : 60;
    fog.far = tier.fog;
    if (light.rain) fog.far *= 0.7;

    const [sunX, sunY, sunZ] = light.direction;
    sunDirection.current.set(sunX, sunY, sunZ).normalize();
    uniforms.sunDirection.value.copy(sunDirection.current);

    if (sunRef.current) {
      sunRef.current.target = sunTarget;
      sunTarget.position.set(cameraPos.current.x, 0, cameraPos.current.z);
      // The light travels with the player, so the shadow frustum and its
      // coverage are unchanged; only its bearing and height now follow the sun.
      sunRef.current.position.set(
        sunX * SUN_DISTANCE + cameraPos.current.x,
        Math.max(sunY * SUN_DISTANCE, -40),
        sunZ * SUN_DISTANCE + cameraPos.current.z,
      );
      sunRef.current.intensity = light.sun.intensity;
      sunRef.current.color.set(light.sun.color);
    }
    if (hemiRef.current) {
      hemiRef.current.intensity = light.hemisphere.intensity;
      hemiRef.current.color.set(light.hemisphere.sky);
      hemiRef.current.groundColor.set(light.hemisphere.ground);
    }

    if (rainRef.current) {
      const engine2 = useGame.getState();
      rainRef.current.visible = light.rain;
      if (light.rain) {
        rainRef.current.position.set(engine2.player.x, 0, engine2.player.z);
        rainRef.current.geometry.setDrawRange(0, tier.rain);
        const pos = rainRef.current.geometry.attributes.position as THREE.BufferAttribute;
        const arr = pos.array as Float32Array;
        for (let i = 0; i < tier.rain * 3; i += 3) {
          arr[i + 1] -= 26 * Math.min(dt, 0.05);
          if (arr[i + 1] < 0) {
            arr[i + 1] = 36 + Math.random() * 6;
            arr[i] = (Math.random() - 0.5) * 70;
            arr[i + 2] = (Math.random() - 0.5) * 70;
          }
        }
        pos.needsUpdate = true;
      }
    }
  });

  return (
    <>
      <hemisphereLight ref={hemiRef} intensity={0.6} color="#cfe3f0" groundColor="#5a5140" />
      <primitive object={sunTarget} />
      <directionalLight
        ref={sunRef}
        position={[120, 180, 80]}
        intensity={1}
        castShadow={quality === 'high'}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={110}
        shadow-camera-bottom={-110}
        shadow-camera-near={1}
        shadow-camera-far={320}
        shadow-bias={-0.00022}
        shadow-normalBias={0.028}
      />
      <mesh ref={skyRef} renderOrder={-100}>
        <sphereGeometry args={[650, 24, 16]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={`varying vec3 vDirection;
            void main() {
              vDirection = normalize(position);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`}
          fragmentShader={`uniform vec3 topColor; uniform vec3 bottomColor;
            uniform vec3 sunDirection; uniform vec3 sunColor;
            varying vec3 vDirection;
            void main() {
              vec3 dir = normalize(vDirection);
              float h = dir.y;
              float t = clamp(pow(max(h, 0.0), 0.55), 0.0, 1.0);
              vec3 color = mix(bottomColor, topColor, t);
              float horizon = pow(1.0 - clamp(max(h, 0.0), 0.0, 1.0), 7.0);
              color = mix(color, bottomColor * 1.06, horizon * 0.3);
              float sunDot = max(dot(dir, normalize(sunDirection)), 0.0);
              float disc = smoothstep(0.9993, 0.9998, sunDot);
              float halo = pow(sunDot, 42.0) * 0.32 + pow(sunDot, 9.0) * 0.11;
              color += sunColor * (disc * 1.15 + halo);
              // Moon: opposite the sun, only visible once the sun drops below
              // the horizon, with a soft halo.
              vec3 moonDir = normalize(-sunDirection);
              float moonDot = max(dot(dir, moonDir), 0.0);
              float nightFactor = smoothstep(0.05, -0.15, sunDirection.y);
              float moonDisc = smoothstep(0.9995, 0.99985, moonDot) * nightFactor;
              float moonHalo = pow(moonDot, 10.0) * 0.09 * nightFactor;
              color += vec3(0.78, 0.85, 0.98) * (moonDisc * 1.1 + moonHalo);
              gl_FragColor = vec4(color, 1.0);
            }`}
        />
      </mesh>
      <points ref={rainRef} geometry={rainGeo} visible={false}>
        <pointsMaterial color="#9fb8cc" size={0.14} transparent opacity={0.65} depthWrite={false} />
      </points>
    </>
  );
}
