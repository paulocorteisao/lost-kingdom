// map.js — o mapa em tiles e o desenho do cenário
// Cada letra é um tile de 16x16 píxeis. Edita o texto para mudar o mundo!
//   .  relva        p  caminho        f  flores        s  chão de pedra
//   T  árvore       r  rocha          #  muro          c  coluna        w  água
const TILE = 16;
const COLUNAS = 40;
const LINHAS = 30;
const SOLIDOS = 'Tr#cwD'; // tiles que não se atravessam

let MAPA = []; // o mapa do nível atual (uma lista de linhas de texto)

// Fora do mapa também conta como sólido
function eSolido(coluna, linha) {
  if (coluna < 0 || linha < 0 || coluna >= COLUNAS || linha >= LINHAS) return true;
  return SOLIDOS.includes(MAPA[linha][coluna]);
}

// Desenha um retângulo de cor: é a base de todo o pixel art do jogo
function pixel(ctx, x, y, largura, altura, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(x, y, largura, altura);
}

// Números "aleatórios" que se repetem: o cenário fica sempre igual
let semente = 1;
function aleatorio() {
  semente = (semente * 16807) % 2147483647;
  return semente / 2147483647;
}
function salpicos(ctx, cores, quantidade) {
  for (let i = 0; i < quantidade; i++) {
    pixel(
      ctx,
      (aleatorio() * 15) | 0,
      (aleatorio() * 15) | 0,
      1,
      1 + ((aleatorio() * 2) | 0),
      cores[(aleatorio() * cores.length) | 0],
    );
  }
}

function desenharTile(ctx, tipo, coluna, linha) {
  semente = 1 + coluna * 7919 + linha * 104729;
  aleatorio();
  aleatorio();
  if (tipo === 'p') {
    pixel(ctx, 0, 0, TILE, TILE, '#9a7a4e');
    salpicos(ctx, ['#ab8c5c', '#836540', '#b89b6b'], 16);
    return;
  }
  if (tipo === 's' || tipo === '#' || tipo === 'c') {
    pixel(ctx, 0, 0, TILE, TILE, '#77786e');
    pixel(ctx, 0, 7, TILE, 1, '#5d5e56');
    pixel(ctx, 0, 15, TILE, 1, '#5d5e56');
    pixel(ctx, linha % 2 ? 4 : 11, 0, 1, 7, '#5d5e56');
    pixel(ctx, linha % 2 ? 11 : 4, 8, 1, 7, '#5d5e56');
    salpicos(ctx, ['#85867b', '#6b6c63'], 8);
    if (aleatorio() < 0.3) salpicos(ctx, ['#56763c', '#4a6a34'], 7);
  } else desenharRelva(ctx);
  if (tipo === 'f') {
    for (let i = 0; i < 4; i++) {
      const a = 2 + ((aleatorio() * 11) | 0),
        b = 2 + ((aleatorio() * 11) | 0);
      pixel(ctx, a, b, 3, 1, i % 2 ? '#e8d9a0' : '#d98aa0');
      pixel(ctx, a + 1, b - 1, 1, 3, i % 2 ? '#e8d9a0' : '#d98aa0');
      pixel(ctx, a + 1, b, 1, 1, '#f4b63c');
    }
  }
  if (tipo === 'r') {
    pixel(ctx, 3, 6, 11, 8, '#55564f');
    pixel(ctx, 4, 4, 8, 9, '#82837a');
    pixel(ctx, 5, 5, 4, 2, '#a3a498');
    pixel(ctx, 4, 12, 9, 2, '#64655c');
  }
  if (tipo === 'T') {
    pixel(ctx, 3, 12, 11, 3, '#35552b');
    pixel(ctx, 7, 9, 3, 6, '#5a3d25');
    pixel(ctx, 3, 2, 10, 10, '#24492a');
    pixel(ctx, 1, 4, 14, 6, '#24492a');
    pixel(ctx, 4, 2, 8, 8, '#316033');
    pixel(ctx, 2, 5, 11, 4, '#316033');
    pixel(ctx, 5, 3, 4, 3, '#47803d');
    salpicos(ctx, ['#47803d', '#1d3b22'], 7);
  }
  if (tipo === '#') {
    pixel(ctx, 0, 0, TILE, TILE, '#8c8d80');
    pixel(ctx, 0, 0, TILE, 2, '#b1b2a3');
    pixel(ctx, 0, 8, TILE, 1, '#4d4e47');
    pixel(ctx, 0, 14, TILE, 2, '#44453f');
    pixel(ctx, 7, 2, 1, 6, '#4d4e47');
    pixel(ctx, 3, 9, 1, 5, '#4d4e47');
    pixel(ctx, 12, 9, 1, 5, '#4d4e47');
    salpicos(ctx, ['#56763c', '#6f9148'], 10);
  }
  if (tipo === 'c') {
    pixel(ctx, 3, 13, 11, 3, '#54554e');
    pixel(ctx, 4, 2, 8, 12, '#9c9d90');
    pixel(ctx, 3, 1, 10, 3, '#b9baab');
    pixel(ctx, 6, 4, 1, 9, '#74756a');
    pixel(ctx, 9, 4, 1, 9, '#74756a');
    salpicos(ctx, ['#56763c'], 5);
  }
  if (tipo === 'D') {
    pixel(ctx, 1, 0, 14, 16, '#3b2717');
    pixel(ctx, 2, 1, 12, 14, '#7a5230');
    pixel(ctx, 7, 1, 1, 14, '#3b2717');
    pixel(ctx, 10, 8, 3, 3, '#f4c64a');
  }
}

function desenharRelva(ctx) {
  pixel(ctx, 0, 0, TILE, TILE, '#4c7a3a');
  salpicos(ctx, ['#5b8c42', '#3f6832', '#659a48'], 18);
}

// O cenário é desenhado uma única vez numa imagem escondida (mais rápido)
const imagemMapa = document.createElement('canvas');
imagemMapa.width = COLUNAS * TILE;
imagemMapa.height = LINHAS * TILE;
function prepararMapa() {
  const ctx = imagemMapa.getContext('2d');
  for (let linha = 0; linha < LINHAS; linha++) {
    for (let coluna = 0; coluna < COLUNAS; coluna++) {
      ctx.save();
      ctx.translate(coluna * TILE, linha * TILE);
      const tipo = MAPA[linha][coluna];
      if (tipo === 'w') pixel(ctx, 0, 0, TILE, TILE, '#2f5f7a');
      else desenharTile(ctx, tipo, coluna, linha);
      ctx.restore();
    }
  }
}
