import React, { Suspense, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { ASSET_REGISTRY } from '../assets/AssetRegistry';
import { getStyleProfile } from '../architecture/ArchitecturalStyles';
import type { BuildingDefinition, FurniturePlacement } from '../schemas/BuildingDefinition.schema';
import { getPBRMaterial } from './PBRMaterialLibrary';

const GltfAsset: React.FC<{ placement: FurniturePlacement }> = ({ placement }) => {
  const meta = ASSET_REGISTRY[placement.assetId];
  if (!meta) return null;
  const { scene } = useGLTF(meta.file);
  const cloned = useMemo(() => scene.clone(), [scene]);
  return (
    <primitive
      object={cloned}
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
  isNightOrDusk?: boolean;
}

function getStyleTextures(styleId: string) {
  switch (styleId) {
    case 'gothic':
    case 'castle':
      return {
        wall: 'stone_wall_1k',
        roof: 'roof_tiles_14',
        floor: 'cobblestone_floor_04',
        trim: 'wood_planks',
        flatRoof: styleId === 'castle',
      };
    case 'modern':
    case 'urban':
      return {
        wall: 'beige_wall_001',
        roof: 'stone_wall_1k',
        floor: 'old_wooden_floor_03',
        trim: 'stone_wall_1k',
        flatRoof: true,
      };
    case 'industrial':
    case 'scifi':
      return {
        wall: 'plastered_wall',
        roof: 'stone_wall_1k',
        floor: 'modern_lab_floor',
        trim: 'stone_wall_1k',
        flatRoof: true,
      };
    case 'abandoned':
      return {
        wall: 'medieval_red_brick',
        roof: 'roof_tiles_14',
        floor: 'old_wooden_floor_03',
        trim: 'wood_planks',
        flatRoof: false,
      };
    case 'medieval':
    case 'rural':
    case 'fantasy':
    default:
      return {
        wall: 'plastered_wall',
        roof: 'roof_tiles_14',
        floor: 'old_wooden_floor_03',
        trim: 'wood_planks',
        flatRoof: false,
      };
  }
}

export const BuildingRenderer: React.FC<BuildingRendererProps> = ({
  building,
  hideRoof = false,
  isNightOrDusk = false,
}) => {
  const style = getStyleProfile(building.style);
  const texIds = getStyleTextures(building.style);
  const totalHeight = building.floors.filter((f) => f.floorIndex >= 0).reduce((acc, f) => acc + f.height, 0);

  const wallMat = useMemo(
    () => getPBRMaterial(texIds.wall, { repeatX: 2, repeatY: 1.5, color: style.wallColor, roughness: 0.88 }),
    [texIds.wall, style.wallColor],
  );
  const roofMat = useMemo(
    () => getPBRMaterial(texIds.roof, { repeatX: 3, repeatY: 2, color: style.roofColor, roughness: 0.82 }),
    [texIds.roof, style.roofColor],
  );
  const floorMat = useMemo(
    () => getPBRMaterial(texIds.floor, { repeatX: 2, repeatY: 2, color: '#ffffff', roughness: 0.85 }),
    [texIds.floor],
  );
  const trimMat = useMemo(
    () => getPBRMaterial(texIds.trim, { repeatX: 1, repeatY: 2, color: style.trimColor, roughness: 0.82 }),
    [texIds.trim, style.trimColor],
  );

  const windowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isNightOrDusk ? '#ffd28a' : '#8cb4cc',
        emissive: isNightOrDusk ? '#ff9d3b' : '#1b2c38',
        emissiveIntensity: isNightOrDusk ? 1.15 : 0.2,
        roughness: 0.15,
        metalness: 0.6,
      }),
    [isNightOrDusk],
  );

  const doorMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#4a2e1b',
        roughness: 0.78,
        metalness: 0.08,
      }),
    [],
  );

  const fpW = building.footprint.width;
  const fpD = building.footprint.depth;
  const roofBaseY = building.foundationHeight + totalHeight;
  const roofPitchHeight = Math.min(3.2, Math.max(1.6, fpW * 0.28));
  const roofSlopeLen = Math.hypot(fpW * 0.5 + 0.5, roofPitchHeight);
  const roofAngle = Math.atan2(roofPitchHeight, fpW * 0.5 + 0.5);

  return (
    <group
      name={`building-${building.id}`}
      position={[building.position.x, building.position.y, building.position.z]}
      rotation={[0, building.rotationY, 0]}
    >
      {/* Foundation */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, (building.foundationHeight - 1.2) / 2, 0]} material={trimMat} receiveShadow castShadow>
          <boxGeometry args={[fpW + 0.5, building.foundationHeight + 1.2, fpD + 0.5]} />
        </mesh>
      </RigidBody>

      {/* Floors, Rooms, Walls, Doors, Windows, Stairs & Furniture */}
      {building.floors.map((floor) => (
        <group key={floor.floorIndex} position={[0, building.foundationHeight + floor.elevationY, 0]}>
          {floor.rooms.map((room, rIdx) => {
            const rw = room.bounds.width;
            const rd = room.bounds.depth;
            const rh = hideRoof ? 1.15 : room.height;
            const rx = room.bounds.x;
            const rz = room.bounds.z;
            const isGroundFront = floor.floorIndex === 0 && rIdx === 0;

            return (
              <group key={room.id}>
                {/* Room Floor Slab */}
                <mesh position={[rx, 0.05, rz]} material={floorMat} receiveShadow>
                  <boxGeometry args={[rw, 0.1, rd]} />
                </mesh>

                {/* Perimeter Walls (cutaway height when hideRoof is active) */}
                <mesh position={[rx, rh / 2, rz - rd / 2]} material={wallMat} castShadow receiveShadow>
                  <boxGeometry args={[rw, rh, 0.22]} />
                </mesh>
                <mesh position={[rx, rh / 2, rz + rd / 2]} material={wallMat} castShadow receiveShadow>
                  <boxGeometry args={[rw, rh, 0.22]} />
                </mesh>
                <mesh position={[rx - rw / 2, rh / 2, rz]} material={wallMat} castShadow receiveShadow>
                  <boxGeometry args={[0.22, rh, rd]} />
                </mesh>
                <mesh position={[rx + rw / 2, rh / 2, rz]} material={wallMat} castShadow receiveShadow>
                  <boxGeometry args={[0.22, rh, rd]} />
                </mesh>

                {/* Corner Pilasters / Timber Beams */}
                {!hideRoof && (
                  <>
                    {[
                      [rx - rw / 2, rz - rd / 2],
                      [rx + rw / 2, rz - rd / 2],
                      [rx - rw / 2, rz + rd / 2],
                      [rx + rw / 2, rz + rd / 2],
                    ].map(([cx, cz], cIdx) => (
                      <mesh key={cIdx} position={[cx, rh / 2, cz]} material={trimMat} castShadow>
                        <boxGeometry args={[0.3, rh + 0.05, 0.3]} />
                      </mesh>
                    ))}
                  </>
                )}

                {/* Front Door with Frame & Threshold */}
                {!hideRoof && isGroundFront && (
                  <group position={[rx, 0, rz + rd / 2 + 0.12]}>
                    {/* Door Frame */}
                    <mesh position={[-0.62, 1.1, 0]} material={trimMat} castShadow>
                      <boxGeometry args={[0.14, 2.2, 0.14]} />
                    </mesh>
                    <mesh position={[0.62, 1.1, 0]} material={trimMat} castShadow>
                      <boxGeometry args={[0.14, 2.2, 0.14]} />
                    </mesh>
                    <mesh position={[0, 2.22, 0]} material={trimMat} castShadow>
                      <boxGeometry args={[1.38, 0.16, 0.18]} />
                    </mesh>
                    {/* Door Leaf */}
                    <mesh position={[0, 1.08, -0.02]} material={doorMat} castShadow>
                      <boxGeometry args={[1.1, 2.12, 0.08]} />
                    </mesh>
                    {/* Door Step */}
                    <mesh position={[0, 0.08, 0.32]} material={trimMat} receiveShadow>
                      <boxGeometry args={[1.5, 0.16, 0.6]} />
                    </mesh>
                  </group>
                )}

                {/* Windows on Front/Back & Side Walls */}
                {!hideRoof && rw >= 3.2 && (
                  <>
                    {/* Front/Back Windows */}
                    {[-rw * 0.28, rw * 0.28].map((wx, wIdx) => {
                      if (isGroundFront && Math.abs(wx) < 1.1) return null;
                      return (
                        <group key={`fb-${wIdx}`} position={[rx + wx, rh * 0.55, rz + rd / 2 + 0.12]}>
                          <mesh material={trimMat} castShadow>
                            <boxGeometry args={[0.96, 1.08, 0.1]} />
                          </mesh>
                          <mesh position={[0, 0, 0.02]} material={windowMat}>
                            <boxGeometry args={[0.78, 0.88, 0.08]} />
                          </mesh>
                        </group>
                      );
                    })}
                  </>
                )}

                {!hideRoof && rd >= 3.5 && (
                  <>
                    {/* Side Windows */}
                    {[-1, 1].map((sideSign) => (
                      <group
                        key={`side-${sideSign}`}
                        position={[rx + sideSign * (rw / 2 + 0.12), rh * 0.55, rz]}
                        rotation={[0, Math.PI / 2, 0]}
                      >
                        <mesh material={trimMat} castShadow>
                          <boxGeometry args={[0.96, 1.08, 0.1]} />
                        </mesh>
                        <mesh position={[0, 0, 0.02]} material={windowMat}>
                          <boxGeometry args={[0.78, 0.88, 0.08]} />
                        </mesh>
                      </group>
                    ))}
                  </>
                )}

                {/* Furniture */}
                <Suspense fallback={null}>
                  {room.furniture.map((item) => (
                    <GltfAsset key={item.id} placement={item} />
                  ))}
                </Suspense>
              </group>
            );
          })}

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
                    material={trimMat}
                    castShadow
                    receiveShadow
                  >
                    <boxGeometry args={[stair.width, stepH, stepD]} />
                  </mesh>
                );
              })}
            </group>
          ))}
        </group>
      ))}

      {/* Roof: Flat Parapet (Modern/Castle/SciFi) OR Pitched Gable Roof (Medieval/Rural/Gothic) */}
      {!hideRoof &&
        (texIds.flatRoof ? (
          <group position={[0, roofBaseY, 0]}>
            <mesh position={[0, 0.12, 0]} material={roofMat} castShadow receiveShadow>
              <boxGeometry args={[fpW + 0.4, 0.24, fpD + 0.4]} />
            </mesh>
            {/* Parapet rim */}
            <mesh position={[0, 0.45, -fpD / 2 - 0.1]} material={trimMat} castShadow>
              <boxGeometry args={[fpW + 0.4, 0.5, 0.2]} />
            </mesh>
            <mesh position={[0, 0.45, fpD / 2 + 0.1]} material={trimMat} castShadow>
              <boxGeometry args={[fpW + 0.4, 0.5, 0.2]} />
            </mesh>
          </group>
        ) : (
          <group position={[0, roofBaseY, 0]}>
            {/* Left & Right Pitched Roof Slopes */}
            <mesh
              position={[-(fpW * 0.25 + 0.12), roofPitchHeight * 0.5, 0]}
              rotation={[0, 0, roofAngle]}
              material={roofMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[roofSlopeLen, 0.18, fpD + 0.9]} />
            </mesh>
            <mesh
              position={[fpW * 0.25 + 0.12, roofPitchHeight * 0.5, 0]}
              rotation={[0, 0, -roofAngle]}
              material={roofMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[roofSlopeLen, 0.18, fpD + 0.9]} />
            </mesh>
            {/* Ridge Beam */}
            <mesh position={[0, roofPitchHeight + 0.04, 0]} material={trimMat} castShadow>
              <boxGeometry args={[0.24, 0.22, fpD + 1.0]} />
            </mesh>
          </group>
        ))}

      {/* Covered Front Porch */}
      {building.hasPorch && !hideRoof && (
        <group position={[0, building.foundationHeight, fpD * 0.5 + 1.0]}>
          <mesh position={[-fpW * 0.28, 1.1, 0.8]} material={trimMat} castShadow>
            <boxGeometry args={[0.16, 2.2, 0.16]} />
          </mesh>
          <mesh position={[fpW * 0.28, 1.1, 0.8]} material={trimMat} castShadow>
            <boxGeometry args={[0.16, 2.2, 0.16]} />
          </mesh>
          <mesh position={[0, 2.25, 0.4]} rotation={[0.2, 0, 0]} material={roofMat} castShadow>
            <boxGeometry args={[fpW * 0.68, 0.12, 2.0]} />
          </mesh>
        </group>
      )}

      {/* Hanging Sign (Tavern / Smithy) */}
      {building.hasSign && (
        <group position={[fpW * 0.35, building.foundationHeight + 2.4, fpD * 0.5 + 0.5]}>
          <mesh position={[0, 0, 0.25]} material={trimMat} castShadow>
            <boxGeometry args={[0.1, 0.1, 0.8]} />
          </mesh>
          <mesh position={[0, -0.32, 0.55]} material={doorMat} castShadow>
            <boxGeometry args={[0.08, 0.5, 0.7]} />
          </mesh>
        </group>
      )}

      {/* Half-Timber Corner & Mid Beams */}
      {building.hasHalfTimber && (
        <group position={[0, building.foundationHeight, 0]}>
          {[-fpW * 0.5, fpW * 0.5].map((bx, i) =>
            [-fpD * 0.5, fpD * 0.5].map((bz, j) => (
              <mesh key={`beam-${i}-${j}`} position={[bx, totalHeight * 0.5, bz]} material={trimMat} castShadow>
                <boxGeometry args={[0.18, totalHeight, 0.18]} />
              </mesh>
            )),
          )}
        </group>
      )}

      {/* L-Shape Side Annex */}
      {building.annex && (
        <group
          position={[
            (building.annex.side === 'east' ? 1 : -1) * (fpW * 0.5 + building.annex.width * 0.5 - 0.1),
            building.foundationHeight,
            0,
          ]}
        >
          <mesh position={[0, 1.4, 0]} material={wallMat} castShadow receiveShadow>
            <boxGeometry args={[building.annex.width, 2.8, building.annex.depth]} />
          </mesh>
          {!hideRoof && (
            <mesh position={[0, 2.95, 0]} rotation={[0, 0, building.annex.side === 'east' ? -0.25 : 0.25]} material={roofMat} castShadow>
              <boxGeometry args={[building.annex.width + 0.5, 0.15, building.annex.depth + 0.5]} />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
};
