// render.js — a câmara e o desenho do mundo, por camadas:
//   1. chão e água   2. tudo o que tem altura, ordenado de trás para a frente
//   3. textos sobre o mundo e interface (ui.js)
const canvas = document.getElementById('jogo');
const ctx = canvas.getContext('2d');
const ZOOM = 2; // o canvas tem 800x500: vemos 400x250 píxeis do mundo
const VISTA_LARGURA = canvas.width / ZOOM;
const VISTA_ALTURA = canvas.height / ZOOM;

// camara é a posição inteira usada a desenhar; foco é a posição exata
const camara = { x: 0, y: 0 };
const foco = { x: 0, y: 0 };

function limitar(valor, minimo, maximo) {
  return Math.max(minimo, Math.min(maximo, valor));
}

function alvoDaCamara() {
  return {
    x: limitar(jogador.x + 6 - VISTA_LARGURA / 2, 0, COLUNAS * TILE - VISTA_LARGURA),
    y: limitar(jogador.y + 7 - VISTA_ALTURA / 2, 0, LINHAS * TILE - VISTA_ALTURA),
  };
}

function colocarCamara(x, y) {
  foco.x = x;
  foco.y = y;
  camara.x = Math.round(x);
  camara.y = Math.round(y);
}

// Salta logo para o jogador (ao carregar um nível)
function centrarCamara() {
  const alvo = alvoDaCamara();
  colocarCamara(alvo.x, alvo.y);
}

// Aproxima-se do jogador um pouco em cada frame: movimento suave
function atualizarCamara(dt) {
  const alvo = alvoDaCamara();
  const suavidade = 1 - Math.exp(-8 * dt); // igual a qualquer número de frames
  colocarCamara(foco.x + (alvo.x - foco.x) * suavidade, foco.y + (alvo.y - foco.y) * suavidade);
}

function desenharAgua(tempo) {
  for (let linha = 0; linha < LINHAS; linha++) {
    for (let coluna = 0; coluna < COLUNAS; coluna++) {
      if (MAPA[linha][coluna] !== 'w') continue;
      const x = coluna * TILE - camara.x, y = linha * TILE - camara.y;
      const onda = Math.floor(tempo / 250 + coluna * 5 + linha * 3) % 7;
      pixel(ctx, x + 3 + onda, y + 6, 3, 1, '#5c93aa');
      pixel(ctx, x + 10 - onda, y + 11, 3, 1, '#4a7f98');
    }
  }
}

function desenharObjeto(o, tempo) {
  const flutua = Math.round(Math.sin(tempo / 250) * 2);
  const x = Math.round(o.x) - camara.x, y = Math.round(o.y) - camara.y;
  if (o.tipo === 'moeda') {
    pixel(ctx, x - 3, y - 4 + flutua, 6, 8, '#b98a1c');
    pixel(ctx, x - 2, y - 3 + flutua, 4, 6, '#f4c64a');
  } else if (o.tipo === 'pocao') {
    pixel(ctx, x - 2, y - 6, 4, 3, '#cfd6da');
    pixel(ctx, x - 4, y - 3, 8, 8, '#d9443a');
    pixel(ctx, x - 2, y - 2, 2, 2, '#ff9a90');
  } else if (o.tipo === 'chave') {
    pixel(ctx, x - 6, y - 3 + flutua, 6, 6, '#f4c64a');
    pixel(ctx, x - 4, y - 1 + flutua, 2, 2, '#5a3d10');
    pixel(ctx, x, y - 1 + flutua, 7, 2, '#f4c64a');
    pixel(ctx, x + 4, y + 1 + flutua, 2, 3, '#f4c64a');
  } else if (o.tipo === 'artefacto') {
    pixel(ctx, x - 7, y - 8 + flutua, 14, 14, '#7ef2ff33');
    pixel(ctx, x - 2, y - 7 + flutua, 4, 12, '#7ef2ff');
    pixel(ctx, x - 5, y - 4 + flutua, 10, 6, '#7ef2ff');
    pixel(ctx, x - 1, y - 4 + flutua, 2, 4, '#fff');
  } else if (o.tipo === 'portal') {
    const aberto = !estado.objetos.some((a) => a.tipo === 'artefacto');
    pixel(ctx, x - 9, y - 14, 18, 22, '#55564f');
    pixel(ctx, x - 6, y - 11, 12, 19, aberto ? '#8a4fe0' : '#23241f');
    if (aberto) pixel(ctx, x - 3, y - 7 + flutua, 6, 10, '#d3a8ff');
  }
}

