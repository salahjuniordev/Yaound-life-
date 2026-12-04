import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../state/store';
import { buildCharacter, animateCharacter, type CharacterClip, type CharacterParts } from './characters';
import { SIT_INTERIORS, interiorLayout, type PropDef } from './interiorProps';
import { qualityTiers, type QualityTier } from './controls';

const matCache = new Map<string, THREE.MeshStandardMaterial>();

function matKey(color: string, emissive: boolean, intensity: number, emissiveColor: string): string {
  return `${color}|${emissive ? 1 : 0}|${intensity}|${emissiveColor}`;
}

function matFor(color: string, emissive = false, intensity = 1, emissiveColor = color): THREE.MeshStandardMaterial {
  const key = matKey(color, emissive, intensity, emissiveColor);
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.72,
      metalness: 0.06,
      emissive: emissive ? new THREE.Color(emissiveColor) : new THREE.Color(0x000000),
      emissiveIntensity: emissive ? intensity : 0,
    });
    matCache.set(key, mat);
  }
  return mat;
}

function isEmissiveShape(shape: PropDef['shape']): boolean {
  return shape === 'light' || shape === 'screen';
}

function emissiveIntensityFor(shape: PropDef['shape']): number {
  if (shape === 'light') return 2.0;
  if (shape === 'screen') return 1.4;
  return 0;
}

function InteriorCamera({ interiorId }: { interiorId: string }) {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    camera.position.set(0, 2.75, 6.4);
    camera.lookAt(0, 1.05, -1.0);
    camera.updateMatrixWorld(true);
  }, [camera, interiorId]);
  return null;
}

function InteriorFog() {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const previous = scene.fog;
    scene.fog = null;
    return () => {
      scene.fog = previous;
    };
  }, [scene]);
  return null;
}

function propGeometry(prop: PropDef): THREE.BufferGeometry {
  switch (prop.shape) {
    case 'box':
    case 'door':
    case 'window':
    case 'screen':
      return new THREE.BoxGeometry(prop.w, prop.h, prop.d);
    case 'cyl':
      return new THREE.CylinderGeometry(prop.r, prop.r, prop.h, 8);
    case 'plane':
      return new THREE.PlaneGeometry(prop.w, prop.h);
    case 'light':
      return new THREE.SphereGeometry(prop.r, 12, 10);
    default:
      return new THREE.SphereGeometry((prop as { r: number }).r, 10, 8);
  }
}

function groupKey(prop: PropDef): string {
  const dims =
    'w' in prop
      ? `${prop.w}:${prop.h}:${'d' in prop ? prop.d : 0}`
      : `r${(prop as { r: number }).r}:h${'h' in prop ? (prop as { h: number }).h : 0}`;
  return `${prop.shape}|${dims}|${prop.color}`;
}

function InstancedPropGroup({ props }: { props: PropDef[] }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const first = props[0];
  const geometry = useMemo(() => propGeometry(first), [first]);
  const material = useMemo(
    () => matFor(first.color, isEmissiveShape(first.shape), emissiveIntensityFor(first.shape), first.color),
    [first.color, first.shape],
  );

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3(1, 1, 1);
    const tmpMatrix = new THREE.Matrix4();
    props.forEach((p, i) => {
      tmpPos.set(p.x, p.y, p.z);
      tmpQuat.setFromEuler(new THREE.Euler(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0));
      tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
      mesh.setMatrixAt(i, tmpMatrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.count = props.length;
    return () => {
      geometry.dispose();
    };
  }, [props, geometry]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, props.length]}
      castShadow
      receiveShadow
      frustumCulled={false}
    />
  );
}

