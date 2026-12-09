// Script para criar um GLB de teste mínimo
const { writeFileSync } = require('fs');

// GLB mínimo: um cubo simples
const glbHeader = Buffer.from('glTF'); // magic
const version = Buffer.alloc(4);
version.writeUInt32LE(2, 0);
const length = Buffer.alloc(4);
length.writeUInt32LE(0, 0);

// Chunk 0: JSON
const json = JSON.stringify({
  asset: { version: '2.0', generator: 'Forja de Mapas' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0 }],
  meshes: [{
    primitives: [{
      attributes: { POSITION: 0 },
      indices: 1,
      material: 0
    }]
  }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 8, type: 'VEC3', max: [1,1,1], min: [-1,-1,-1] },
    { bufferView: 1, componentType: 5123, count: 36, type: 'SCALAR' }
  ],
  bufferViews: [
    { buffer: 0, byteLength: 96, target: 34962 },
    { buffer: 0, byteOffset: 96, byteLength: 144, target: 34963 }
  ],
  buffers: [{ byteLength: 240 }],
  materials: [{ pbrMetallicRoughness: {} }]
});

const jsonBytes = Buffer.from(json, 'utf8');
const jsonPadded = Buffer.alloc(Math.ceil(jsonBytes.length / 4) * 4, 0x20);
jsonBytes.copy(jsonPadded);

// Chunk 1: BIN (cubo simples)
const positions = new Float32Array([
  -1,-1,-1, 1,-1,-1, 1,1,-1, -1,1,-1,
  -1,-1,1, 1,-1,1, 1,1,1, -1,1,1,
]);
const indices = new Uint16Array([
  0,1,2, 0,2,3, 4,5,6, 4,6,7, 0,4,5, 0,5,1,
  2,6,7, 2,7,3, 0,3,7, 0,7,4, 1,5,6, 1,6,2
]);
const binBuffer = Buffer.alloc(240);
positions.forEach((v, i) => binBuffer.writeFloatLE(v, i * 4));
for (let i = 0; i < indices.length; i++) {
  binBuffer.writeUInt16LE(indices[i], 96 + i * 2);
}

const chunk0Length = Buffer.alloc(4);
chunk0Length.writeUInt32LE(jsonPadded.length, 0);
const chunk0Type = Buffer.from('JSON');
const chunk1Length = Buffer.alloc(4);
chunk1Length.writeUInt32LE(binBuffer.length, 0);
const chunk1Type = Buffer.from('BIN\0');

const header = Buffer.concat([glbHeader, version, length]);
const chunk0 = Buffer.concat([chunk0Length, chunk0Type, jsonPadded]);
const chunk1 = Buffer.concat([chunk1Length, chunk1Type, binBuffer]);

// Atualizar tamanho total
const totalLength = header.length + chunk0.length + chunk1.length;
length.writeUInt32LE(totalLength, 0);

const glb = Buffer.concat([header, chunk0, chunk1]);
writeFileSync('./public/test-import-cube.glb', glb);
console.log('GLB de teste criado em public/test-import-cube.glb');
