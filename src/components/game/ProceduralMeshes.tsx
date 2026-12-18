import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import { useMemo } from 'react';
import type { SceneObject } from '@/types';

const MATERIAL_COLORS: Record<string, string> = {
  wood: '#6b4c32',
  stone: '#6d6d68',
  brick: '#7a4b3d',
  metal: '#5b6068',
  fabric: '#69536f',
  marble: '#aaa69d',
  dirt: '#4a3a2b',
  tile: '#7d8587',
  grass: '#426038',
  leaves: '#35523a',
  water: '#397c91',
  glass: '#9bbbc2',
  leather: '#704c36',
  rope: '#9a8055',
  sand: '#a4936d',
  plaster: '#aaa394',
  hay: '#9c8848',
};

// O catálogo de cores/materiais é finito. Compartilhar essas instâncias evita
// recriar centenas de texturas para pernas, ripas e partes de um mesmo móvel.
const materialCache = new Map<string, THREE.MeshStandardMaterial>();
const MAX_CACHED_MATERIALS = 256;

function seededRandom(seed: number) {
  let value = seed % 2147483647;
  return () => {
    value = value * 16807 % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function makeTexture(material: string, color: string, repeatX = 3, repeatY = 3) {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const context = canvas.getContext('2d')!;
  const random = seededRandom(material.length * 97 + color.length * 31);
  context.fillStyle = color;
  context.fillRect(0, 0, S, S);

  if (material === 'wood') {
    for (let y = 0; y < S; y += 64) {
      context.fillStyle = 'rgba(12,6,3,.52)';
      context.fillRect(0, y, S, 4);
      context.fillStyle = 'rgba(255,225,190,.07)';
      context.fillRect(0, y + 4, S, 2);
      const seamX = ((y * 73) % 380) + 48;
      context.fillStyle = 'rgba(12,6,3,.42)';
      context.fillRect(seamX, y, 4, 64);
      for (let index = 0; index < 26; index++) {
        context.strokeStyle = `rgba(26,12,5,${0.09 + random() * 0.15})`;
        context.lineWidth = 1.4;
        context.beginPath();
        const start = random() * S;
        context.moveTo(start, y + random() * 58);
        context.bezierCurveTo(start + 90, y + random() * 58, start + 210, y + random() * 58, start + 340, y + random() * 58);
        context.stroke();
      }
    }
  } else if (material === 'stone') {
    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      const rowOffset = row % 2 ? 64 : 0;
      context.fillStyle = 'rgba(10,12,16,.48)';
      context.fillRect(0, y, S, 4);
      for (let col = 0; col < 5; col++) {
        const x = (col * 128 + rowOffset) % S;
        context.fillStyle = random() > 0.5 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.08)';
        context.fillRect(x + 4, y + 5, 120, 55);
        context.fillStyle = 'rgba(10,12,16,.44)';
        context.fillRect(x, y, 4, 64);
      }
    }
  } else if (material === 'brick') {
    context.strokeStyle = 'rgba(20,16,14,.52)';
    context.lineWidth = 4;
    for (let y = 0; y <= S; y += 48) {
      context.beginPath(); context.moveTo(0, y); context.lineTo(S, y); context.stroke();
      const offset = (y / 48) % 2 ? 48 : 0;
      for (let x = offset; x < S; x += 96) {
        context.beginPath(); context.moveTo(x, y); context.lineTo(x, y + 48); context.stroke();
      }
    }
  } else if (material === 'tile') {
    for (let ty = 0; ty < S; ty += 128) {
      for (let tx = 0; tx < S; tx += 128) {
        context.fillStyle = ((tx + ty) / 128) % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
        context.fillRect(tx + 3, ty + 3, 122, 122);
      }
    }
    context.strokeStyle = 'rgba(16,20,24,.52)';
    context.lineWidth = 4;
    for (let value = 0; value <= S; value += 128) {
      context.beginPath(); context.moveTo(value, 0); context.lineTo(value, S); context.stroke();
      context.beginPath(); context.moveTo(0, value); context.lineTo(S, value); context.stroke();
    }
  } else if (material === 'metal') {
    for (let i = 0; i < 140; i++) {
      const y = random() * S;
      context.strokeStyle = random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
      context.lineWidth = 1;
      context.beginPath(); context.moveTo(0, y); context.lineTo(S, y); context.stroke();
    }
    context.strokeStyle = 'rgba(15,18,22,0.38)';
    context.lineWidth = 3;
    context.strokeRect(4, 4, S - 8, S - 8);
  } else if (material === 'marble') {
    for (let index = 0; index < 24; index++) {
      context.strokeStyle = `rgba(45,50,58,${0.08 + random() * 0.16})`;
      context.lineWidth = 1 + random() * 2;
      context.beginPath();
      const start = random() * S;
      context.moveTo(0, start);
      context.bezierCurveTo(140, start + random() * 140, 310, start - random() * 140, S, start + random() * 90);
      context.stroke();
    }
  } else if (material === 'fabric' || material === 'leather') {
    context.strokeStyle = 'rgba(255,255,255,.05)';
    for (let value = 0; value < S; value += 12) {
      context.beginPath(); context.moveTo(value, 0); context.lineTo(value, S); context.stroke();
      context.beginPath(); context.moveTo(0, value); context.lineTo(S, value); context.stroke();
    }
  } else if (material === 'grass' || material === 'leaves' || material === 'hay') {
    for (let index = 0; index < 420; index++) {
      const x = random() * S;
      const y = random() * S;
      context.strokeStyle = `rgba(14,32,14,${0.12 + random() * 0.22})`;
      context.lineWidth = 1.6;
      context.beginPath(); context.moveTo(x, y); context.lineTo(x + random() * 14 - 7, y - 8 - random() * 18); context.stroke();
    }
  } else if (material === 'water') {
    context.strokeStyle = 'rgba(210,240,245,.18)';
    context.lineWidth = 2;
    for (let y = 24; y < S; y += 48) {
      context.beginPath(); context.moveTo(0, y); context.bezierCurveTo(130, y - 16, 320, y + 16, S, y); context.stroke();
    }
  } else if (material === 'glass') {
    context.strokeStyle = 'rgba(255,255,255,.24)';
    context.lineWidth = 3;
    context.beginPath(); context.moveTo(40, 440); context.lineTo(440, 40); context.stroke();
    context.beginPath(); context.moveTo(180, 490); context.lineTo(490, 180); context.stroke();
  } else if (material === 'rope') {
    context.strokeStyle = 'rgba(55,35,15,.25)';
    context.lineWidth = 3;
    for (let value = -S; value < S; value += 32) {
      context.beginPath(); context.moveTo(value, 0); context.lineTo(value + S, S); context.stroke();
    }
  }

  for (let index = 0; index < 2400; index++) {
    const shade = random() > 0.5 ? 255 : 0;
    context.fillStyle = `rgba(${shade},${shade},${shade},${random() * 0.055})`;
    const size = ['stone', 'dirt', 'sand', 'plaster'].includes(material) ? 2 + random() * 5 : 2;
    context.fillRect(random() * S, random() * S, size, size);
  }

  if (material === 'stone' || material === 'brick') {
    for (let crack = 0; crack < 8; crack++) {
      context.strokeStyle = 'rgba(10,12,10,0.32)';
      context.lineWidth = 1.6;
      context.beginPath();
      let cx = random() * S;
      let cy = random() * S;
      context.moveTo(cx, cy);
      for (let step = 0; step < 4; step++) {
        cx += (random() - 0.5) * 72;
        cy += (random() - 0.5) * 72;
        context.lineTo(cx, cy);
      }
      context.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  return texture;
}

function sharedMaterial(materialName: string, color: string, roughness?: number, repeatX = 2, repeatY = 2) {
  const translucent = materialName === 'glass' || materialName === 'water';
  const finalRoughness = roughness ?? (materialName === 'metal' ? 0.38 : materialName === 'tile' ? 0.48 : materialName === 'glass' ? 0.12 : materialName === 'water' ? 0.22 : 0.84);
  const key = `${materialName}|${color}|${finalRoughness}|${repeatX}x${repeatY}`;
  const cached = materialCache.get(key);
  if (cached) return cached;

  if (materialCache.size >= MAX_CACHED_MATERIALS) {
    const oldestKey = materialCache.keys().next().value as string | undefined;
    const oldest = oldestKey ? materialCache.get(oldestKey) : undefined;
    if (oldest) {
      oldest.map?.dispose();
      oldest.dispose();
      materialCache.delete(oldestKey!);
    }
  }

  const texture = makeTexture(materialName, color, repeatX, repeatY);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    bumpMap: translucent ? undefined : texture,
    bumpScale: translucent ? 0 : 0.04,
    roughness: finalRoughness,
    metalness: materialName === 'metal' ? 0.62 : materialName === 'tile' ? 0.08 : materialName === 'water' ? 0.12 : 0.03,
    transparent: translucent,
    opacity: materialName === 'glass' ? 0.55 : materialName === 'water' ? 0.82 : 1,
  });
  materialCache.set(key, material);
  return material;
}

function ObjectMaterial({
  object,
  roughness,
  repeatX = 2,
  repeatY = 2,
}: {
  object: SceneObject;
  roughness?: number;
  repeatX?: number;
  repeatY?: number;
}) {
  const materialName = object.material || (object.variant === 'brick' ? 'brick' : 'wood');
  const color = object.color || MATERIAL_COLORS[materialName] || '#6b5b4e';
  const material = useMemo(
    () => sharedMaterial(materialName, color, roughness, repeatX, repeatY),
    [materialName, color, roughness, repeatX, repeatY],
  );
  return <primitive attach="material" object={material} />;
}