function PropMesh({
  prop,
  index,
  shadows,
  disabled,
  open,
  onToggle,
  isNight,
}: {
  prop: PropDef;
  index: number;
  shadows: boolean;
  disabled: Set<number>;
  open: Set<number>;
  onToggle: (index: number, shape: PropDef['shape']) => void;
  isNight: boolean;
}) {
  const isDoor = prop.shape === 'door';
  const isLight = prop.shape === 'light';
  const isScreen = prop.shape === 'screen';
  const interactive = isDoor || isLight || isScreen;
  const isDisabled = (isLight || isScreen) && disabled.has(index);
  const isOpen = isDoor && open.has(index);
  const emissive = isEmissiveShape(prop.shape) && !isDisabled;
  const emissiveIntensity = emissive ? emissiveIntensityFor(prop.shape) * (isNight ? 1.4 : 0.5) : 0;
  const material = matFor(prop.color, emissive, emissiveIntensity, prop.color);
  const rotation: [number, number, number] = [prop.rx ?? 0, (prop.ry ?? 0) + (isOpen ? Math.PI / 2 : 0), prop.rz ?? 0];
  return (
    <mesh
      position={[prop.x, prop.y, prop.z]}
      rotation={rotation}
      material={material}
      castShadow={shadows}
      receiveShadow
      onClick={interactive ? (e) => { e.stopPropagation(); onToggle(index, prop.shape); } : undefined}
      onPointerOver={interactive ? () => { if (typeof document !== 'undefined') document.body.style.cursor = 'pointer'; } : undefined}
      onPointerOut={interactive ? () => { if (typeof document !== 'undefined') document.body.style.cursor = ''; } : undefined}
    >
      {prop.shape === 'box' || prop.shape === 'door' || prop.shape === 'window' || prop.shape === 'screen' ? (
        <boxGeometry args={[prop.w, prop.h, prop.d]} />
      ) : prop.shape === 'cyl' ? (
        <cylinderGeometry args={[prop.r, prop.r, prop.h, 8]} />
      ) : prop.shape === 'plane' ? (
        <planeGeometry args={[prop.w, prop.h]} />
      ) : prop.shape === 'light' ? (
        <sphereGeometry args={[prop.r, 12, 10]} />
      ) : (
        <sphereGeometry args={[prop.r, 10, 8]} />
      )}
    </mesh>
  );
}

