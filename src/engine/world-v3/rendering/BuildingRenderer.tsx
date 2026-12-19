import React, { Suspense } from 'react';
import { useGLTF } from '@react-three/drei';
import { RigidBody } from '@react-three/rapier';
import { ASSET_REGISTRY } from '../assets/AssetRegistry';
import { getStyleProfile } from '../architecture/ArchitecturalStyles';
import type { BuildingDefinition, FurniturePlacement } from '../schemas/BuildingDefinition.schema';

const GltfAsset: React.FC<{ placement: FurniturePlacement }> = ({ placement }) => {
  const meta = ASSET_REGISTRY[placement.assetId];
  if (!meta) return null;
  const { scene } = useGLTF(meta.file);
  return (
    <primitive
      object={scene.clone()}
      position={[placement.position.x, placement.position.y, placement.position.z]}
      rotation={[0, placement.rotationY, 0]}
      scale={placement.scale * meta.scale}
      castShadow
      receiveShadow
    />
  );
};

interface BuildingRendererProps {
  building: BuildingDefinition;
  hideRoof?: boolean;
}

export const BuildingRenderer: React.FC<BuildingRendererProps> = ({ building, hideRoof = false }) => {
  const style = getStyleProfile(building.style);
  const totalHeight = building.floors.filter((f) => f.floorIndex >= 0).reduce((acc, f) => acc + f.height, 0);

  return (
    <group
      name={`building-${building.id}`}
      position={[building.position.x, building.position.y, building.position.z]}
      rotation={[0, building.rotationY, 0]}
    >
      {/* Foundation */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, building.foundationHeight / 2, 0]} receiveShadow castShadow>
          <boxGeometry args={[building.footprint.width + 0.4, building.foundationHeight, building.footprint.depth + 0.4]} />
          <meshStandardMaterial color={style.trimColor} roughness={0.9} />
        </mesh>
      </RigidBody>

      {/* Floors, Rooms, Walls, Stairs & Furniture */}
      {building.floors.map((floor) => (
        <group key={floor.floorIndex} position={[0, building.foundationHeight + floor.elevationY, 0]}>
          {floor.rooms.map((room) => (
            <group key={room.id}>
              {/* Room Floor Slab */}
              <mesh position={[room.bounds.x, 0.05, room.bounds.z]} receiveShadow>
                <boxGeometry args={[room.bounds.width, 0.1, room.bounds.depth]} />
                <meshStandardMaterial color={style.trimColor} roughness={0.85} />
              </mesh>

              {/* Perimeter Walls */}
              {!hideRoof && (
                <>
                  <mesh position={[room.bounds.x, room.height / 2, room.bounds.z - room.bounds.depth / 2]} castShadow receiveShadow>
                    <boxGeometry args={[room.bounds.width, room.height, 0.22]} />
                    <meshStandardMaterial color={style.wallColor} roughness={0.88} />
                  </mesh>
                  <mesh position={[room.bounds.x, room.height / 2, room.bounds.z + room.bounds.depth / 2]} castShadow receiveShadow>
                    <boxGeometry args={[room.bounds.width, room.height, 0.22]} />
                    <meshStandardMaterial color={style.wallColor} roughness={0.88} />
                  </mesh>
                  <mesh position={[room.bounds.x - room.bounds.width / 2, room.height / 2, room.bounds.z]} castShadow receiveShadow>
                    <boxGeometry args={[0.22, room.height, room.bounds.depth]} />
                    <meshStandardMaterial color={style.wallColor} roughness={0.88} />
                  </mesh>
                  <mesh position={[room.bounds.x + room.bounds.width / 2, room.height / 2, room.bounds.z]} castShadow receiveShadow>
                    <boxGeometry args={[0.22, room.height, room.bounds.depth]} />
                    <meshStandardMaterial color={style.wallColor} roughness={0.88} />
                  </mesh>
                </>
              )}

              {/* Furniture */}
              <Suspense fallback={null}>
                {room.furniture.map((item) => (
                  <GltfAsset key={item.id} placement={item} />
                ))}
              </Suspense>
            </group>
          ))}

          {/* Stairs */}
          {floor.stairs.map((stair) => (
            <group key={stair.id} position={[stair.position.x, 0, stair.position.z]} rotation={[0, stair.rotationY, 0]}>
              {Array.from({ length: stair.steps }).map((_, sIdx) => {
                const stepH = stair.height / stair.steps;
                const stepD = stair.depth / stair.steps;
                return (
                  <mesh
                    key={sIdx}
                    position={[0, stepH * (sIdx + 0.5), -stair.depth / 2 + stepD * (sIdx + 0.5)]}
                    castShadow
                    receiveShadow
                  >
                    <boxGeometry args={[stair.width, stepH, stepD]} />
                    <meshStandardMaterial color={style.trimColor} roughness={0.85} />
                  </mesh>
                );
              })}
            </group>
          ))}
        </group>
      ))}

      {/* Roof */}
      {!hideRoof && (
        <mesh
          position={[0, building.foundationHeight + totalHeight + 1.6, 0]}
          rotation={[0, Math.PI / 4, 0]}
          castShadow
        >
          <coneGeometry args={[Math.max(building.footprint.width, building.footprint.depth) * 0.72, 3.2, 4]} />
          <meshStandardMaterial color={style.roofColor} roughness={0.85} />
        </mesh>
      )}

      {/* Chimney */}
      {building.hasChimney && !hideRoof && (
        <mesh
          position={[building.footprint.width * 0.3, building.foundationHeight + totalHeight + 1.8, -building.footprint.depth * 0.25]}
          castShadow
        >
          <boxGeometry args={[1.0, 3.6, 1.0]} />
          <meshStandardMaterial color="#4a4642" roughness={0.95} />
        </mesh>
      )}

      {/* Bell Tower */}
      {building.hasBellTower && !hideRoof && (
        <group position={[0, building.foundationHeight + totalHeight, -building.footprint.depth * 0.35]}>
          <mesh position={[0, 3.0, 0]} castShadow>
            <boxGeometry args={[3.2, 6.0, 3.2]} />
            <meshStandardMaterial color={style.wallColor} roughness={0.88} />
          </mesh>
          <mesh position={[0, 7.5, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[2.6, 3.4, 4]} />
            <meshStandardMaterial color={style.roofColor} roughness={0.85} />
          </mesh>
        </group>
      )}

      {/* Exterior Props */}
      <Suspense fallback={null}>
        {building.exteriorProps.map((prop) => (
          <GltfAsset key={prop.id} placement={prop} />
        ))}
      </Suspense>
    </group>
  );
};
