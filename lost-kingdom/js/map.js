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

// ---------- Variação natural ----------
// Número entre 0 e 1 que é sempre o mesmo para a mesma posição
function acaso(x, y, sal = 0) {
  const n = Math.sin(x * 127.1 + y * 311.7 + sal * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

// Ruído suave: mistura os valores dos 4 pontos vizinhos (cria manchas grandes)
function ruido(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const cima = acaso(xi, yi) * (1 - fx) + acaso(xi + 1, yi) * fx;
  const baixo = acaso(xi, yi + 1) * (1 - fx) + acaso(xi + 1, yi + 1) * fx;
  return cima * (1 - fy) + baixo * fy;
}

function letraEm(coluna, linha) {
  return MAPA[linha]?.[coluna] ?? 'T';
}

// ---------- Camada do chão (fica sempre por baixo de tudo) ----------
const VERDES = ['#416c35', '#487538', '#4f7f3b', '#578840'];

function desenharRelva(ctx, coluna, linha) {
  // A cor depende da posição no mundo e não do tile: a grelha desaparece
  for (let y = 0; y < TILE; y += 2) {
    for (let x = 0; x < TILE; x += 2) {
      const mx = coluna * TILE + x, my = linha * TILE + y;
      const valor = ruido(mx / 46, my / 46) * 0.8 + acaso(mx, my) * 0.35;
      pixel(ctx, x, y, 2, 2, VERDES[limitarIndice(Math.floor((valor - 0.15) * 4.4))]);
    }
  }
  salpicos(ctx, ['#649a46', '#3a6130'], 7);
}
function limitarIndice(i) { return Math.max(0, Math.min(VERDES.length - 1, i)); }

// Os 4 lados de um tile. "ponto" converte (ao longo, para dentro) em x, y
const LADOS = [
  { dc: 0, dl: -1, ponto: (i, d) => [i, d] },
  { dc: 0, dl: 1, ponto: (i, d) => [i, 15 - d] },
  { dc: -1, dl: 0, ponto: (i, d) => [d, i] },
  { dc: 1, dl: 0, ponto: (i, d) => [15 - d, i] },
];

// Relva irregular que invade o caminho
function margemDoCaminho(ctx, coluna, linha) {
  LADOS.forEach((lado, n) => {
    if (!'.fTr'.includes(letraEm(coluna + lado.dc, linha + lado.dl))) return;
    for (let i = 0; i < TILE; i++) {
      const fundo = 1 + Math.floor(acaso(coluna * 16 + i, linha * 16, n) * 3.5);
      for (let d = 0; d < fundo; d++) {
        const [x, y] = lado.ponto(i, d);
        pixel(ctx, x, y, 1, 1, d === fundo - 1 ? '#6f6a3a' : VERDES[1 + (i % 2)]);
      }
    }
  });
}

// Terra e areia à volta da água, com os cantos arredondados
function margemDaAgua(ctx, coluna, linha) {
  const terra = LADOS.map((l) => letraEm(coluna + l.dc, linha + l.dl) !== 'w');
  LADOS.forEach((lado, n) => {
    if (!terra[n]) return;
    for (let i = 0; i < TILE; i++) {
      const fundo = 2 + Math.floor(acaso(coluna * 16 + i, linha * 16, n + 5) * 2.5);
      for (let d = 0; d <= fundo; d++) {
        const [x, y] = lado.ponto(i, d);
        pixel(ctx, x, y, 1, 1, d < fundo - 1 ? '#8d7a50' : d < fundo ? '#6b5c3e' : '#86b4bd');
      }
    }
  });
  // cantos: [lado vertical, lado horizontal, x, y]
  [[0, 2, 0, 0], [0, 3, 1, 0], [1, 2, 0, 1], [1, 3, 1, 1]].forEach(([a, b, direita, baixo]) => {
    if (!terra[a] || !terra[b]) return;
    for (let i = 0; i < 8; i++) {
      pixel(ctx, direita ? 8 + i : 0, baixo ? 15 - i : i, 8 - i, 1, '#8d7a50');
    }
  });
  if (!terra.some(Boolean) && acaso(coluna, linha, 9) < 0.14) { // nenúfar
    pixel(ctx, 4, 6, 8, 5, '#3f7a3c');
    pixel(ctx, 5, 5, 6, 7, '#3f7a3c');
    pixel(ctx, 8, 8, 4, 1, '#2f5f7a');
    if (acaso(coluna, linha, 10) < 0.5) pixel(ctx, 6, 6, 2, 2, '#f0a8c0');
  }
}

function cogumelo(ctx, x, y, cor) {
  pixel(ctx, x + 1, y + 2, 2, 3, '#e8dcc0');
  pixel(ctx, x, y + 1, 4, 2, cor);
  pixel(ctx, x + 1, y, 2, 1, cor);
  pixel(ctx, x + 1, y + 1, 1, 1, '#fff');
}

function desenharChao(ctx, tipo, coluna, linha) {
  semente = 1 + coluna * 7919 + linha * 104729;
  aleatorio(); aleatorio();

  if (tipo === 'w') {
    pixel(ctx, 0, 0, TILE, TILE, '#2f5f7a');
    margemDaAgua(ctx, coluna, linha);
    return;
  }
  if (tipo === 'p') {
    pixel(ctx, 0, 0, TILE, TILE, '#9a7a4e');
    salpicos(ctx, ['#ab8c5c', '#836540', '#b89b6b'], 16);
    if (acaso(coluna, linha, 1) < 0.35) {          // pedrinhas
      pixel(ctx, 5, 8, 3, 2, '#b7ab92');
      pixel(ctx, 5, 10, 3, 1, '#6e5a3c');
    }
    margemDoCaminho(ctx, coluna, linha);
    return;
  }
  if ('s#cD'.includes(tipo)) {
    pixel(ctx, 0, 0, TILE, TILE, ['#74756b', '#77786e', '#7c7d72'][Math.floor(acaso(coluna, linha) * 3)]);
    pixel(ctx, 0, 7, TILE, 1, '#5d5e56');
    pixel(ctx, 0, 15, TILE, 1, '#5d5e56');
    pixel(ctx, linha % 2 ? 4 : 11, 0, 1, 7, '#5d5e56');
    pixel(ctx, linha % 2 ? 11 : 4, 8, 1, 7, '#5d5e56');
    salpicos(ctx, ['#85867b', '#6b6c63'], 8);
    if (acaso(coluna, linha, 2) < 0.16) {          // fenda
      for (let i = 0; i < 9; i++) pixel(ctx, 3 + i, 3 + i + Math.floor(acaso(i, coluna, linha) * 3), 1, 1, '#45463f');
    }
    const musgo = ruido((coluna + 40) / 3, linha / 3); // o musgo cresce em manchas
    if (musgo > 0.5) salpicos(ctx, ['#56763c', '#4a6a34', '#688a45'], Math.floor((musgo - 0.5) * 80));
    return;
  }

  desenharRelva(ctx, coluna, linha);
  if (tipo === 'f') {
    for (let i = 0; i < 4; i++) {
      const a = 2 + ((aleatorio() * 11) | 0), b = 2 + ((aleatorio() * 11) | 0);
      const cor = i % 2 ? '#e8d9a0' : '#d98aa0';
      pixel(ctx, a, b, 3, 1, cor);
      pixel(ctx, a + 1, b - 1, 1, 3, cor);
      pixel(ctx, a + 1, b, 1, 1, '#f4b63c');
    }
  }
  if (tipo === '.') {
    const pertoDeArvore = LADOS.some((l) => letraEm(coluna + l.dc, linha + l.dl) === 'T');
    if (pertoDeArvore && acaso(coluna, linha, 3) < 0.12) {
      const cor = acaso(coluna, linha, 4) < 0.5 ? '#c8453a' : '#b9823f';
      cogumelo(ctx, 3, 8, cor);
      cogumelo(ctx, 9, 5, cor);
    } else if (acaso(coluna, linha, 5) < 0.18) {   // tufo de erva
      for (const [x, altura] of [[5, 3], [7, 5], [9, 4]]) pixel(ctx, x, 12 - altura, 1, altura, '#78ab4e');
    }
  }
}

// ---------- Objetos altos (podem tapar os personagens) ----------
// Cada modelo é uma imagem; a base da imagem assenta no fundo do tile
function folhagem(ctx, x, y, largura, altura, cores) {
  const [escura, media, clara] = cores;
  // copa arredondada, linha a linha
  for (let j = 0; j < altura; j++) {
    const t = (j + 0.5) / altura * 2 - 1;
    const meia = Math.round(Math.sqrt(1 - t * t) * largura / 2);
    pixel(ctx, x + largura / 2 - meia, y + j, meia * 2, 1, escura);
    if (j < altura * 0.75) pixel(ctx, x + largura / 2 - meia + 2, y + j, Math.max(0, meia * 2 - 5), 1, media);
  }
  for (let i = 0; i < largura * altura / 14; i++) {
    const px = x + 3 + aleatorio() * (largura - 8), py = y + 2 + aleatorio() * (altura - 6);
    pixel(ctx, px | 0, py | 0, 2, 1, py < y + altura / 2 ? clara : escura);
  }
}

function carvalho(ctx) {
  pixel(ctx, 6, 35, 18, 5, '#0004');
  pixel(ctx, 12, 24, 6, 15, '#5a3d25');
  pixel(ctx, 12, 24, 2, 15, '#75522f');
  pixel(ctx, 9, 37, 12, 2, '#5a3d25');
  folhagem(ctx, 0, 6, 20, 18, ['#24492a', '#316033', '#47803d']);
  folhagem(ctx, 10, 8, 20, 18, ['#24492a', '#316033', '#47803d']);
  folhagem(ctx, 4, 0, 22, 20, ['#285030', '#38693a', '#5a9648']);
}
function pinheiro(ctx) {
  pixel(ctx, 5, 34, 14, 4, '#0004');
  pixel(ctx, 10, 30, 4, 8, '#4d3320');
  [[0, 5], [8, 8], [17, 11]].reverse().forEach(([topo, meia]) => {
    for (let j = 0; j < 15; j++) {
      const l = Math.ceil((j + 1) / 15 * meia);
      pixel(ctx, 12 - l, topo + j, l * 2, 1, j > 12 ? '#16301f' : '#1f4530');
      pixel(ctx, 12 - l + 1, topo + j, Math.max(0, l - 2), 1, '#2f6140');
    }
  });
}
function arvoreRedonda(ctx) {
  pixel(ctx, 4, 24, 14, 4, '#0004');
  pixel(ctx, 9, 18, 4, 10, '#6b4a2c');
  folhagem(ctx, 0, 0, 22, 22, ['#355e2a', '#4a7c34', '#78ab4e']);
}
function arvoreSeca(ctx) {
  pixel(ctx, 4, 30, 14, 4, '#0004');
  pixel(ctx, 9, 8, 5, 26, '#5e4a38');
  pixel(ctx, 9, 8, 1, 26, '#7d664d');
  for (const [x, y, l] of [[3, 12, 7], [13, 7, 7], [4, 20, 5], [13, 17, 6]]) {
    pixel(ctx, x, y, l, 2, '#5e4a38');
    pixel(ctx, x < 9 ? x : x + l - 2, y - 5, 2, 5, '#5e4a38');
  }
  pixel(ctx, 10, 20, 2, 4, '#2d2118');
}
function rocha(ctx) {
  pixel(ctx, 2, 13, 13, 3, '#0004');
  pixel(ctx, 3, 6, 11, 8, '#55564f');
  pixel(ctx, 4, 4, 8, 9, '#82837a');
  pixel(ctx, 5, 5, 4, 2, '#a3a498');
  pixel(ctx, 4, 12, 9, 2, '#64655c');
  pixel(ctx, 8, 4, 4, 2, '#5f7f3e');
}
function tronco(ctx) {
  pixel(ctx, 1, 13, 22, 3, '#0004');
  pixel(ctx, 1, 6, 20, 8, '#5a3d25');
  pixel(ctx, 1, 6, 20, 2, '#7a5533');
  pixel(ctx, 1, 12, 20, 2, '#3f2a19');
  pixel(ctx, 18, 5, 5, 10, '#b58b58');
  pixel(ctx, 19, 7, 3, 6, '#8a6238');
  pixel(ctx, 20, 9, 1, 2, '#b58b58');
  pixel(ctx, 4, 5, 6, 2, '#5f8a3c');
  cogumelo(ctx, 8, 9, '#e0a040');
}
function muro(ctx) {
  pixel(ctx, 0, 0, 16, 16, '#8c8d80');
  pixel(ctx, 0, 0, 16, 2, '#b1b2a3');
  pixel(ctx, 7, 2, 1, 14, '#74756a');
  salpicos(ctx, ['#56763c', '#6f9148'], 12);
  pixel(ctx, 0, 16, 16, 10, '#62635a');
  pixel(ctx, 0, 16, 16, 1, '#3f4039');
  pixel(ctx, 0, 21, 16, 1, '#484942');
  pixel(ctx, 4, 17, 1, 4, '#484942');
  pixel(ctx, 11, 22, 1, 4, '#484942');
  pixel(ctx, 0, 25, 16, 1, '#383932');
}
function muroComHera(ctx) {
  muro(ctx);
  for (const [x, comprimento] of [[2, 11], [6, 6], [12, 9]]) {
    for (let j = 0; j < comprimento; j++) {
      pixel(ctx, x + (j % 3 === 0 ? 1 : 0), 13 + j, 2, 1, j % 2 ? '#4a7c34' : '#355e2a');
    }
  }
}
function coluna_(ctx, partida) {
  pixel(ctx, 2, 25, 13, 3, '#0004');
  pixel(ctx, 2, 23, 12, 4, '#54554e');
  const topo = partida ? 12 : 3;
  pixel(ctx, 4, topo, 8, 24 - topo, '#9c9d90');
  if (partida) { pixel(ctx, 4, 10, 3, 2, '#9c9d90'); pixel(ctx, 9, 11, 2, 1, '#9c9d90'); }
  else pixel(ctx, 3, 1, 10, 4, '#b9baab');
  pixel(ctx, 6, topo + 2, 1, 21 - topo, '#74756a');
  pixel(ctx, 9, topo + 2, 1, 21 - topo, '#74756a');
  salpicos(ctx, ['#56763c'], 8);
}
function porta(ctx) {
  pixel(ctx, 1, 0, 14, 24, '#3b2717');
  pixel(ctx, 2, 1, 12, 22, '#7a5230');
  pixel(ctx, 7, 1, 1, 22, '#3b2717');
  pixel(ctx, 10, 13, 3, 3, '#f4c64a');
}
function arbusto(ctx, bagas) {
  pixel(ctx, 2, 10, 12, 3, '#0003');
  folhagem(ctx, 0, 2, 10, 10, ['#2c5428', '#3d7032', '#69a047']);
  folhagem(ctx, 6, 3, 10, 9, ['#2c5428', '#3d7032', '#69a047']);
  folhagem(ctx, 3, 0, 10, 10, ['#32602c', '#468038', '#78ab4e']);
  if (bagas) for (const [x, y] of [[4, 5], [9, 3], [11, 8]]) pixel(ctx, x, y, 2, 2, '#c8453a');
}

// Cria as imagens de cada modelo, uma só vez
function modelo(largura, altura, desenhar, sal) {
  const imagem = document.createElement('canvas');
  imagem.width = largura;
  imagem.height = altura;
  semente = 500 + sal * 977;
  aleatorio(); aleatorio();
  desenhar(imagem.getContext('2d'));
  return imagem;
}

// Repetir um modelo na lista torna-o mais frequente
const CARVALHOS = [modelo(30, 40, carvalho, 1), modelo(30, 40, carvalho, 2)];
const PINHEIROS = [modelo(24, 38, pinheiro, 3)];
const REDONDAS = [modelo(22, 28, arvoreRedonda, 4), modelo(22, 28, arvoreRedonda, 5)];
const MODELOS = {
  T: [...CARVALHOS, ...CARVALHOS, ...PINHEIROS, ...PINHEIROS, ...PINHEIROS, ...REDONDAS, ...REDONDAS,
    modelo(22, 34, arvoreSeca, 6)],
  r: [modelo(16, 16, rocha, 7), modelo(16, 16, rocha, 8), modelo(24, 16, tronco, 9)],
  '#': [modelo(16, 26, muro, 10), modelo(16, 26, muro, 11), modelo(16, 26, muroComHera, 12)],
  c: [modelo(16, 28, (ctx) => coluna_(ctx, false), 13), modelo(16, 28, (ctx) => coluna_(ctx, false), 14),
    modelo(16, 28, (ctx) => coluna_(ctx, true), 15)],
  D: [modelo(16, 24, porta, 16)],
};
const ARBUSTOS = [modelo(16, 14, (ctx) => arbusto(ctx, false), 17), modelo(16, 14, (ctx) => arbusto(ctx, true), 18)];

let objetosAltos = []; // { imagem, x, y, base }

// O chão é desenhado uma única vez numa imagem escondida (mais rápido)
const imagemMapa = document.createElement('canvas');
imagemMapa.width = COLUNAS * TILE;
imagemMapa.height = LINHAS * TILE;

function colocar(imagem, coluna, linha, desvio = 0, extra = {}) {
  const base = (linha + 1) * TILE;
  objetosAltos.push({
    imagem,
    x: coluna * TILE + Math.round((TILE - imagem.width) / 2) + desvio,
    y: base - imagem.height,
    base,
    ...extra,            // balanca: mexe com o vento; cristal: brilha
  });
}

function prepararMapa() {
  const ctx = imagemMapa.getContext('2d');
  objetosAltos = [];
  for (let linha = 0; linha < LINHAS; linha++) {
    for (let coluna = 0; coluna < COLUNAS; coluna++) {
      const letra = MAPA[linha][coluna];
      ctx.save();
      ctx.translate(coluna * TILE, linha * TILE);
      desenharChao(ctx, letra, coluna, linha);
      ctx.restore();

      const modelos = MODELOS[letra];
      if (modelos) {
        const escolhido = modelos[Math.floor(acaso(coluna, linha, 6) * modelos.length)];
        // árvores um pouco desalinhadas, para não formarem uma grelha
        const desvio = letra === 'T' ? Math.floor(acaso(coluna, linha, 7) * 7) - 3 : 0;
        colocar(escolhido, coluna, linha, desvio, {
          balanca: letra === 'T' ? 'vento' : null,
          cristal: letra === 'c' && acaso(coluna, linha, 12) < 0.5,
        });
      } else if (letra === '.' && acaso(coluna, linha, 8) < 0.07) {
        // arbustos: são só decoração, pode-se passar por eles
        colocar(ARBUSTOS[acaso(coluna, linha, 11) < 0.7 ? 0 : 1], coluna, linha, 0, { balanca: 'toque' });
      }
    }
  }
}