function Box({ args, position = [0, 0, 0], object, radius }: {
  args: [number, number, number];
  position?: [number, number, number];
  object: SceneObject;
  radius?: number;
}) {
  const minDim = Math.min(args[0], args[1], args[2]);
  const bevel = radius ?? (minDim >= 0.12 ? Math.min(0.032, minDim * 0.15) : 0);
  if (bevel >= 0.008) {
    return (
      <RoundedBox args={args} radius={bevel} smoothness={2} position={position} castShadow receiveShadow>
        <ObjectMaterial object={object} />
      </RoundedBox>
    );
  }
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={args} />
      <ObjectMaterial object={object} />
    </mesh>
  );
}

function Table({ object }: { object: SceneObject }) {
  return (
    <group>
      <Box object={object} args={[1.8, 0.14, 1.05]} position={[0, 0.78, 0]} />
      {[[-0.75, 0.38, -0.4], [0.75, 0.38, -0.4], [-0.75, 0.38, 0.4], [0.75, 0.38, 0.4]].map((position, index) => (
        <Box key={index} object={object} args={[0.12, 0.75, 0.12]} position={position as [number, number, number]} radius={0.015} />
      ))}
    </group>
  );
}

function Chair({ object }: { object: SceneObject }) {
  return (
    <group>
      <Box object={object} args={[0.7, 0.13, 0.7]} position={[0, 0.47, 0]} />
      <Box object={object} args={[0.7, 0.72, 0.12]} position={[0, 0.86, -0.3]} />
      {[[-0.26, 0.23, -0.26], [0.26, 0.23, -0.26], [-0.26, 0.23, 0.26], [0.26, 0.23, 0.26]].map((position, index) => (
        <Box key={index} object={object} args={[0.09, 0.45, 0.09]} position={position as [number, number, number]} radius={0.012} />
      ))}
    </group>
  );
}

function Bed({ object }: { object: SceneObject }) {
  const fabric = { ...object, material: 'fabric', color: object.color || '#615765' };
  return (
    <group>
      <Box object={object} args={[1.5, 0.24, 2.25]} position={[0, 0.22, 0]} />
      <Box object={fabric} args={[1.4, 0.24, 2.12]} position={[0, 0.44, 0]} radius={0.09} />
      <Box object={fabric} args={[0.85, 0.17, 0.48]} position={[0, 0.62, -0.72]} radius={0.08} />
      <Box object={object} args={[1.5, 0.85, 0.13]} position={[0, 0.62, -1.08]} />
    </group>
  );
}

