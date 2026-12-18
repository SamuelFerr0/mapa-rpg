import { describe, expect, it } from 'vitest';
import {
  computeCameraGroundBasis,
  computeRelativeMoveVector,
  DEFAULT_CAMERA_GROUND_BASIS,
  smoothAngleLerp,
} from './camera-movement';

describe('camera-movement', () => {
  it('alinha forward e right com a orientação da câmera em diferentes ângulos cardinais', () => {
    // Olhando para Norte (-Z)
    const north = computeCameraGroundBasis({ x: 0, y: -0.4, z: -1 });
    expect(north.forward.x).toBeCloseTo(0, 5);
    expect(north.forward.z).toBeCloseTo(-1, 5);
    expect(north.right.x).toBeCloseTo(1, 5);
    expect(north.right.z).toBeCloseTo(0, 5);

    // Olhando para Leste (+X)
    const east = computeCameraGroundBasis({ x: 1, y: -0.5, z: 0 });
    expect(east.forward.x).toBeCloseTo(1, 5);
    expect(east.forward.z).toBeCloseTo(0, 5);
    expect(east.right.x).toBeCloseTo(0, 5);
    expect(east.right.z).toBeCloseTo(1, 5);

    // Olhando para Sul (+Z)
    const south = computeCameraGroundBasis({ x: 0, y: -0.5, z: 1 });
    expect(south.forward.x).toBeCloseTo(0, 5);
    expect(south.forward.z).toBeCloseTo(1, 5);
    expect(south.right.x).toBeCloseTo(-1, 5);
    expect(south.right.z).toBeCloseTo(0, 5);

    // Olhando para Oeste (-X)
    const west = computeCameraGroundBasis({ x: -1, y: -0.5, z: 0 });
    expect(west.forward.x).toBeCloseTo(-1, 5);
    expect(west.forward.z).toBeCloseTo(0, 5);
    expect(west.right.x).toBeCloseTo(0, 5);
    expect(west.right.z).toBeCloseTo(-1, 5);
  });

  it('mantém alinhamento correto na câmera isométrica padrão 3/4 e em ângulos arbitrários', () => {
    const moveUp = computeRelativeMoveVector({ forward: 1, right: 0 }, DEFAULT_CAMERA_GROUND_BASIS, 1);
    expect(moveUp.dx).toBeLessThan(0);
    expect(moveUp.dz).toBeLessThan(0);
    expect(moveUp.magnitude).toBeCloseTo(1, 5);

    const moveRight = computeRelativeMoveVector({ forward: 0, right: 1 }, DEFAULT_CAMERA_GROUND_BASIS, 1);
    // Produto escalar entre forward e right deve ser zero (ortogonal)
    const dot = moveUp.dx * moveRight.dx + moveUp.dz * moveRight.dz;
    expect(dot).toBeCloseTo(0, 5);
    // Produto vetorial (forward × right) no plano XZ: fx*rz - fz*rx = +1 (horário para direita da tela)
    const crossY = moveUp.dx * moveRight.dz - moveUp.dz * moveRight.dx;
    expect(crossY).toBeCloseTo(1, 5);
  });

  it('usa cameraUp e fallbackAzimuth quando a câmera está em visão vertical (top-down)', () => {
    const topDown = computeCameraGroundBasis({ x: 0, y: -1, z: 0 }, { x: 0.6, y: 0.01, z: -0.8 });
    expect(topDown.forward.x).toBeCloseTo(0.6, 5);
    expect(topDown.forward.z).toBeCloseTo(-0.8, 5);

    const degenerate = computeCameraGroundBasis({ x: 0, y: -1, z: 0 }, { x: 0, y: 1, z: 0 }, Math.PI / 2);
    expect(degenerate.forward.x).toBeCloseTo(1, 5);
    expect(degenerate.forward.z).toBeCloseTo(0, 5);
  });

  it('normaliza movimentação diagonal para manter velocidade idêntica às direções cardeais', () => {
    const basis = computeCameraGroundBasis({ x: 1, y: -0.3, z: -1 });
    const speed = 1.5;

    const cardinal = computeRelativeMoveVector({ forward: 1, right: 0 }, basis, speed);
    const diagNE = computeRelativeMoveVector({ forward: 1, right: 1 }, basis, speed);
    const diagNW = computeRelativeMoveVector({ forward: 1, right: -1 }, basis, speed);
    const diagSE = computeRelativeMoveVector({ forward: -1, right: 1 }, basis, speed);
    const diagSW = computeRelativeMoveVector({ forward: -1, right: -1 }, basis, speed);

    expect(cardinal.magnitude).toBeCloseTo(speed, 6);
    expect(diagNE.magnitude).toBeCloseTo(speed, 6);
    expect(diagNW.magnitude).toBeCloseTo(speed, 6);
    expect(diagSE.magnitude).toBeCloseTo(speed, 6);
    expect(diagSW.magnitude).toBeCloseTo(speed, 6);
  });

  it('retorna deslocamento zero e rotationY nulo quando teclas opostas se anulam', () => {
    const res = computeRelativeMoveVector({ forward: 0, right: 0 }, DEFAULT_CAMERA_GROUND_BASIS, 1);
    expect(res).toEqual({ dx: 0, dz: 0, rotationY: null, magnitude: 0 });
  });

  it('alinha rotationY com o vetor de deslocamento e interpola pelo menor arco angular', () => {
    const basis = computeCameraGroundBasis({ x: 0, y: -0.5, z: -1 });
    const moveRight = computeRelativeMoveVector({ forward: 0, right: 1 }, basis, 2);
    expect(moveRight.rotationY).toBeCloseTo(Math.PI / 2, 5);

    const moveBack = computeRelativeMoveVector({ forward: -1, right: 0 }, basis, 2);
    expect(moveBack.rotationY).toBeCloseTo(0, 5);

    // Cruzando a fronteira +PI / -PI pelo menor arco
    const lerped = smoothAngleLerp(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
    expect(Math.abs(lerped)).toBeCloseTo(Math.PI, 4);
  });
});
