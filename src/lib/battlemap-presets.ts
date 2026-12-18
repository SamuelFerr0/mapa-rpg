export type BattlemapPresetId = 'city' | 'lab' | 'police' | 'mansion';

export interface BattlemapPreset {
  id: BattlemapPresetId;
  label: string;
  subtitle: string;
}

export const BATTLEMAP_PRESETS: BattlemapPreset[] = [
  { id: 'city', label: 'Rua em Quarentena', subtitle: 'Asfalto, viaturas e bloqueio urbano' },
  { id: 'lab', label: 'Laboratório Bio-Tech', subtitle: '4 salas, contenção e servidores' },
  { id: 'police', label: 'Delegacia / Agência', subtitle: 'Salão de detetives e interrogatório' },
  { id: 'mansion', label: 'Mansão Ocultista', subtitle: 'Biblioteca, lareira e câmara secreta' },
];

function drawTacticalGrid(ctx: CanvasRenderingContext2D, size: number, step = 64, alpha = 0.12) {
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.lineWidth = 1;
  for (let p = 0; p <= size; p += step) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
}

function drawRoomBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  floorFill: string,
  wallColor = '#141218',
) {
  ctx.fillStyle = floorFill;
  ctx.fillRect(x, y, w, h);
  // Sombra interna suave junto às paredes (ambient occlusion 2D estilo Dungeondraft)
  ctx.strokeStyle = 'rgba(0,0,0,0.42)';
  ctx.lineWidth = 14;
  ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
  // Parede grossa arquitetônica em corte
  ctx.strokeStyle = wallColor;
  ctx.lineWidth = 14;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 6, y - 6, w + 12, h + 12);
}