function Bookshelf({ object }: { object: SceneObject }) {
  const bookColors = ['#713c35', '#374c62', '#4f653d', '#79603b'];
  return (
    <group>
      <Box object={object} args={[1.35, 2.1, 0.32]} position={[0, 1.05, 0]} />
      {[0.25, 0.75, 1.25, 1.75].map((height) => <Box key={height} object={object} args={[1.42, 0.1, 0.48]} position={[0, height, 0.05]} />)}
      {bookColors.map((color, row) => (
        <group key={color} position={[-0.42, 0.43 + row * 0.5, 0.27]}>
          {Array.from({ length: 4 }, (_, index) => (
            <mesh key={index} position={[index * 0.22, 0, 0]} castShadow>
              <boxGeometry args={[0.14, 0.32 + (index % 2) * 0.08, 0.18]} />
              <meshStandardMaterial color={color} roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Chest({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: '#62553b' };
  return (
    <group>
      <Box object={object} args={[1.05, 0.55, 0.7]} position={[0, 0.3, 0]} radius={0.06} />
      <Box object={object} args={[1.08, 0.22, 0.72]} position={[0, 0.67, 0]} radius={0.09} />
      <Box object={metal} args={[0.12, 0.8, 0.74]} position={[0, 0.43, 0]} radius={0.01} />
      <Box object={metal} args={[0.17, 0.2, 0.08]} position={[0, 0.47, 0.39]} radius={0.015} />
    </group>
  );
}

function Barrel({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: '#4e4a43' };
  return (
    <group>
      <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.43, 0.48, 1.04, 16]} />
        <ObjectMaterial object={object} />
      </mesh>
      {[0.15, 0.52, 0.89].map((height) => (
        <mesh key={height} position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.455, 0.035, 6, 18]} />
          <ObjectMaterial object={metal} />
        </mesh>
      ))}
    </group>
  );
}

function Altar({ object }: { object: SceneObject }) {
  const stone = { ...object, material: object.material || 'stone' };
  return (
    <group>
      <Box object={stone} args={[1.55, 0.22, 0.95]} position={[0, 0.11, 0]} radius={0.04} />
      <Box object={stone} args={[1.15, 0.72, 0.7]} position={[0, 0.57, 0]} radius={0.03} />
      <Box object={stone} args={[1.65, 0.18, 1]} position={[0, 1.01, 0]} radius={0.04} />
      {[-0.5, 0.5].map((x) => (
        <group key={x} position={[x, 1.17, 0]}>
          <mesh castShadow><cylinderGeometry args={[0.06, 0.07, 0.28, 10]} /><meshStandardMaterial color="#d8c9a5" /></mesh>
          <mesh position={[0, 0.19, 0]}><sphereGeometry args={[0.055, 10, 10]} /><meshBasicMaterial color="#ffbb55" /></mesh>
          <pointLight position={[0, 0.2, 0]} color="#ff9e45" intensity={2.5} distance={3} />
        </group>
      ))}
    </group>
  );
}

function Statue({ object }: { object: SceneObject }) {
  const stone = { ...object, material: object.material || 'marble' };
  return (
    <group>
      <Box object={stone} args={[0.85, 0.25, 0.85]} position={[0, 0.125, 0]} radius={0.03} />
      <mesh position={[0, 0.85, 0]} castShadow><capsuleGeometry args={[0.27, 0.9, 6, 12]} /><ObjectMaterial object={stone} /></mesh>
      <mesh position={[0, 1.65, 0]} castShadow><sphereGeometry args={[0.25, 16, 12]} /><ObjectMaterial object={stone} /></mesh>
    </group>
  );
}

function Crate({ object }: { object: SceneObject }) {
  return (
    <group>
      <Box object={object} args={[0.9, 0.9, 0.9]} position={[0, 0.45, 0]} radius={0.025} />
      <Box object={object} args={[0.12, 0.94, 0.94]} position={[0, 0.45, 0]} radius={0.01} />
      <Box object={object} args={[0.94, 0.94, 0.12]} position={[0, 0.45, 0]} radius={0.01} />
    </group>
  );
}

function Pillar({ object }: { object: SceneObject }) {
  const stone = { ...object, material: object.material || 'stone' };
  return (
    <group>
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow><cylinderGeometry args={[0.32, 0.38, 3, 12]} /><ObjectMaterial object={stone} /></mesh>
      <Box object={stone} args={[0.85, 0.18, 0.85]} position={[0, 0.09, 0]} />
      <Box object={stone} args={[0.75, 0.18, 0.75]} position={[0, 2.94, 0]} />
    </group>
  );
}

function Sofa({ object }: { object: SceneObject }) {
  const fabric = { ...object, material: 'fabric', color: object.color || '#69536f' };
  return (
    <group>
      <Box object={fabric} args={[1.9, 0.35, 0.88]} position={[0, 0.3, 0]} radius={0.09} />
      <Box object={fabric} args={[1.85, 0.85, 0.22]} position={[0, 0.82, -0.36]} radius={0.08} />
      {[-0.45, 0.45].map((x) => <Box key={x} object={fabric} args={[0.82, 0.18, 0.68]} position={[x, 0.57, 0.06]} radius={0.07} />)}
      {[-0.88, 0.88].map((x) => <Box key={x} object={fabric} args={[0.22, 0.55, 0.9]} position={[x, 0.55, 0]} radius={0.07} />)}
    </group>
  );
}

function Desk({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: '#62553b' };
  return (
    <group>
      <Box object={object} args={[1.9, 0.15, 0.9]} position={[0, 0.82, 0]} />
      {[-0.65, 0.65].map((x) => (
        <group key={x}>
          <Box object={object} args={[0.48, 0.7, 0.72]} position={[x, 0.4, 0]} />
          {[0.28, 0.55].map((y) => <Box key={y} object={metal} args={[0.16, 0.035, 0.04]} position={[x, y, 0.38]} radius={0.005} />)}
        </group>
      ))}
      <Box object={object} args={[0.65, 0.22, 0.72]} position={[0, 0.66, 0]} />
    </group>
  );
}

function Bench({ object }: { object: SceneObject }) {
  return (
    <group>
      {[-0.17, 0.17].map((z) => <Box key={z} object={object} args={[1.9, 0.13, 0.27]} position={[0, 0.52, z]} />)}
      <Box object={object} args={[1.9, 0.48, 0.11]} position={[0, 0.91, -0.29]} />
      {[-0.7, 0.7].map((x) => (
        <group key={x}>
          <Box object={object} args={[0.13, 0.52, 0.13]} position={[x, 0.26, -0.18]} />
          <Box object={object} args={[0.13, 0.52, 0.13]} position={[x, 0.26, 0.18]} />
        </group>
      ))}
    </group>
  );
}

function Rug({ object }: { object: SceneObject }) {
  const fabric = { ...object, material: 'fabric', color: object.color || '#713f46' };
  const width = object.dimensions?.x ?? 2.4;
  const depth = object.dimensions?.z ?? 1.7;
  return (
    <mesh position={[0, 0.025, 0]} receiveShadow>
      <boxGeometry args={[width, 0.035, depth]} />
      <ObjectMaterial object={fabric} />
    </mesh>
  );
}

function Cabinet({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: '#8a7448' };
  return (
    <group>
      <Box object={object} args={[1.3, 1.85, 0.58]} position={[0, 0.93, 0]} radius={0.04} />
      {[-0.31, 0.31].map((x) => (
        <group key={x}>
          <Box object={object} args={[0.57, 1.6, 0.07]} position={[x, 0.93, 0.32]} radius={0.02} />
          <Box object={metal} args={[0.04, 0.2, 0.05]} position={[x + (x < 0 ? 0.2 : -0.2), 0.95, 0.38]} radius={0.005} />
        </group>
      ))}
      <Box object={object} args={[1.42, 0.12, 0.66]} position={[0, 1.88, 0]} />
    </group>
  );
}

function Shelf({ object }: { object: SceneObject }) {
  return (
    <group>
      {[-0.64, 0.64].map((x) => <Box key={x} object={object} args={[0.12, 2, 0.45]} position={[x, 1, 0]} />)}
      {[0.12, 0.58, 1.04, 1.5, 1.96].map((y) => <Box key={y} object={object} args={[1.4, 0.1, 0.48]} position={[0, y, 0]} />)}
      <Box object={object} args={[1.25, 1.8, 0.06]} position={[0, 1, -0.22]} radius={0.01} />
    </group>
  );
}

function Stairs({ object }: { object: SceneObject }) {
  return (
    <group position={[0, 0, -0.8]}>
      {[0, 1, 2, 3, 4].map((step) => {
        const height = (step + 1) * 0.18;
        return <Box key={step} object={object} args={[1.5, height, 0.42]} position={[0, height / 2, step * 0.4]} radius={0.015} />;
      })}
    </group>
  );
}

function Fence({ object }: { object: SceneObject }) {
  return (
    <group>
      {[-1.2, 0, 1.2].map((x) => (
        <group key={x}>
          <Box object={object} args={[0.15, 1.2, 0.15]} position={[x, 0.6, 0]} radius={0.015} />
          <mesh position={[x, 1.28, 0]} castShadow><coneGeometry args={[0.13, 0.2, 4]} /><ObjectMaterial object={object} /></mesh>
        </group>
      ))}
      {[0.43, 0.9].map((y) => <Box key={y} object={object} args={[2.65, 0.13, 0.12]} position={[0, y, 0]} radius={0.012} />)}
    </group>
  );
}

function Fountain({ object }: { object: SceneObject }) {
  const stone = { ...object, material: object.material || 'stone' };
  const water = { ...object, material: 'water', color: '#4b9bad' };
  return (
    <group>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow><cylinderGeometry args={[1, 1.08, 0.28, 24]} /><ObjectMaterial object={stone} /></mesh>
      <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[0.86, 0.13, 8, 24]} /><ObjectMaterial object={stone} /></mesh>
      <mesh position={[0, 0.28, 0]}><cylinderGeometry args={[0.82, 0.82, 0.035, 24]} /><ObjectMaterial object={water} /></mesh>
      <mesh position={[0, 0.72, 0]} castShadow><cylinderGeometry args={[0.12, 0.18, 0.95, 12]} /><ObjectMaterial object={stone} /></mesh>
      <mesh position={[0, 1.15, 0]} castShadow><cylinderGeometry args={[0.4, 0.22, 0.18, 18]} /><ObjectMaterial object={stone} /></mesh>
      <mesh position={[0, 1.27, 0]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#73c2d0" transparent opacity={0.75} /></mesh>
    </group>
  );
}

function Well({ object }: { object: SceneObject }) {
  const stone = { ...object, material: object.material === 'wood' ? 'stone' : object.material || 'stone' };
  const wood = { ...object, material: 'wood', color: '#60452f' };
  return (
    <group>
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow><cylinderGeometry args={[0.76, 0.84, 0.84, 18, 1, true]} /><ObjectMaterial object={stone} /></mesh>
      <mesh position={[0, 0.84, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[0.76, 0.1, 7, 20]} /><ObjectMaterial object={stone} /></mesh>
      <mesh position={[0, 0.18, 0]}><cylinderGeometry args={[0.66, 0.66, 0.04, 20]} /><ObjectMaterial object={{ ...object, material: 'water', color: '#326d80' }} /></mesh>
      {[-0.75, 0.75].map((x) => <Box key={x} object={wood} args={[0.13, 1.65, 0.13]} position={[x, 1.25, 0]} />)}
      <mesh position={[0, 2.05, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[1.25, 0.65, 4]} /><ObjectMaterial object={wood} /></mesh>
      <mesh position={[0, 1.25, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.09, 0.09, 1.45, 10]} /><ObjectMaterial object={wood} /></mesh>
    </group>
  );
}

function Gravestone({ object }: { object: SceneObject }) {
  const stone = { ...object, material: object.material || 'stone' };
  return (
    <group>
      <Box object={stone} args={[0.86, 0.16, 0.5]} position={[0, 0.08, 0]} />
      <Box object={stone} args={[0.62, 0.9, 0.2]} position={[0, 0.57, 0]} radius={0.06} />
      <mesh position={[0, 1.02, 0]} scale={[1, 0.7, 0.35]} castShadow><sphereGeometry args={[0.31, 14, 10]} /><ObjectMaterial object={stone} /></mesh>
      <Box object={stone} args={[0.09, 0.43, 0.05]} position={[0, 0.67, 0.13]} radius={0.005} />
      <Box object={stone} args={[0.32, 0.09, 0.05]} position={[0, 0.74, 0.13]} radius={0.005} />
    </group>
  );
}

function Ruin({ object }: { object: SceneObject }) {
  const stone = { ...object, material: object.material || 'stone' };
  return (
    <group>
      <Box object={stone} args={[0.65, 1.75, 0.55]} position={[-0.65, 0.875, 0]} radius={0.02} />
      <Box object={stone} args={[0.7, 1.1, 0.55]} position={[0, 0.55, 0]} radius={0.02} />
      <Box object={stone} args={[0.55, 0.62, 0.55]} position={[0.62, 0.31, 0]} radius={0.02} />
      {[[-0.9, 0.18, 0.55], [0.45, 0.16, 0.65], [0.95, 0.14, -0.2]].map((position, index) => (
        <mesh key={index} position={position as [number, number, number]} rotation={[index * 0.3, index, 0]} castShadow><dodecahedronGeometry args={[0.25, 0]} /><ObjectMaterial object={stone} /></mesh>
      ))}
    </group>
  );
}

function MarketStall({ object }: { object: SceneObject }) {
  const fabric = { ...object, material: 'fabric', color: object.color || '#8b5145' };
  return (
    <group>
      <Box object={object} args={[1.95, 0.78, 0.78]} position={[0, 0.39, 0]} />
      <Box object={object} args={[2.1, 0.13, 0.92]} position={[0, 0.82, 0]} />
      {[-0.88, 0.88].flatMap((x) => [-0.4, 0.4].map((z) => (
        <Box key={`${x}-${z}`} object={object} args={[0.1, 2.05, 0.1]} position={[x, 1.03, z]} radius={0.01} />
      )))}
      <Box object={fabric} args={[2.25, 0.13, 1.4]} position={[0, 2.08, 0]} radius={0.025} />
      {[-0.8, -0.4, 0, 0.4, 0.8].map((x, index) => (
        <mesh key={x} position={[x, 2.155, 0]}><boxGeometry args={[0.22, 0.025, 1.38]} /><meshStandardMaterial color={index % 2 ? '#d2b98e' : object.color || '#8b5145'} roughness={0.95} /></mesh>
      ))}
    </group>
  );
}

function Anvil({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: object.color || '#4b5157' };
  const wood = { ...object, material: 'wood', color: '#57402c' };
  return (
    <group>
      <mesh position={[0, 0.27, 0]} castShadow><cylinderGeometry args={[0.43, 0.5, 0.54, 12]} /><ObjectMaterial object={wood} /></mesh>
      <Box object={metal} args={[0.75, 0.18, 0.5]} position={[0, 0.61, 0]} radius={0.025} />
      <Box object={metal} args={[0.5, 0.4, 0.35]} position={[-0.05, 0.84, 0]} radius={0.035} />
      <Box object={metal} args={[1.15, 0.2, 0.48]} position={[0.15, 1.08, 0]} radius={0.035} />
      <mesh position={[0.9, 1.08, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow><coneGeometry args={[0.23, 0.75, 12]} /><ObjectMaterial object={metal} /></mesh>
    </group>
  );
}

function Cauldron({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: object.color || '#343b3c' };
  return (
    <group>
      <mesh position={[0, 0.55, 0]} scale={[1, 0.82, 1]} castShadow><sphereGeometry args={[0.58, 18, 12]} /><ObjectMaterial object={metal} /></mesh>
      <mesh position={[0, 0.91, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[0.47, 0.07, 8, 20]} /><ObjectMaterial object={metal} /></mesh>
      <mesh position={[0, 0.91, 0]}><cylinderGeometry args={[0.43, 0.43, 0.025, 20]} /><meshStandardMaterial color="#526b45" roughness={0.3} /></mesh>
      <mesh position={[0, 1.05, 0]}><torusGeometry args={[0.58, 0.035, 6, 20, Math.PI]} /><ObjectMaterial object={metal} /></mesh>
      {[-0.32, 0, 0.32].map((x, index) => <Box key={x} object={metal} args={[0.09, 0.35, 0.09]} position={[x, 0.18, index === 1 ? -0.28 : 0.16]} radius={0.01} />)}
    </group>
  );
}

function Tent({ object }: { object: SceneObject }) {
  const fabric = { ...object, material: 'fabric', color: object.color || '#80664a' };
  return (
    <group>
      <mesh position={[0, 0.85, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow><coneGeometry args={[1.4, 1.7, 4]} /><ObjectMaterial object={fabric} /></mesh>
      <mesh position={[0, 0.48, 0.995]} rotation={[0, 0, Math.PI / 2]}><circleGeometry args={[0.48, 3]} /><meshStandardMaterial color="#272821" side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.92, 0]} castShadow><cylinderGeometry args={[0.035, 0.035, 1.85, 8]} /><ObjectMaterial object={{ ...object, material: 'wood' }} /></mesh>
    </group>
  );
}

function Sign({ object }: { object: SceneObject }) {
  return (
    <group>
      <Box object={object} args={[0.13, 1.45, 0.13]} position={[0, 0.72, 0]} />
      <Box object={object} args={[1.15, 0.58, 0.13]} position={[0, 1.35, 0]} radius={0.035} />
      <mesh position={[0, 1.35, 0.075]}><boxGeometry args={[0.7, 0.055, 0.02]} /><meshStandardMaterial color="#d1b98a" /></mesh>
    </group>
  );
}

function Debris({ object }: { object: SceneObject }) {
  return (
    <group>
      {[[-0.45, 0.2, 0.1], [0.25, 0.25, -0.25], [0.55, 0.15, 0.35], [-0.1, 0.12, 0.5]].map((position, index) => (
        <mesh key={index} position={position as [number, number, number]} rotation={[index * 0.4, index * 0.8, index * 0.2]} scale={[1.2, 0.7, 0.9]} castShadow receiveShadow>
          <dodecahedronGeometry args={[0.3 - index * 0.025, 0]} />
          <ObjectMaterial object={object} />
        </mesh>
      ))}
      <group position={[-0.15, 0.16, -0.5]} rotation={[0.1, 0.55, 0.15]}><Box object={{ ...object, material: 'wood' }} args={[1.25, 0.12, 0.22]} radius={0.01} /></group>
    </group>
  );
}

function Counter({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: '#8f7245' };
  const glass = { ...object, material: 'glass', color: '#5b7d5e' };
  return (
    <group>
      <Box object={object} args={[3.2, 1.02, 0.72]} position={[0, 0.51, 0]} />
      <Box object={{ ...object, color: '#4d3524' }} args={[3.35, 0.1, 0.9]} position={[0, 1.06, 0.04]} />
      <Box object={metal} args={[3.15, 0.05, 0.05]} position={[0, 0.2, 0.44]} />
      {[-1.1, -0.3, 0.75].map((x, index) => (
        <mesh key={x} position={[x, 1.24, (index % 2 ? 0.12 : -0.08)]} castShadow>
          <cylinderGeometry args={[0.06, 0.07, 0.26, 10]} />
          <ObjectMaterial object={glass} />
        </mesh>
      ))}
    </group>
  );
}

function Fireplace({ object }: { object: SceneObject }) {
  const stone = { ...object, material: 'stone', color: object.color || '#565550' };
  const wood = { ...object, material: 'wood', color: '#402819' };
  return (
    <group>
      <Box object={stone} args={[2.3, 0.18, 1.05]} position={[0, 0.09, 0]} />
      <Box object={stone} args={[0.48, 1.4, 0.9]} position={[-0.85, 0.88, 0]} />
      <Box object={stone} args={[0.48, 1.4, 0.9]} position={[0.85, 0.88, 0]} />
      <Box object={stone} args={[2.2, 1.4, 0.25]} position={[0, 0.88, -0.34]} />
      <Box object={stone} args={[2.35, 0.35, 0.98]} position={[0, 1.72, 0]} />
      <Box object={stone} args={[1.4, 1.4, 0.72]} position={[0, 2.55, -0.08]} />
      {[-0.2, 0.18].map((x) => (
        <mesh key={x} position={[x, 0.25, 0.05]} rotation={[0, x * 2, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.08, 0.09, 0.85, 8]} />
          <ObjectMaterial object={wood} />
        </mesh>
      ))}
      <mesh position={[0, 0.48, 0.06]}><coneGeometry args={[0.32, 0.62, 8]} /><meshBasicMaterial color="#ff7f2a" transparent opacity={0.9} /></mesh>
      <mesh position={[0, 0.42, 0.06]}><coneGeometry args={[0.18, 0.42, 8]} /><meshBasicMaterial color="#ffd978" /></mesh>
    </group>
  );
}

function Coffin({ object }: { object: SceneObject }) {
  const wood = { ...object, material: object.material || 'wood', color: object.color || '#3e291e' };
  const trim = { ...object, material: 'metal', color: '#786240' };
  return (
    <group>
      <Box object={wood} args={[0.82, 0.48, 2.05]} position={[0, 0.24, 0]} />
      <Box object={wood} args={[0.88, 0.14, 2.12]} position={[0, 0.55, 0]} />
      <Box object={trim} args={[0.1, 0.04, 1.2]} position={[0, 0.63, 0]} />
      <Box object={trim} args={[0.48, 0.04, 0.1]} position={[0, 0.63, -0.25]} />
    </group>
  );
}

function Cart({ object }: { object: SceneObject }) {
  const wood = { ...object, material: object.material || 'wood', color: object.color || '#5e422b' };
  const wheel = { ...object, material: 'wood', color: '#3b291a' };
  return (
    <group>
      <Box object={wood} args={[1.35, 0.12, 2.1]} position={[0, 0.56, 0]} />
      {[-0.64, 0.64].map((x) => (
        <Box key={x} object={wood} args={[0.08, 0.5, 2.1]} position={[x, 0.85, 0]} />
      ))}
      <Box object={wood} args={[1.35, 0.5, 0.08]} position={[0, 0.85, -1.01]} />
      {[-0.78, 0.78].flatMap((x) => [-0.65, 0.65].map((z) => (
        <mesh key={`${x}-${z}`} position={[x, 0.42, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.42, 0.42, 0.1, 14]} />
          <ObjectMaterial object={wheel} />
        </mesh>
      )))}
      {[-0.36, 0.36].map((x) => (
        <Box key={x} object={wood} args={[0.08, 0.08, 1.1]} position={[x, 0.54, 1.55]} />
      ))}
    </group>
  );
}

function House({ object }: { object: SceneObject }) {
  const wall = { ...object, material: object.material || 'stone', color: object.color || '#6e6559' };
  const stone = { ...object, material: 'stone', color: '#474540' };
  const wood = { ...object, material: 'wood', color: '#2e2017' };
  const roof = { ...object, material: 'wood', color: '#211a17' };
  return (
    <group>
      {/* Fundação irregular de pedra e degrau de entrada */}
      <Box object={stone} args={[5.35, 0.72, 4.55]} position={[0, 0.36, 0]} radius={0.06} />
      <Box object={stone} args={[1.65, 0.22, 0.65]} position={[0, 0.11, 2.45]} radius={0.04} />
      {/* Corpo de pedra/reboco rústico com vigas de madeira aparentes */}
      <Box object={wall} args={[5.05, 2.45, 4.25]} position={[0, 1.92, 0]} radius={0.04} />
      {[-2.5, -0.85, 0.85, 2.5].map((x) => (
        <Box key={x} object={wood} args={[0.15, 2.5, 4.34]} position={[x, 1.92, 0]} />
      ))}
      <Box object={wood} args={[5.18, 0.15, 4.36]} position={[0, 3.1, 0]} />
      {/* Chaminé lateral de pedra */}
      <Box object={stone} args={[0.82, 4.55, 0.82]} position={[-2.15, 2.28, -0.75]} radius={0.05} />
      <Box object={stone} args={[0.96, 0.18, 0.96]} position={[-2.15, 4.6, -0.75]} radius={0.03} />
      {/* Telhado inclinado escuro em duas águas sobrepostas */}
      <mesh position={[0, 3.9, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.22, 0.82, 1.05]} castShadow receiveShadow>
        <coneGeometry args={[3.85, 2.4, 4]} />
        <ObjectMaterial object={roof} />
      </mesh>
      {/* Porta rústica em arco/madeira e janelas com luz quente de vela */}
      <Box object={wood} args={[1.1, 2.05, 0.14]} position={[0, 1.05, 2.16]} />
      {[-1.5, 1.5].map((x) => (
        <group key={x} position={[x, 1.78, 2.16]}>
          <Box object={wood} args={[0.92, 0.92, 0.12]} position={[0, 0, 0]} />
          <mesh position={[0, 0, 0.03]}>
            <boxGeometry args={[0.74, 0.74, 0.06]} />
            <meshStandardMaterial color="#ffd285" emissive="#ff9233" emissiveIntensity={1.35} roughness={0.35} />
          </mesh>
          <Box object={wood} args={[0.06, 0.78, 0.14]} position={[0, 0, 0.02]} />
          <Box object={wood} args={[0.78, 0.06, 0.14]} position={[0, 0, 0.02]} />
        </group>
      ))}
    </group>
  );
}

function CelticCross({ object }: { object: SceneObject }) {
  const stone = { ...object, material: object.material || 'stone', color: object.color || '#6a6a63' };
  return (
    <group>
      <Box object={stone} args={[0.76, 0.22, 0.48]} position={[0, 0.11, 0]} />
      <Box object={stone} args={[0.26, 1.65, 0.2]} position={[0, 0.98, 0]} />
      <Box object={stone} args={[0.92, 0.24, 0.18]} position={[0, 1.32, 0]} />
      <mesh position={[0, 1.32, 0]} castShadow>
        <torusGeometry args={[0.32, 0.065, 8, 20]} />
        <ObjectMaterial object={stone} />
      </mesh>
    </group>
  );
}

function LabTank({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: '#3b4248' };
  const liquidColor = object.color && /^#[0-9a-fA-F]{6}$/.test(object.color) ? object.color : '#3dd4ad';
  return (
    <group>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow><cylinderGeometry args={[0.62, 0.68, 0.4, 20]} /><ObjectMaterial object={metal} /></mesh>
      <mesh position={[0, 1.35, 0]}><cylinderGeometry args={[0.52, 0.52, 1.9, 20]} /><meshStandardMaterial color={liquidColor} emissive={liquidColor} emissiveIntensity={0.75} transparent opacity={0.45} roughness={0.18} /></mesh>
      <mesh position={[0, 1.25, 0]}><cylinderGeometry args={[0.42, 0.42, 1.65, 16]} /><meshStandardMaterial color={liquidColor} emissive={liquidColor} emissiveIntensity={0.45} transparent opacity={0.3} /></mesh>
      <mesh position={[0, 2.42, 0]} castShadow><cylinderGeometry args={[0.65, 0.62, 0.28, 20]} /><ObjectMaterial object={metal} /></mesh>
      {[0, 1, 2, 3].map((index) => {
        const angle = (index / 4) * Math.PI * 2 + Math.PI / 4;
        return <Box key={index} object={metal} args={[0.06, 2.1, 0.06]} position={[Math.cos(angle) * 0.58, 1.35, Math.sin(angle) * 0.58]} />;
      })}
    </group>
  );
}

function Workbench({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: object.color || '#4a5259' };
  const top = { ...object, material: 'stone', color: '#272c30' };
  return (
    <group>
      <Box object={top} args={[2.25, 0.1, 0.92]} position={[0, 0.88, 0]} />
      {[[-1.02, 0.43, -0.38], [1.02, 0.43, -0.38], [-1.02, 0.43, 0.38], [1.02, 0.43, 0.38]].map((position, index) => (
        <Box key={index} object={metal} args={[0.09, 0.86, 0.09]} position={position as [number, number, number]} />
      ))}
      <Box object={metal} args={[2.0, 0.05, 0.72]} position={[0, 0.24, 0]} />
      {/* Microscópio e frascos */}
      <Box object={metal} args={[0.2, 0.06, 0.22]} position={[-0.6, 0.96, 0]} />
      <Box object={metal} args={[0.07, 0.32, 0.07]} position={[-0.64, 1.12, -0.04]} />
      <mesh position={[-0.56, 1.24, 0.02]} rotation={[0.45, 0, 0]}><cylinderGeometry args={[0.03, 0.035, 0.22, 8]} /><ObjectMaterial object={metal} /></mesh>
      {[0.2, 0.36, 0.54].map((x, index) => (
        <mesh key={x} position={[x, 1.04, 0.06]}><cylinderGeometry args={[0.045, 0.05, 0.22, 10]} /><meshStandardMaterial color={index === 1 ? '#57d4a8' : '#6cb6e8'} emissive={index === 1 ? '#298c68' : '#2e698f'} emissiveIntensity={0.4} transparent opacity={0.75} roughness={0.15} /></mesh>
      ))}
    </group>
  );
}

function Computer({ object }: { object: SceneObject }) {
  const desk = { ...object, material: 'metal', color: '#394047' };
  const dark = { ...object, material: 'metal', color: '#1d2126' };
  return (
    <group>
      <Box object={desk} args={[1.45, 0.08, 0.8]} position={[0, 0.76, 0]} />
      {[[-0.65, 0.38, -0.32], [0.65, 0.38, -0.32], [-0.65, 0.38, 0.32], [0.65, 0.38, 0.32]].map((position, index) => (
        <Box key={index} object={desk} args={[0.07, 0.74, 0.07]} position={position as [number, number, number]} />
      ))}
      <Box object={dark} args={[0.68, 0.44, 0.05]} position={[0, 1.12, -0.22]} />
      <mesh position={[0, 1.12, -0.19]}><boxGeometry args={[0.6, 0.36, 0.015]} /><meshStandardMaterial color="#73d7ff" emissive="#2a8eb8" emissiveIntensity={1.1} roughness={0.2} /></mesh>
      <Box object={dark} args={[0.08, 0.16, 0.08]} position={[0, 0.86, -0.22]} />
      <Box object={dark} args={[0.42, 0.03, 0.16]} position={[0, 0.815, 0.12]} />
      <Box object={dark} args={[0.24, 0.46, 0.48]} position={[0.52, 1.03, -0.05]} />
    </group>
  );
}

function ServerRack({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: object.color || '#22272e' };
  return (
    <group>
      <Box object={metal} args={[0.88, 2.2, 0.82]} position={[0, 1.1, 0]} />
      {[0.4, 0.75, 1.1, 1.45, 1.8].map((y, index) => (
        <group key={y}>
          <Box object={{ ...metal, color: '#14171c' }} args={[0.76, 0.24, 0.04]} position={[0, y, 0.41]} />
          <mesh position={[-0.26, y, 0.435]}><boxGeometry args={[0.06, 0.04, 0.02]} /><meshBasicMaterial color={index % 2 ? '#4be89e' : '#ff5e5e'} /></mesh>
          <mesh position={[-0.16, y, 0.435]}><boxGeometry args={[0.06, 0.04, 0.02]} /><meshBasicMaterial color="#5ebdff" /></mesh>
        </group>
      ))}
    </group>
  );
}

function Stretcher({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: '#6b737a' };
  const pad = { ...object, material: 'fabric', color: object.color || '#8c9699' };
  return (
    <group>
      <Box object={metal} args={[0.86, 0.08, 2.08]} position={[0, 0.62, 0]} />
      <Box object={pad} args={[0.8, 0.16, 2.0]} position={[0, 0.74, 0]} />
      <Box object={pad} args={[0.62, 0.1, 0.36]} position={[0, 0.86, -0.74]} />
      {[[-0.36, 0.31, -0.85], [0.36, 0.31, -0.85], [-0.36, 0.31, 0.85], [0.36, 0.31, 0.85]].map((position, index) => (
        <Box key={index} object={metal} args={[0.06, 0.6, 0.06]} position={position as [number, number, number]} />
      ))}
    </group>
  );
}

function FilingCabinet({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: object.color || '#575f66' };
  return (
    <group>
      <Box object={metal} args={[0.56, 1.38, 0.64]} position={[0, 0.69, 0]} />
      {[0.24, 0.54, 0.84, 1.14].map((y) => (
        <group key={y}>
          <Box object={{ ...metal, color: '#454c52' }} args={[0.48, 0.24, 0.03]} position={[0, y, 0.32]} />
          <Box object={{ ...metal, color: '#8f98a1' }} args={[0.14, 0.03, 0.04]} position={[0, y, 0.345]} />
        </group>
      ))}
    </group>
  );
}

function Locker({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: object.color || '#4a535c' };
  return (
    <group>
      <Box object={metal} args={[0.92, 2.05, 0.54]} position={[0, 1.025, 0]} />
      {[-0.22, 0.22].map((x) => (
        <group key={x}>
          <Box object={{ ...metal, color: '#394047' }} args={[0.4, 1.9, 0.03]} position={[x, 1.02, 0.27]} />
          <Box object={{ ...metal, color: '#858e96' }} args={[0.04, 0.14, 0.04]} position={[x + 0.13, 1.02, 0.295]} />
        </group>
      ))}
    </group>
  );
}

function ControlPanel({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: object.color || '#333a42' };
  return (
    <group>
      <Box object={metal} args={[1.4, 1.85, 0.52]} position={[0, 0.925, 0]} />
      <mesh position={[-0.24, 1.32, 0.27]}><boxGeometry args={[0.64, 0.44, 0.02]} /><meshStandardMaterial color="#5de8a6" emissive="#238a5a" emissiveIntensity={0.9} /></mesh>
      <mesh position={[0.34, 1.4, 0.27]}><boxGeometry args={[0.14, 0.14, 0.03]} /><meshBasicMaterial color="#ff554d" /></mesh>
      <mesh position={[0.34, 1.18, 0.27]}><boxGeometry args={[0.14, 0.14, 0.03]} /><meshBasicMaterial color="#ffd559" /></mesh>
    </group>
  );
}

function Stool({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: '#454b52' };
  const seat = { ...object, material: object.material || 'leather', color: object.color || '#2a2d33' };
  return (
    <group>
      <mesh position={[0, 0.58, 0]} castShadow><cylinderGeometry args={[0.24, 0.24, 0.09, 14]} /><ObjectMaterial object={seat} /></mesh>
      <mesh position={[0, 0.3, 0]} castShadow><cylinderGeometry args={[0.04, 0.05, 0.56, 10]} /><ObjectMaterial object={metal} /></mesh>
      <mesh position={[0, 0.04, 0]} castShadow><cylinderGeometry args={[0.22, 0.24, 0.06, 14]} /><ObjectMaterial object={metal} /></mesh>
    </group>
  );
}

function Sink({ object }: { object: SceneObject }) {
  const metal = { ...object, material: 'metal', color: object.color || '#7c858c' };
  return (
    <group>
      <Box object={metal} args={[1.1, 0.85, 0.62]} position={[0, 0.425, 0]} />
      <Box object={{ ...metal, color: '#262b30' }} args={[0.88, 0.06, 0.46]} position={[0, 0.86, 0]} />
      <Box object={metal} args={[0.06, 0.26, 0.06]} position={[0, 0.98, -0.22]} />
      <Box object={metal} args={[0.05, 0.05, 0.18]} position={[0, 1.09, -0.14]} />
    </group>
  );
}

function ModernCar({ object, police = false }: { object: SceneObject; police?: boolean }) {
  const bodyColor = police ? '#1b2028' : (object.color || '#374759');
  const body = { ...object, material: 'metal', color: bodyColor };
  const whiteDoor = { ...object, material: 'metal', color: '#d8dee6' };
  const darkMetal = { ...object, material: 'metal', color: '#171a1f' };
  const glass = { ...object, material: 'glass', color: '#7fa1b8' };

  return (
    <group>
      {/* Chassi inferior e portas */}
      <Box object={body} args={[1.86, 0.62, 4.15]} position={[0, 0.52, 0]} />
      {police && <Box object={whiteDoor} args={[1.88, 0.56, 1.65]} position={[0, 0.53, 0.05]} />}
      {/* Cabine e vidros */}
      <Box object={police ? whiteDoor : body} args={[1.62, 0.52, 2.05]} position={[0, 1.06, -0.12]} />
      <Box object={glass} args={[1.54, 0.44, 2.12]} position={[0, 1.05, -0.12]} />
      <Box object={glass} args={[1.65, 0.42, 1.82]} position={[0, 1.05, -0.12]} />
      {/* Para-choques */}
      <Box object={darkMetal} args={[1.9, 0.22, 0.22]} position={[0, 0.34, 2.05]} />
      <Box object={darkMetal} args={[1.9, 0.22, 0.22]} position={[0, 0.34, -2.05]} />
      {/* Rodas */}
      {[[-0.88, 1.28], [0.88, 1.28], [-0.88, -1.28], [0.88, -1.28]].map(([wx, wz], idx) => (
        <group key={idx} position={[wx, 0.32, wz]} rotation={[0, 0, Math.PI / 2]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.32, 0.32, 0.24, 14]} />
            <meshStandardMaterial color="#15171a" roughness={0.9} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.18, 0.18, 0.26, 10]} />
            <meshStandardMaterial color="#8b949e" metalness={0.65} roughness={0.35} />
          </mesh>
        </group>
      ))}
      {/* Faróis e lanternas */}
      {[-0.64, 0.64].map((hx) => (
        <mesh key={`hl-${hx}`} position={[hx, 0.56, 2.08]}>
          <boxGeometry args={[0.32, 0.14, 0.04]} />
          <meshStandardMaterial color="#fff6d6" emissive="#ffe39e" emissiveIntensity={1.6} />
        </mesh>
      ))}
      {[-0.64, 0.64].map((tx) => (
        <mesh key={`tl-${tx}`} position={[tx, 0.58, -2.08]}>
          <boxGeometry args={[0.34, 0.13, 0.04]} />
          <meshStandardMaterial color="#ff3b30" emissive="#d92319" emissiveIntensity={1.4} />
        </mesh>
      ))}
      {/* Giroflex policial (estilo R.P.D.) */}
      {police && (
        <group position={[0, 1.36, -0.08]}>
          <Box object={darkMetal} args={[1.05, 0.06, 0.22]} position={[0, 0, 0]} />
          <mesh position={[-0.3, 0.06, 0]}>
            <boxGeometry args={[0.38, 0.1, 0.18]} />
            <meshStandardMaterial color="#3b82f6" emissive="#2563eb" emissiveIntensity={2.2} />
          </mesh>
          <mesh position={[0.3, 0.06, 0]}>
            <boxGeometry args={[0.38, 0.1, 0.18]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={2.2} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function ModernBuilding({ object }: { object: SceneObject }) {
  const width = object.dimensions?.x ?? 6.4;
  const height = object.dimensions?.y ?? 5.6;
  const depth = object.dimensions?.z ?? 4.6;
  const wallMat = { ...object, material: object.material || 'brick', color: object.color || '#4a4340' };
  const concrete = { ...object, material: 'stone', color: '#646970' };
  const darkFrame = { ...object, material: 'metal', color: '#1f242b' };
  const signColor = object.color === '#2b4c66' ? '#58b4ff' : object.color === '#365242' ? '#4ade80' : '#f97316';

  return (
    <group>
      {/* Corpo do edifício */}
      <Box object={wallMat} args={[width, height, depth]} position={[0, height / 2, 0]} />
      {/* Cornija e base de concreto */}
      <Box object={concrete} args={[width + 0.26, 0.28, depth + 0.26]} position={[0, height + 0.12, 0]} />
      <Box object={concrete} args={[width + 0.16, 0.35, depth + 0.16]} position={[0, 0.175, 0]} />
      {/* Marquise frontal e letreiro luminoso */}
      <Box object={darkFrame} args={[width * 0.88, 0.18, 0.85]} position={[0, 2.55, depth / 2 + 0.35]} />
      <mesh position={[0, 2.86, depth / 2 + 0.08]}>
        <boxGeometry args={[width * 0.62, 0.42, 0.1]} />
        <meshStandardMaterial color={signColor} emissive={signColor} emissiveIntensity={1.25} roughness={0.3} />
      </mesh>
      {/* Vitrine térrea e porta dupla comercial */}
      {[-width * 0.27, width * 0.27].map((wx, i) => (
        <group key={i} position={[wx, 1.32, depth / 2 + 0.03]}>
          <Box object={darkFrame} args={[width * 0.3, 1.65, 0.08]} position={[0, 0, 0]} />
          <mesh position={[0, 0, 0.03]}>
            <boxGeometry args={[width * 0.26, 1.48, 0.04]} />
            <meshStandardMaterial color="#8bb2cc" emissive="#476d87" emissiveIntensity={0.65} roughness={0.18} />
          </mesh>
        </group>
      ))}
      <Box object={darkFrame} args={[1.25, 2.15, 0.1]} position={[0, 1.08, depth / 2 + 0.03]} />
      {/* Janelas do pavimento superior */}
      {[-width * 0.3, 0, width * 0.3].map((wx, i) => (
        <group key={`up-${i}`} position={[wx, 4.15, depth / 2 + 0.03]}>
          <Box object={darkFrame} args={[1.15, 1.32, 0.08]} position={[0, 0, 0]} />
          <mesh position={[0, 0, 0.03]}>
            <boxGeometry args={[0.98, 1.14, 0.04]} />
            <meshStandardMaterial color="#51687a" emissive={i === 1 ? '#806840' : '#22303d'} emissiveIntensity={i === 1 ? 0.8 : 0.3} roughness={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Barricade({ object }: { object: SceneObject }) {
  const wood = { ...object, material: 'wood', color: '#d98a1e' };
  const metal = { ...object, material: 'metal', color: '#3a4048' };
  return (
    <group>
      <Box object={wood} args={[1.75, 0.2, 0.1]} position={[0, 0.78, 0]} />
      <Box object={{ ...wood, color: '#202328' }} args={[0.45, 0.21, 0.11]} position={[-0.45, 0.78, 0]} />
      <Box object={{ ...wood, color: '#202328' }} args={[0.45, 0.21, 0.11]} position={[0.45, 0.78, 0]} />
      {[-0.68, 0.68].map((lx) => (
        <group key={lx} position={[lx, 0, 0]}>
          <Box object={metal} args={[0.08, 0.92, 0.08]} position={[0, 0.46, -0.18]} />
          <Box object={metal} args={[0.08, 0.92, 0.08]} position={[0, 0.46, 0.18]} />
        </group>
      ))}
      {/* Cones de trânsito */}
      {[-1.12, 1.12].map((cx) => (
        <group key={`cone-${cx}`} position={[cx, 0, 0.18]}>
          <mesh position={[0, 0.26, 0]} castShadow>
            <coneGeometry args={[0.16, 0.52, 10]} />
            <meshStandardMaterial color="#ea580c" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.09, 0.115, 0.1, 10]} />
            <meshStandardMaterial color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Dumpster({ object }: { object: SceneObject }) {
  const body = { ...object, material: 'metal', color: object.color || '#2c4a3b' };
  const lid = { ...object, material: 'metal', color: '#1b1e22' };
  return (
    <group>
      <Box object={body} args={[1.7, 1.1, 1.05]} position={[0, 0.55, 0]} />
      <Box object={lid} args={[1.76, 0.12, 1.1]} position={[0, 1.14, 0]} />
    </group>
  );
}

function VendingMachine({ object }: { object: SceneObject }) {
  const body = { ...object, material: 'metal', color: object.color || '#7c2424' };
  const dark = { ...object, material: 'metal', color: '#1e2329' };
  return (
    <group>
      <Box object={body} args={[0.98, 1.96, 0.72]} position={[0, 0.98, 0]} />
      <Box object={dark} args={[0.88, 1.84, 0.06]} position={[0, 0.98, 0.35]} />
      <mesh position={[-0.12, 1.18, 0.38]}>
        <boxGeometry args={[0.56, 1.18, 0.03]} />
        <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={1.1} roughness={0.2} />
      </mesh>
      <Box object={dark} args={[0.54, 0.24, 0.05]} position={[-0.12, 0.32, 0.37]} />
    </group>
  );
}

function RoadMarking({ object }: { object: SceneObject }) {
  const width = object.dimensions?.x ?? 0.22;
  const depth = object.dimensions?.z ?? 2.2;
  return (
    <mesh position={[0, 0.046, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial color={object.color || '#e2e8f0'} roughness={0.85} />
    </mesh>
  );
}

export function ProceduralFurniture({ object }: { object: SceneObject }) {
  switch (object.variant) {
    case 'table': return <Table object={object} />;
    case 'chair': return <Chair object={object} />;
    case 'bed': return <Bed object={object} />;
    case 'bookshelf': return <Bookshelf object={object} />;
    case 'chest': return <Chest object={object} />;
    case 'barrel': return <Barrel object={object} />;
    case 'altar': return <Altar object={object} />;
    case 'statue': return <Statue object={object} />;
    case 'crate': return <Crate object={object} />;
    case 'pillar': return <Pillar object={object} />;
    case 'sofa': return <Sofa object={object} />;
    case 'desk': return <Desk object={object} />;
    case 'bench': return <Bench object={object} />;
    case 'rug': return <Rug object={object} />;
    case 'cabinet': return <Cabinet object={object} />;
    case 'shelf': return <Shelf object={object} />;
    case 'stairs': return <Stairs object={object} />;
    case 'fence': return <Fence object={object} />;
    case 'fountain': return <Fountain object={object} />;
    case 'well': return <Well object={object} />;
    case 'gravestone': return <Gravestone object={object} />;
    case 'ruin': return <Ruin object={object} />;
    case 'market_stall': return <MarketStall object={object} />;
    case 'anvil': return <Anvil object={object} />;
    case 'cauldron': return <Cauldron object={object} />;
    case 'tent': return <Tent object={object} />;
    case 'sign': return <Sign object={object} />;
    case 'debris': return <Debris object={object} />;
    case 'counter': return <Counter object={object} />;
    case 'fireplace': return <Fireplace object={object} />;
    case 'coffin': return <Coffin object={object} />;
    case 'cart': return <Cart object={object} />;
    case 'house': return <House object={object} />;
    case 'cross': return <CelticCross object={object} />;
    case 'lab_tank': return <LabTank object={object} />;
    case 'workbench': return <Workbench object={object} />;
    case 'computer': return <Computer object={object} />;
    case 'server_rack': return <ServerRack object={object} />;
    case 'stretcher': return <Stretcher object={object} />;
    case 'filing_cabinet': return <FilingCabinet object={object} />;
    case 'locker': return <Locker object={object} />;
    case 'control_panel': return <ControlPanel object={object} />;
    case 'stool': return <Stool object={object} />;
    case 'sink': return <Sink object={object} />;
    case 'car': return <ModernCar object={object} />;
    case 'police_car': return <ModernCar object={object} police />;
    case 'building_modern': return <ModernBuilding object={object} />;
    case 'barricade': return <Barricade object={object} />;
    case 'dumpster': return <Dumpster object={object} />;
    case 'vending_machine': return <VendingMachine object={object} />;
    case 'road_marking': return <RoadMarking object={object} />;
    default: return <Box object={object} args={[1.35, 0.85, 0.85]} position={[0, 0.45, 0]} radius={0.06} />;
  }
}

function Flowers({ object }: { object: SceneObject }) {
  const positions: [number, number, number][] = [[-0.3, 0, 0.1], [0.25, 0, -0.15], [0.05, 0, 0.35]];
  const petalColors = ['#c77888', '#d4b36a', '#9b83bd'];
  return (
    <group>
      {positions.map((position, flowerIndex) => (
        <group key={flowerIndex} position={position}>
          <mesh position={[0, 0.25, 0]} castShadow><cylinderGeometry args={[0.018, 0.025, 0.5, 6]} /><meshStandardMaterial color="#3f693c" /></mesh>
          <group position={[0, 0.52 + flowerIndex * 0.06, 0]}>
            {[0, 1, 2, 3, 4].map((petal) => (
              <mesh key={petal} position={[Math.cos(petal * Math.PI * 0.4) * 0.09, 0, Math.sin(petal * Math.PI * 0.4) * 0.09]} scale={[1, 0.45, 1]}><sphereGeometry args={[0.075, 8, 6]} /><meshStandardMaterial color={object.color || petalColors[flowerIndex]} roughness={0.9} /></mesh>
            ))}
            <mesh><sphereGeometry args={[0.055, 8, 6]} /><meshStandardMaterial color="#d5ae45" /></mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

function Mushrooms({ object }: { object: SceneObject }) {
  const mushrooms = [
    { x: -0.25, z: 0.1, size: 1 },
    { x: 0.25, z: -0.15, size: 0.72 },
    { x: 0.2, z: 0.3, size: 0.5 },
  ];
  return (
    <group>
      {mushrooms.map((mushroom, index) => (
        <group key={index} position={[mushroom.x, 0, mushroom.z]} scale={mushroom.size}>
          <mesh position={[0, 0.24, 0]} castShadow><cylinderGeometry args={[0.07, 0.1, 0.48, 9]} /><meshStandardMaterial color="#c7bda3" roughness={0.95} /></mesh>
          <mesh position={[0, 0.49, 0]} scale={[1, 0.48, 1]} castShadow><sphereGeometry args={[0.28, 14, 9]} /><meshStandardMaterial color={object.color || '#a75e4f'} roughness={0.88} /></mesh>
          <mesh position={[0.08, 0.62, 0.12]}><sphereGeometry args={[0.035, 7, 5]} /><meshStandardMaterial color="#ddd2b9" /></mesh>
        </group>
      ))}
    </group>
  );
}

export function ProceduralVegetation({ object }: { object: SceneObject }) {
  if (object.variant === 'rock') {
    return <mesh position={[0, 0.45, 0]} scale={[1.2, 0.8, 1]} castShadow receiveShadow><dodecahedronGeometry args={[0.65, 0]} /><ObjectMaterial object={{ ...object, material: 'stone' }} /></mesh>;
  }
  if (object.variant === 'bush') {
    return (
      <group>
        {[[-0.35, 0.4, 0], [0.25, 0.5, 0.15], [0, 0.65, -0.25], [0.45, 0.35, -0.2]].map((position, index) => (
          <mesh key={index} position={position as [number, number, number]} castShadow><sphereGeometry args={[0.48, 10, 8]} /><meshStandardMaterial color={object.color || '#294b31'} roughness={1} /></mesh>
        ))}
      </group>
    );
  }
  if (object.variant === 'dead_tree') {
    return (
      <group>
        <mesh position={[0, 0.85, 0]} castShadow><cylinderGeometry args={[0.1, 0.2, 1.7, 8]} /><ObjectMaterial object={object} /></mesh>
        {[-1, 1].map((side) => <mesh key={side} position={[side * 0.3, 1.45, 0]} rotation={[0, 0, side * 0.8]} castShadow><cylinderGeometry args={[0.045, 0.07, 0.8, 7]} /><ObjectMaterial object={object} /></mesh>)}
        <mesh position={[-0.42, 1.82, 0]} rotation={[0, 0, -0.65]} castShadow><cylinderGeometry args={[0.025, 0.045, 0.55, 7]} /><ObjectMaterial object={object} /></mesh>
      </group>
    );
  }
  if (object.variant === 'flower') return <Flowers object={object} />;
  if (object.variant === 'mushroom') return <Mushrooms object={object} />;
  const bark = { ...object, material: 'wood', color: '#2d2118' };
  const pineColors = ['#18291c', '#1f3322', '#152418', '#223826', '#192b1d'];
  return (
    <group>
      {/* Tronco orgânico cônico com raízes aparentes (pinheiro sombrio estilo A Vigília) */}
      <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.11, 0.28, 2.5, 10]} />
        <ObjectMaterial object={bark} />
      </mesh>
      {[0, 1, 2, 3].map((rIdx) => {
        const ang = (rIdx / 4) * Math.PI * 2 + 0.3;
        return (
          <mesh
            key={`root-${rIdx}`}
            position={[Math.cos(ang) * 0.22, 0.2, Math.sin(ang) * 0.22]}
            rotation={[Math.sin(ang) * 0.55, 0, -Math.cos(ang) * 0.55]}
            castShadow
          >
            <cylinderGeometry args={[0.04, 0.1, 0.55, 7]} />
            <ObjectMaterial object={bark} />
          </mesh>
        );
      })}
      {/* Camadas irregulares de copa de pinheiro escuro */}
      {[
        { y: 1.55, r: 1.38, h: 1.25, rot: 0.1, tiltX: 0.04, tiltZ: -0.03 },
        { y: 2.2, r: 1.16, h: 1.2, rot: 0.8, tiltX: -0.03, tiltZ: 0.04 },
        { y: 2.82, r: 0.94, h: 1.15, rot: 1.5, tiltX: 0.03, tiltZ: 0.02 },
        { y: 3.4, r: 0.7, h: 1.05, rot: 2.1, tiltX: -0.02, tiltZ: -0.03 },
        { y: 3.92, r: 0.44, h: 0.9, rot: 0.5, tiltX: 0.01, tiltZ: 0.01 },
      ].map((tier, index) => (
        <mesh
          key={index}
          position={[tier.tiltX * 1.5, tier.y, tier.tiltZ * 1.5]}
          rotation={[tier.tiltX, tier.rot, tier.tiltZ]}
          castShadow
          receiveShadow
        >
          <coneGeometry args={[tier.r, tier.h, 9]} />
          <meshStandardMaterial color={pineColors[index % pineColors.length]} roughness={0.95} flatShading />
        </mesh>
      ))}
    </group>
  );
}

export function ProceduralWall({ object }: { object: SceneObject }) {
  const width = Math.max(0.1, object.dimensions?.x ?? 3);
  const height = Math.max(0.1, object.dimensions?.y ?? 3);
  const depth = Math.max(0.05, object.dimensions?.z ?? 0.24);
  const wallObject = { ...object, material: object.material || 'stone' };
  const trimObject = { ...object, material: 'wood', color: '#271d18' };
  const showPilasters = width >= 2.2 && height >= 1.8;
  const isCutaway = height < 1.8;
  const rx = Math.max(1, Math.round(width / 2.2));
  const ry = Math.max(1, Math.round(height / 2.2));

  return (
    <group>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <ObjectMaterial object={wallObject} repeatX={rx} repeatY={ry} />
      </mesh>
      <Box object={trimObject} args={[width + 0.02, Math.min(0.2, height * 0.14), depth + 0.05]} position={[0, Math.min(0.1, height * 0.07), 0]} />
      {isCutaway ? (
        /* Tampa escura de corte arquitetônico (estilo Enigma do Medo / Ordem Paranormal) */
        <mesh position={[0, height + 0.015, 0]} castShadow>
          <boxGeometry args={[width + 0.03, 0.035, depth + 0.04]} />
          <meshStandardMaterial color="#110e12" roughness={0.92} />
        </mesh>
      ) : (
        <Box object={trimObject} args={[width + 0.02, 0.14, depth + 0.07]} position={[0, height - 0.07, 0]} />
      )}
      {showPilasters && [-width / 2 + 0.12, width / 2 - 0.12].map((x) => (
        <Box key={x} object={trimObject} args={[0.16, height, depth + 0.08]} position={[x, height / 2, 0]} />
      ))}
    </group>
  );
}

export function ProceduralFloor({ object }: { object: SceneObject }) {
  const material = object.material || 'wood';
  const width = Math.max(0.1, object.dimensions?.x ?? 4);
  const depth = Math.max(0.1, object.dimensions?.z ?? 4);
  const rx = Math.max(1, Math.min(16, Math.round(width / 2.5)));
  const ry = Math.max(1, Math.min(16, Math.round(depth / 2.5)));
  const showPlinth = material !== 'water' && width >= 3 && depth >= 3;

  return (
    <group>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <ObjectMaterial
          object={{ ...object, material }}
          roughness={material === 'water' ? 0.22 : material === 'tile' ? 0.48 : 0.86}
          repeatX={rx}
          repeatY={ry}
        />
      </mesh>
      {showPlinth && (
        <mesh position={[0, -0.19, 0]} receiveShadow>
          <boxGeometry args={[width + 0.24, 0.4, depth + 0.24]} />
          <meshStandardMaterial color="#141116" roughness={0.95} />
        </mesh>
      )}
    </group>
  );
}

function Campfire({ object, color, enabled = true }: { object: SceneObject; color: string; enabled?: boolean }) {
  const stone = { ...object, material: 'stone', color: '#625e55' };
  const wood = { ...object, material: 'wood', color: '#4e3020' };
  return (
    <group>
      {Array.from({ length: 10 }, (_, index) => {
        const angle = index / 10 * Math.PI * 2;
        return <mesh key={index} position={[Math.cos(angle) * 0.58, 0.12, Math.sin(angle) * 0.58]} rotation={[0, angle, 0]} castShadow><dodecahedronGeometry args={[0.16, 0]} /><ObjectMaterial object={stone} /></mesh>;
      })}
      {[0, 1, 2].map((index) => (
        <mesh key={index} position={[0, 0.22 + index * 0.035, 0]} rotation={[Math.PI / 2, index * Math.PI / 3, Math.PI / 2]} castShadow><cylinderGeometry args={[0.09, 0.11, 0.9, 9]} /><ObjectMaterial object={wood} /></mesh>
      ))}
      <mesh position={[0, 0.62, 0]}><coneGeometry args={[0.3, 0.85, 10]} /><meshBasicMaterial color={color} transparent opacity={0.88} /></mesh>
      <mesh position={[0, 0.52, 0]}><coneGeometry args={[0.17, 0.58, 9]} /><meshBasicMaterial color="#ffe083" /></mesh>
      <mesh position={[0, 0.66, 0]}><sphereGeometry args={[0.65, 12, 10]} /><meshBasicMaterial color={color} transparent opacity={0.14} depthWrite={false} /></mesh>
      {enabled && <pointLight position={[0, 0.95, 0]} color={color} intensity={28} distance={11} decay={2} />}
    </group>
  );
}

function Torch({ object, color, enabled = true }: { object: SceneObject; color: string; enabled?: boolean }) {
  const wood = { ...object, material: 'wood', color: '#4f3525' };
  return (
    <group>
      <mesh position={[0, 0.66, 0]} castShadow><cylinderGeometry args={[0.045, 0.065, 1.32, 8]} /><ObjectMaterial object={wood} /></mesh>
      <mesh position={[0, 1.25, 0]} castShadow><cylinderGeometry args={[0.12, 0.07, 0.28, 9]} /><ObjectMaterial object={{ ...object, material: 'fabric', color: '#493529' }} /></mesh>
      <mesh position={[0, 1.52, 0]}><coneGeometry args={[0.14, 0.48, 9]} /><meshBasicMaterial color={color} /></mesh>
      <mesh position={[0, 1.43, 0]}><sphereGeometry args={[0.09, 9, 8]} /><meshBasicMaterial color="#ffe29a" /></mesh>
      <mesh position={[0, 1.52, 0]}><sphereGeometry args={[0.38, 10, 8]} /><meshBasicMaterial color={color} transparent opacity={0.16} depthWrite={false} /></mesh>
      {enabled && <pointLight position={[0, 1.6, 0]} color={color} intensity={22} distance={10} decay={2} />}
    </group>
  );
}

function Lantern({ object, color, enabled = true }: { object: SceneObject; color: string; enabled?: boolean }) {
  const metal = { ...object, material: 'metal', color: '#41474a' };
  return (
    <group>
      <mesh position={[0, 0.72, 0]} castShadow><cylinderGeometry args={[0.045, 0.075, 1.44, 9]} /><ObjectMaterial object={metal} /></mesh>
      <mesh position={[0, 0.08, 0]} castShadow><cylinderGeometry args={[0.2, 0.25, 0.16, 12]} /><ObjectMaterial object={metal} /></mesh>
      <mesh position={[0, 1.58, 0]}><boxGeometry args={[0.28, 0.4, 0.28]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.9} transparent opacity={0.88} /></mesh>
      <mesh position={[0, 1.58, 0]}><sphereGeometry args={[0.45, 10, 8]} /><meshBasicMaterial color={color} transparent opacity={0.14} depthWrite={false} /></mesh>
      {[-0.17, 0.17].flatMap((x) => [-0.17, 0.17].map((z) => <Box key={`${x}-${z}`} object={metal} args={[0.035, 0.48, 0.035]} position={[x, 1.58, z]} radius={0.003} />))}
      <mesh position={[0, 1.88, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[0.34, 0.25, 4]} /><ObjectMaterial object={metal} /></mesh>
      {enabled && <pointLight position={[0, 1.6, 0]} color={color} intensity={20} distance={11} decay={2} />}
    </group>
  );
}

function Streetlight({ object, color, enabled = true }: { object: SceneObject; color: string; enabled?: boolean }) {
  const metal = { ...object, material: 'metal', color: '#47505c' };
  return (
    <group>
      <mesh position={[0, 1.85, 0]} castShadow><cylinderGeometry args={[0.055, 0.09, 3.7, 10]} /><ObjectMaterial object={metal} /></mesh>
      <mesh position={[0, 0.1, 0]} castShadow><cylinderGeometry args={[0.18, 0.22, 0.2, 12]} /><ObjectMaterial object={metal} /></mesh>
      <Box object={metal} args={[0.08, 0.08, 0.95]} position={[0, 3.68, 0.42]} />
      <mesh position={[0, 3.62, 0.82]}>
        <boxGeometry args={[0.26, 0.08, 0.42]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} />
      </mesh>
      {enabled && <pointLight position={[0, 3.4, 0.85]} color={color} intensity={28} distance={15} decay={2} />}
    </group>
  );
}

function CeilingLight({ color, enabled = true }: { color: string; enabled?: boolean }) {
  // Iluminação interna suspensa discreta para salas em corte (sem plantar postes no meio do piso!)
  return (
    <group>
      {enabled && <pointLight position={[0, 2.75, 0]} color={color} intensity={22} distance={13} decay={1.8} />}
    </group>
  );
}

export function ProceduralLight({ object, enabled = true }: { object: SceneObject; enabled?: boolean }) {
  const color = object.color || '#ffbd72';
  if (object.variant === 'candle') {
    return (
      <group position={[0, 0.175, 0]}>
        <mesh castShadow><cylinderGeometry args={[0.06, 0.07, 0.35, 10]} /><meshStandardMaterial color="#d8c9a5" /></mesh>
        <mesh position={[0, 0.24, 0]}><sphereGeometry args={[0.06, 10, 10]} /><meshBasicMaterial color={color} /></mesh>
        <mesh position={[0, 0.24, 0]}><sphereGeometry args={[0.2, 8, 8]} /><meshBasicMaterial color={color} transparent opacity={0.18} depthWrite={false} /></mesh>
        {enabled && <pointLight position={[0, 0.28, 0]} color={color} intensity={8} distance={6.5} decay={2} />}
      </group>
    );
  }
  if (object.variant === 'ceiling_light' || object.variant === 'lamp') return <CeilingLight color={color} enabled={enabled} />;
  if (object.variant === 'streetlight') return <Streetlight object={object} color={color} enabled={enabled} />;
  if (object.variant === 'campfire') return <Campfire object={object} color={color} enabled={enabled} />;
  if (object.variant === 'torch') return <Torch object={object} color={color} enabled={enabled} />;
  return <Lantern object={object} color={color} enabled={enabled} />;
}