export function InteriorScene({
  interiorId,
  quality = 'mid',
}: {
  interiorId: string;
  quality?: QualityTier;
}) {
  const engine = useGame((s) => s.engine);
  const minute = useGame((s) => s.engine?.state.world.minute ?? -1);
  const partsRef = useRef<CharacterParts | null>(null);
  const { floorColor, props } = useMemo(() => interiorLayout(interiorId), [interiorId]);
  const appearance = engine?.state.player.appearance;
  const appearanceKey = appearance ? JSON.stringify(appearance) : '';
  const sex = engine?.state.player.gender ?? 'x';
  const tier = qualityTiers[quality] ?? qualityTiers.mid;
  const shadows = Boolean(tier.shadows);
  const isNight = minute >= 1260 || minute < 360;
  const nightScale = isNight ? 1.5 : 1;

  useMemo(() => {
    if (!appearance) return;
    partsRef.current = buildCharacter(appearance, sex);
  }, [appearanceKey, sex]);

  const clip: CharacterClip = SIT_INTERIORS.has(interiorId) ? 'sit' : 'idle';

  useFrame(({ clock }, dt) => {
    if (partsRef.current) {
      animateCharacter(partsRef.current, clock.elapsedTime, false, 1, clip, Math.min(dt, 0.1));
    }
  });

  const [disabled, setDisabled] = useState<Set<number>>(new Set());
  const [openDoors, setOpenDoors] = useState<Set<number>>(new Set());

  const toggleProp = (index: number, shape: PropDef['shape']) => {
    if (shape === 'door') {
      setOpenDoors((prev) => {
        const next = new Set(prev);
        if (next.has(index)) next.delete(index);
        else next.add(index);
        return next;
      });
    } else {
      setDisabled((prev) => {
        const next = new Set(prev);
        if (next.has(index)) next.delete(index);
        else next.add(index);
        return next;
      });
    }
  };

  const groups = useMemo(() => {
    const map = new Map<string, { props: PropDef[]; indices: number[] }>();
    props.forEach((prop, i) => {
      const interactive = prop.shape === 'door' || prop.shape === 'light' || prop.shape === 'screen';
      const key = interactive ? `interactive-${i}` : groupKey(prop);
      if (!map.has(key)) map.set(key, { props: [], indices: [] });
      const entry = map.get(key)!;
      entry.props.push(prop);
      entry.indices.push(i);
    });
    return [...map.values()];
  }, [props]);

  const lightEntries = useMemo(
    () => props.map((p, i) => ({ prop: p, index: i })).filter((e) => e.prop.shape === 'light'),
    [props],
  );
  const screenEntries = useMemo(
    () => props.map((p, i) => ({ prop: p, index: i })).filter((e) => e.prop.shape === 'screen'),
    [props],
  );

  return (
    <group>
      <InteriorFog />
      <InteriorCamera interiorId={interiorId} />
      <color attach="background" args={[floorColor]} />
      <ambientLight intensity={0.32} color="#ffe9c9" />
      <hemisphereLight args={['#fff1d6', '#3a2f28', 0.38]} />
      <pointLight position={[0, 3.2, 2.2]} intensity={1.5 * nightScale} color="#ffd9a0" distance={12} castShadow={shadows} />
      <pointLight position={[-4.2, 2.6, -2.4]} intensity={0.65 * nightScale} color="#a8c6d8" distance={10} />
      <directionalLight
        position={[3, 5, 4]}
        intensity={0.45}
        castShadow={shadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      {/* Per-prop lights for lamp props. */}
      {lightEntries.map(({ prop: p, index }) =>
        disabled.has(index) ? null : (
          <pointLight
            key={`light-${index}`}
            position={[p.x, p.y + 0.2, p.z]}
            intensity={0.9 * nightScale}
            color={p.color}
            distance={6}
            decay={2}
          />
        ),
      )}
      {/* Subtle emissive boost lights for screens. */}
      {screenEntries.map(({ prop: p, index }) =>
        disabled.has(index) ? null : (
          <pointLight
            key={`screen-${index}`}
            position={[p.x, p.y, p.z]}
            intensity={0.35 * nightScale}
            color={p.color}
            distance={4}
            decay={2}
          />
        ),
      )}
      {/* Ceiling to close the room and catch the warm light. */}
      <mesh position={[0, 3.42, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 10]} />
        <meshStandardMaterial color="#c9bfa8" roughness={0.85} />
      </mesh>
      {/* Rug to break up the floor plane. */}
      <mesh position={[0, 0.02, 1.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.6, 2.2]} />
        <meshStandardMaterial color={floorColor} roughness={0.9} />
      </mesh>
      {/* Contact-shadow receiver plane. */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 10]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.12} depthWrite={false} />
      </mesh>
      {groups.map((group, gi) =>
        group.props.length >= 2 && group.props.every((p) => p.shape !== 'door' && p.shape !== 'light' && p.shape !== 'screen') ? (
          <InstancedPropGroup key={`inst-${gi}`} props={group.props} />
        ) : (
          group.props.map((p, j) => (
            <PropMesh
              key={`prop-${group.indices[j]}`}
              prop={p}
              index={group.indices[j]}
              shadows={shadows}
              disabled={disabled}
              open={openDoors}
              onToggle={toggleProp}
              isNight={isNight}
            />
          ))
        ),
      )}
      {clip === 'sit' ? (
        <mesh position={[0, 0.225, 0.6]} castShadow receiveShadow>
          <boxGeometry args={[0.62, 0.45, 0.62]} />
          <meshStandardMaterial color="#6d4c41" roughness={0.7} />
        </mesh>
      ) : null}
      {partsRef.current ? (
        <group position={[0, 0, 0.6]} rotation={[0, Math.PI, 0]}>
          <primitive object={partsRef.current.group} />
        </group>
      ) : null}
    </group>
  );
}