// Aldeões: folhas de 4 quadros de 32x32 em assets/characters/
const FOLHAS_NPC = {
  'Ancião': carregarImagem('assets/characters/anciao.png'),
  'Mercadora': carregarImagem('assets/characters/mercadora.png'),
};

function desenharNPC(tempo) {
  const folha = FOLHAS_NPC[NIVEIS[estado.nivel].npc.nome];
  const x = Math.round(estado.npc.x) - camara.x, y = Math.round(estado.npc.y + 6) - camara.y;
  pixel(ctx, x - 6, y - 1, 12, 3, '#0004');
  ctx.drawImage(folha, (Math.floor(tempo / 400) % 4) * 32, 0, 32, 32, x - 16, y - 28, 32, 32);
}

// Tudo o que o jogador precisa de ver: um ponto central e a sua base
function coisasImportantes() {
  return [
    { x: jogador.x + 6, y: jogador.y + 7, base: jogador.y + 14 },
    ...inimigos.map((i) => ({ x: i.x + 6, y: i.y + 8, base: i.y + 14 })),
    ...estado.objetos.map((o) => ({ x: o.x, y: o.y, base: o.y + 6 })),
  ];
}

// Este objeto alto está a tapar alguma coisa importante?
function tapa(o, coisas) {
  return coisas.some((c) => o.base > c.base &&
    c.x > o.x && c.x < o.x + o.imagem.width && c.y > o.y - 2 && c.y < o.base - 6);
}

// A parte de cima das árvores e arbustos pode deslocar-se um píxel
function desenharAlto(o, x, y, tempo) {
  let desvio = 0;
  if (o.balanca === 'vento') desvio = Math.round(Math.sin(tempo / 900 + o.x * 0.05 + o.y * 0.02) * 0.8);
  if (o.balanca === 'toque') { // o arbusto abana quando passas por ele
    const perto = Math.hypot(jogador.x + 6 - (o.x + 8), jogador.y + 11 - (o.base - 5)) < 13;
    if (perto && jogador.aAndar) desvio = Math.floor(tempo / 60) % 2 ? 2 : -2;
  }
  const { width: l, height: a } = o.imagem;
  if (!desvio) { ctx.drawImage(o.imagem, x, y); return; }
  const copa = Math.floor(a * 0.6);
  ctx.drawImage(o.imagem, 0, 0, l, copa, x + desvio, y, l, copa);
  ctx.drawImage(o.imagem, 0, copa, l, a - copa, x, y + copa, l, a - copa);
}

// Junta tudo o que tem altura e desenha primeiro o que está mais atrás
function desenharCamadaDoMundo(tempo) {
  const lista = [];
  const coisas = coisasImportantes();
  for (const o of objetosAltos) {
    const x = o.x - camara.x, y = o.y - camara.y;
    if (x > VISTA_LARGURA || y > VISTA_ALTURA || x < -o.imagem.width || y < -o.imagem.height) continue;
    lista.push({
      base: o.base,
      desenhar() {
        ctx.globalAlpha = tapa(o, coisas) ? 0.45 : 1; // fica transparente
        desenharAlto(o, x, y, tempo);
        if (o.cristal) pixel(ctx, x + 6, y + 2, 4, 4, '#9fffd8');
        ctx.globalAlpha = 1;
      },
    });
  }
  for (const o of estado.objetos) lista.push({ base: o.y + 6, desenhar: () => desenharObjeto(o, tempo) });
  lista.push({ base: estado.npc.y + 6, desenhar: () => desenharNPC(tempo) });
  for (const e of efeitos) lista.push({ base: e.y + 14, desenhar: () => desenharEfeito(ctx, camara, e) });
  for (const i of inimigos) lista.push({ base: i.y + 14, desenhar: () => desenharInimigo(ctx, camara, i) });
  lista.push({ base: jogador.y + 14, desenhar: () => desenharJogador(ctx, camara) });

  lista.sort((a, b) => a.base - b.base);
  for (const item of lista) item.desenhar();
}

function desenhar(tempo) {
  ctx.setTransform(ZOOM, 0, 0, ZOOM, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(imagemMapa, -camara.x, -camara.y);
  desenharAgua(tempo);
  desenharCamadaDoMundo(tempo);
  desenharAtmosfera(tempo);
  if (estado.ecra !== 'menu') {
    texto(pertoDoNPC() ? 'E: falar' : '!', estado.npc.x - camara.x, estado.npc.y - 27 - camara.y, '#ffe58a', 'center');
  }
  desenharEcra(tempo);
}
