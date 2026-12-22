// player.js — o aventureiro: desenho, movimento e colisões
// Cada letra do "sprite" é um píxel; o ponto é transparente
const CORES = {h:'#6b3f22',s:'#e6b185',e:'#23180f',g:'#2f6f5a',d:'#214f41',b:'#4a3020',y:'#d9b44a',c:'#8c2f2f',m:'#cfd6da'};
const CORPO = {
  down:['....hhhh....','..hhhhhhhh..','..hhhhhhhh..','..hssssssh..','..sesssses..','..ssssssss..','...cccccc...','..ggggggggm.','.sggggggggm.','.sgyyyyyygy.','...dggggd...','...dddddd...'],
  up:['....hhhh....','..hhhhhhhh..','..hhhhhhhh..','..hhhhhhhh..','..hhhhhhhh..','..shhhhhhs..','...cccccc...','.mgccccccg..','.mgccccccgs.','.yyccccccgs.','...ccccccd..','...dddddd...'],
  right:['....hhhh....','...hhhhhhh..','..hhhhhhhh..','..hhhsssss..','..hhhsssess.','..hhssssss..','...cccccc...','..ccggggg...','..ccgggsg...','..ccyyysymmm','...cdgggd...','...dddddd...']
};
const PERNAS = [['...bb..bb...','...bb..bb...'],['...bb..bb...','...bb.......'],['...bb..bb...','...bb..bb...'],['...bb..bb...','.......bb...']];

const jogador = {
  x: 0, y: 0,
  velocidade: 72,          // píxeis por segundo
  direcao: 'down',
  tempoAndar: 0,
  aAndar: false,
  vida: 100, vidaMaxima: 100,
  moedas: 0,
  espada: 1,               // nível da espada = dano
  pocoes: 1,
  chave: false,
  artefactos: 0,
  ataque: 0,               // tempo que falta do golpe atual
  espera: 0,               // tempo até poder voltar a atacar
  invulneravel: 0,
  golpe: 0,                // número do golpe (cada inimigo só leva 1 por golpe)
};

// A colisão usa só a zona dos pés (serve para o jogador e para os inimigos)
function colide(x, y) {
  const cantos = [[x + 3, y + 8], [x + 8, y + 8], [x + 3, y + 13], [x + 8, y + 13]];
  return cantos.some(([px, py]) => eSolido(Math.floor(px / TILE), Math.floor(py / TILE)));
}

// Move um personagem; testar X e Y em separado permite deslizar nas paredes
function mover(quem, dx, dy) {
  if (!colide(quem.x + dx, quem.y)) quem.x += dx;
  if (!colide(quem.x, quem.y + dy)) quem.y += dy;
}

// O retângulo onde a espada acerta, à frente do jogador
function zonaEspada() {
  const cx = jogador.x + 6, cy = jogador.y + 8;
  const zonas = {
    up: [cx - 11, cy - 22, 22, 18],
    down: [cx - 11, cy + 3, 22, 18],
    left: [cx - 22, cy - 11, 19, 22],
    right: [cx + 3, cy - 11, 19, 22],
  };
  return zonas[jogador.direcao];
}

function atacar() {
  if (jogador.espera > 0) return;
  jogador.ataque = 0.18;
  jogador.espera = 0.32;
  jogador.golpe++;
  SONS.espada();
}

function usarPocao() {
  if (jogador.pocoes > 0 && jogador.vida < jogador.vidaMaxima) {
    jogador.pocoes--;
    jogador.vida = Math.min(jogador.vidaMaxima, jogador.vida + 50);
    SONS.item();
  }
}

function atualizarJogador(dt) {
  jogador.ataque = Math.max(0, jogador.ataque - dt);
  jogador.espera = Math.max(0, jogador.espera - dt);
  jogador.invulneravel = Math.max(0, jogador.invulneravel - dt);

  const dx = (teclas.right ? 1 : 0) - (teclas.left ? 1 : 0);
  const dy = (teclas.down ? 1 : 0) - (teclas.up ? 1 : 0);
  jogador.aAndar = dx !== 0 || dy !== 0;
  if (!jogador.aAndar) { jogador.tempoAndar = 0; return; }

  if (dx !== 0) jogador.direcao = dx > 0 ? 'right' : 'left';
  else jogador.direcao = dy > 0 ? 'down' : 'up';

  const passo = jogador.velocidade * dt / Math.hypot(dx, dy);
  mover(jogador, dx * passo, dy * passo);
  jogador.tempoAndar += dt;
}

function desenharSprite(ctx, linhas, x, y, espelhar) {
  linhas.forEach((linha, j) => {
    for (let i = 0; i < linha.length; i++) {
      const cor = CORES[linha[espelhar ? linha.length - 1 - i : i]];
      if (cor) pixel(ctx, x + i, y + j, 1, 1, cor);
    }
  });
}

function desenharJogador(ctx, camara) {
  const x = Math.round(jogador.x) - camara.x;
  const y = Math.round(jogador.y) - camara.y;
  const quadro = jogador.aAndar ? Math.floor(jogador.tempoAndar * 8) % 4 : 0;
  const balanco = quadro % 2 ? -1 : 0;
  const esquerda = jogador.direcao === 'left';   // é a imagem da direita ao espelho

  pixel(ctx, x + 2, y + 13, 8, 2, '#0005');      // sombra
  if (jogador.ataque > 0) {                      // arco da espada
    ctx.strokeStyle = ['#e8f0f4', '#8fd8ff', '#ffd45c'][jogador.espada - 1];
    ctx.lineWidth = 2;
    const angulo = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[jogador.direcao];
    ctx.beginPath();
    ctx.arc(x + 6, y + 8, 15, angulo - 1.1, angulo + 1.1);
    ctx.stroke();
  }
  if (jogador.invulneravel > 0 && Math.floor(jogador.invulneravel * 12) % 2) return; // pisca
  desenharSprite(ctx, CORPO[esquerda ? 'right' : jogador.direcao], x, y + balanco, esquerda);
  desenharSprite(ctx, PERNAS[quadro], x, y + 12, esquerda);
}
