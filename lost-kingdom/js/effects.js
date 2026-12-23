// effects.js — a atmosfera: luz, névoa, folhas, pirilampos e brilhos
// Um "clima" por nível
const CLIMAS = [
  { escuro: 'rgba(12, 30, 30, 0.22)', nevoa: 0.30, folhas: 26, pirilampos: 10 },
  { escuro: 'rgba(16, 18, 48, 0.42)', nevoa: 0.14, folhas: 8, pirilampos: 16 },
  { escuro: 'rgba(28, 8, 44, 0.48)', nevoa: 0.22, folhas: 10, pirilampos: 24 },
];

// Tela à parte onde se pinta a escuridão e se "abrem buracos" de luz
const sombraTela = document.createElement('canvas');
sombraTela.width = 400;
sombraTela.height = 250;
const sombraCtx = sombraTela.getContext('2d');

// A névoa é desenhada uma vez e depois desliza devagar
const nevoaTela = document.createElement('canvas');
nevoaTela.width = 400;
nevoaTela.height = 250;
(function criarNevoa() {
  const n = nevoaTela.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = 70 + acaso(i, 1) * 260, y = 50 + acaso(i, 2) * 150, raio = 25 + acaso(i, 3) * 25;
    const g = n.createRadialGradient(x, y, 0, x, y, raio);
    g.addColorStop(0, 'rgba(200, 225, 215, 0.22)');
    g.addColorStop(1, 'rgba(200, 225, 215, 0)');
    n.fillStyle = g;
    n.fillRect(x - raio, y - raio, raio * 2, raio * 2);
  }
})();

// Resto da divisão que nunca é negativo (para as partículas darem a volta)
function volta(valor, tamanho) {
  return ((valor % tamanho) + tamanho) % tamanho;
}

// Todas as fontes de luz visíveis: { x, y, raio, cor }
function luzes(tempo) {
  const pulso = Math.sin(tempo / 300) * 3;
  const lista = [{ x: jogador.x + 6, y: jogador.y + 6, raio: 70 }];
  for (const o of estado.objetos) {
    if (o.tipo === 'artefacto') lista.push({ x: o.x, y: o.y, raio: 44 + pulso, cor: '90, 230, 255' });
    else if (o.tipo === 'portal') {
      const aberto = !estado.objetos.some((a) => a.tipo === 'artefacto');
      if (aberto) lista.push({ x: o.x, y: o.y - 3, raio: 50 + pulso, cor: '180, 110, 255' });
    } else if (o.tipo === 'moeda' || o.tipo === 'chave') lista.push({ x: o.x, y: o.y, raio: 13, cor: '255, 200, 80' });
  }
  lista.push({ x: estado.npc.x, y: estado.npc.y - 14, raio: 34, cor: '255, 210, 140' });
  // cristais antigos em algumas colunas das ruínas
  for (const o of objetosAltos) {
    if (o.cristal) lista.push({ x: o.x + 8, y: o.y + 4, raio: 30 + pulso, cor: '120, 255, 200' });
  }
  return lista.filter((l) =>
    l.x - camara.x > -60 && l.x - camara.x < VISTA_LARGURA + 60 &&
    l.y - camara.y > -60 && l.y - camara.y < VISTA_ALTURA + 60);
}

function circuloDeLuz(c, x, y, raio, corCentro, corBorda) {
  const g = c.createRadialGradient(x, y, 0, x, y, raio);
  g.addColorStop(0, corCentro);
  g.addColorStop(1, corBorda);
  c.fillStyle = g;
  c.fillRect(x - raio, y - raio, raio * 2, raio * 2);
}

function desenharFolhas(clima, tempo) {
  const t = tempo / 1000;
  for (let i = 0; i < clima.folhas; i++) {
    const x = volta(acaso(i, 4) * 640 + t * (9 + acaso(i, 5) * 12) + Math.sin(t * 2 + i) * 9 - camara.x, 440) - 20;
    const y = volta(acaso(i, 6) * 400 + t * (12 + acaso(i, 7) * 10) - camara.y, 280) - 15;
    const deitada = Math.sin(t * 5 + i) > 0;
    pixel(ctx, Math.round(x), Math.round(y), deitada ? 3 : 2, deitada ? 1 : 2, ['#b7c25a', '#d99a3d', '#7fae46'][i % 3]);
  }
}

function desenharPirilampos(clima, tempo) {
  const t = tempo / 1000;
  ctx.globalCompositeOperation = 'lighter'; // soma luz em vez de tapar
  for (let i = 0; i < clima.pirilampos; i++) {
    const x = volta(acaso(i, 8) * 640 + Math.sin(t * 0.7 + i) * 22 - camara.x, 420) - 10;
    const y = volta(acaso(i, 9) * 480 + Math.cos(t * 0.5 + i * 2) * 16 - camara.y, 270) - 10;
    const brilho = 0.5 + Math.sin(t * 3 + i * 5) * 0.5;
    circuloDeLuz(ctx, x, y, 5, `rgba(210, 255, 130, ${0.5 * brilho})`, 'rgba(210, 255, 130, 0)');
    pixel(ctx, Math.round(x), Math.round(y), 1, 1, `rgba(245, 255, 190, ${brilho})`);
  }
  ctx.globalCompositeOperation = 'source-over';
}

// Chamada depois do mundo e antes dos textos
function desenharAtmosfera(tempo) {
  const clima = CLIMAS[estado.nivel];
  const fontes = luzes(tempo);

  // 1. névoa a deslizar
  ctx.globalAlpha = clima.nevoa;
  const nx = volta(tempo / 90 - camara.x * 0.4, 400), ny = volta(-camara.y * 0.4, 250);
  for (const dx of [-400, 0]) {
    for (const dy of [-250, 0]) ctx.drawImage(nevoaTela, Math.round(nx) + dx, Math.round(ny) + dy);
  }
  ctx.globalAlpha = 1;

  // 2. escuridão com buracos onde há luz
  sombraCtx.globalCompositeOperation = 'source-over';
  sombraCtx.clearRect(0, 0, 400, 250);
  sombraCtx.fillStyle = clima.escuro;
  sombraCtx.fillRect(0, 0, 400, 250);
  sombraCtx.globalCompositeOperation = 'destination-out';
  for (const l of fontes) circuloDeLuz(sombraCtx, l.x - camara.x, l.y - camara.y, l.raio, 'rgba(0,0,0,1)', 'rgba(0,0,0,0)');
  ctx.drawImage(sombraTela, 0, 0);

  // 3. brilhos coloridos
  ctx.globalCompositeOperation = 'lighter';
  for (const l of fontes) {
    if (l.cor) circuloDeLuz(ctx, l.x - camara.x, l.y - camara.y, l.raio, `rgba(${l.cor}, 0.28)`, `rgba(${l.cor}, 0)`);
  }
  ctx.globalCompositeOperation = 'source-over';

  desenharFolhas(clima, tempo);
  desenharPirilampos(clima, tempo);
}
