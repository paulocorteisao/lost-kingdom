// player.js — o aventureiro: estado, movimento, colisões e animações

// ---------- Spritesheet ----------
// assets/characters/heroi.png: quadros de 32x32 píxeis, 4 colunas.
// Há uma linha por animação e direção; a última linha é a morte.
const FOLHA_HEROI = new Image();
FOLHA_HEROI.src = 'assets/characters/heroi.png';
const QUADRO = 32;
const DIRECOES = ['down', 'up', 'left', 'right'];
const ANIMACOES = {
  parado: { linha: 0, porSegundo: 2.5 },
  andar: { linha: 4, porSegundo: 9 },
  ataque: { linha: 8 },
  dano: { linha: 12, porSegundo: 12 },
  morte: { linha: 16, porSegundo: 5 },
};
const DURACAO_ATAQUE = 0.22;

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
  relogio: 0,              // conta o tempo para a animação de repouso
  tempoMorte: 0,
  proximoPasso: 0,         // tempo até ao próximo som de passo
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
  jogador.ataque = DURACAO_ATAQUE;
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
  jogador.relogio += dt;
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
  const antesX = jogador.x, antesY = jogador.y;
  mover(jogador, dx * passo, dy * passo);

  // som de passos (só se realmente saiu do sítio)
  jogador.proximoPasso -= dt;
  if (jogador.proximoPasso <= 0 && (jogador.x !== antesX || jogador.y !== antesY)) {
    SONS.passo(MAPA[Math.floor((jogador.y + 12) / TILE)][Math.floor((jogador.x + 6) / TILE)]);
    jogador.proximoPasso = 0.28;
  }
  jogador.tempoAndar += dt;
}

// Decide que animação mostrar e em que quadro (por ordem de prioridade)
function quadroAtual() {
  const quadro = (nome, tempo) => Math.floor(tempo * ANIMACOES[nome].porSegundo);
  if (jogador.vida <= 0) return ['morte', Math.min(3, quadro('morte', jogador.tempoMorte))];
  if (jogador.invulneravel > 0.7) return ['dano', quadro('dano', 1 - jogador.invulneravel) % 4];
  if (jogador.ataque > 0) return ['ataque', Math.min(3, Math.floor((1 - jogador.ataque / DURACAO_ATAQUE) * 4))];
  if (jogador.aAndar) return ['andar', quadro('andar', jogador.tempoAndar) % 4];
  return ['parado', quadro('parado', jogador.relogio) % 4];
}

function desenharJogador(ctx, camara) {
  const x = Math.round(jogador.x) - camara.x;
  const y = Math.round(jogador.y) - camara.y;
  const [nome, coluna] = quadroAtual();
  const linha = ANIMACOES[nome].linha + (nome === 'morte' ? 0 : DIRECOES.indexOf(jogador.direcao));

  pixel(ctx, x + 1, y + 13, 10, 2, '#0005');     // sombra
  if (jogador.ataque > 0 && jogador.vida > 0) {  // rasto da espada
    ctx.strokeStyle = ['#e8f0f4', '#8fd8ff', '#ffd45c'][jogador.espada - 1];
    ctx.lineWidth = 2;
    const angulo = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[jogador.direcao];
    ctx.beginPath();
    ctx.arc(x + 6, y + 6, 16, angulo - 1.1, angulo + 1.1);
    ctx.stroke();
  }
  // depois de sofrer dano, pisca enquanto não pode voltar a ser atingido
  const invisivel = jogador.vida > 0 && jogador.invulneravel > 0 && jogador.invulneravel <= 0.7 &&
    Math.floor(jogador.invulneravel * 12) % 2;
  if (invisivel) return;
  // os pés ficam na linha 28 do quadro e o centro na coluna 16
  ctx.drawImage(FOLHA_HEROI, coluna * QUADRO, linha * QUADRO, QUADRO, QUADRO, x - 10, y - 14, QUADRO, QUADRO);
}