export function buildPresetBattlemapDataUrl(preset: BattlemapPresetId): string {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  if (preset === 'city') {
    // Calçadas de concreto
    ctx.fillStyle = '#535a63';
    ctx.fillRect(0, 0, S, S);
    // Avenida vertical e travessa horizontal de asfalto escuro
    ctx.fillStyle = '#262b33';
    ctx.fillRect(332, 0, 360, S);
    ctx.fillRect(0, 362, S, 260);

    // Meio-fio
    ctx.strokeStyle = '#7b838e';
    ctx.lineWidth = 8;
    ctx.strokeRect(-10, -10, 342, 372);
    ctx.strokeRect(692, -10, 342, 372);
    ctx.strokeRect(-10, 622, 342, 412);
    ctx.strokeRect(692, 622, 342, 412);

    // Faixas amarelas tracejadas e faixas de pedestres
    ctx.fillStyle = '#d8a62a';
    for (const y of [40, 130, 220, 720, 810, 900]) {
      ctx.fillRect(506, y, 12, 56);
    }
    ctx.fillStyle = '#dce3ec';
    for (let x = 356; x <= 650; x += 42) {
      ctx.fillRect(x, 296, 24, 52);
      ctx.fillRect(x, 638, 24, 52);
    }

    // Telhados/plantas dos 4 edifícios nas esquinas
    drawRoomBox(ctx, 24, 24, 276, 304, '#364654', '#161b22');
    drawRoomBox(ctx, 724, 24, 276, 304, '#384d42', '#161b22');
    drawRoomBox(ctx, 24, 656, 276, 344, '#4d3b37', '#161b22');
    drawRoomBox(ctx, 724, 656, 276, 344, '#42464f', '#161b22');

    // Viaturas e carros vistos de cima
    const drawTopCar = (cx: number, cy: number, angle: number, color: string, police = false) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(-30, -58, 66, 122);
      ctx.fillStyle = color;
      ctx.fillRect(-28, -56, 56, 112);
      if (police) {
        ctx.fillStyle = '#e5ebf2';
        ctx.fillRect(-28, -24, 56, 48);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(-20, -4, 18, 8);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(2, -4, 18, 8);
      }
      ctx.fillStyle = '#18222d';
      ctx.fillRect(-22, -32, 44, 22);
      ctx.fillRect(-22, 16, 44, 18);
      ctx.restore();
    };
    drawTopCar(450, 445, 0.35, '#1c222b', true);
    drawTopCar(575, 220, -0.18, '#1c222b', true);
    drawTopCar(585, 790, 0.05, '#4c6278', false);
    drawTopCar(185, 495, 1.58, '#6e3232', false);

    // Halos quentes de postes urbanos
    for (const [lx, ly] of [[322, 180], [698, 180], [322, 760], [698, 760]]) {
      const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, 110);
      g.addColorStop(0, 'rgba(255, 214, 140, 0.42)');
      g.addColorStop(1, 'rgba(255, 214, 140, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, 110, 0, Math.PI * 2);
      ctx.fill();
    }
    drawTacticalGrid(ctx, S, 64, 0.1);
  } else if (preset === 'lab') {
    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, S, S);

    // 4 salas conectadas do complexo laboratorial
    drawRoomBox(ctx, 272, 180, 480, 440, '#4f5f6b', '#121820'); // Lab Central
    drawRoomBox(ctx, 352, 620, 320, 240, '#43505a', '#121820'); // Descontaminação
    drawRoomBox(ctx, 56, 220, 216, 360, '#3d4954', '#121820');  // Servidores
    drawRoomBox(ctx, 752, 220, 216, 360, '#4b5a63', '#121820'); // Ala Médica

    drawTacticalGrid(ctx, S, 48, 0.13);

    // Passagens de portas abertas
    ctx.fillStyle = '#5c6d7a';
    ctx.fillRect(480, 610, 64, 22);
    ctx.fillRect(262, 368, 22, 64);
    ctx.fillRect(742, 368, 22, 64);
    ctx.fillRect(480, 850, 64, 20);

    // 4 tanques criogênicos ciano brilhantes no norte
    for (const cx of [345, 455, 565, 675]) {
      const glow = ctx.createRadialGradient(cx, 242, 6, cx, 242, 52);
      glow.addColorStop(0, 'rgba(56, 235, 192, 0.9)');
      glow.addColorStop(0.55, 'rgba(42, 180, 165, 0.4)');
      glow.addColorStop(1, 'rgba(42, 180, 165, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, 242, 52, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#d1fae5';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, 242, 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ilhas de bancadas científicas e banquetas
    for (const bx of [340, 560]) {
      ctx.fillStyle = '#263038';
      ctx.fillRect(bx, 360, 128, 62);
      ctx.strokeStyle = '#8fa3b0';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, 360, 128, 62);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(bx + 18, 376, 28, 18);
    }

    // Racks de servidor a oeste e macas médicas a leste
    ctx.fillStyle = '#1b2229';
    for (const ry of [246, 306, 366, 426]) {
      ctx.fillRect(76, ry, 54, 44);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(124, ry + 10, 4, 24);
      ctx.fillStyle = '#1b2229';
    }
    for (const my of [260, 365, 470]) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(828, my, 112, 54);
      ctx.strokeStyle = '#475569';
      ctx.strokeRect(828, my, 112, 54);
    }
  } else if (preset === 'police') {
    ctx.fillStyle = '#0c0b0f';
    ctx.fillRect(0, 0, S, S);

    drawRoomBox(ctx, 250, 140, 540, 490, '#6b533e', '#171312'); // Salão de Detetives
    drawRoomBox(ctx, 250, 630, 540, 230, '#5a6068', '#171312'); // Recepção
    drawRoomBox(ctx, 64, 190, 186, 380, '#4c525a', '#171312');  // Interrogatório

    drawTacticalGrid(ctx, S, 52, 0.11);

    // 6 mesas de investigação alinhadas
    for (const [dx, dy] of [[310, 230], [560, 230], [310, 390], [560, 390]]) {
      ctx.fillStyle = '#452e1e';
      ctx.fillRect(dx, dy, 130, 66);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(dx + 22, dy + 16, 34, 24);
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(dx + 74, dy + 14, 36, 12);
    }
    // Balcão da recepção
    ctx.fillStyle = '#3d281a';
    ctx.fillRect(300, 680, 320, 44);
    // Mesa de interrogatório
    ctx.fillStyle = '#374151';
    ctx.fillRect(112, 336, 90, 90);
  } else {
    // mansion
    ctx.fillStyle = '#0a0709';
    ctx.fillRect(0, 0, S, S);

    drawRoomBox(ctx, 260, 200, 500, 480, '#5a3f2b', '#171010');
    drawRoomBox(ctx, 64, 230, 196, 420, '#4c3524', '#171010');
    drawRoomBox(ctx, 350, 48, 320, 152, '#47454a', '#171010');

    // Tapete persa bordô central
    ctx.fillStyle = '#6b2028';
    ctx.fillRect(370, 310, 280, 240);
    ctx.strokeStyle = '#d4a359';
    ctx.lineWidth = 4;
    ctx.strokeRect(384, 324, 252, 212);

    // Símbolo ritualístico arcano na câmara norte
    ctx.strokeStyle = 'rgba(232, 121, 65, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(510, 124, 48, 0, Math.PI * 2);
    ctx.stroke();

    // Estantes forrando paredes
    ctx.fillStyle = '#332015';
    ctx.fillRect(76, 244, 34, 390);
    ctx.fillRect(274, 214, 200, 32);

    drawTacticalGrid(ctx, S, 52, 0.1);
  }

  return canvas.toDataURL('image/jpeg', 0.88);
}
