// enemies.js — criaturas: comportamento, dano e desenho
// Cada folha em assets/enemies/ tem 4 colunas e 5 linhas:
//   0 direita · 1 esquerda · 2 e 3 flash de dano · 4 morte
// pes = linha do quadro onde ficam os pés · escala = tamanho para acertar
function carregarImagem(caminho) {
  const imagem = new Image();
  imagem.src = caminho;
  return imagem;
}

const TIPOS = {
  slime: {
    vida: 2, dano: 10, velocidade: 28, visao: 70, escala: 1,
    folha: carregarImagem('assets/enemies/slime.png'), largura: 24, altura: 24, pes: 21, quadrosPorSegundo: 6,
  },
  esqueleto: {
    vida: 4, dano: 16, velocidade: 40, visao: 100, escala: 1,
    folha: carregarImagem('assets/enemies/esqueleto.png'), largura: 24, altura: 28, pes: 25, quadrosPorSegundo: 8,
  },
  guardiao: {
    vida: 40, dano: 24, velocidade: 34, visao: 150, escala: 2.5,
    folha: carregarImagem('assets/enemies/guardiao.png'), largura: 48, altura: 48, pes: 44, quadrosPorSegundo: 5,
  },
};

const DURACAO_MORTE = 0.45;
let efeitos = []; // criaturas que estão a desaparecer

let inimigos = [];

function criarInimigo(tipo, coluna, linha) {
  const x = coluna * TILE + 2, y = linha * TILE;
  return {
    tipo, x, y, origemX: x, origemY: y,
    vida: TIPOS[tipo].vida,
    dx: aleatorio() < 0.5 ? -1 : 1, dy: 0,
    relogio: aleatorio() * 2,
    golpeRecebido: 0, ferido: 0, recuoX: 0, recuoY: 0,
    investida: 0,
    virado: 0,                 // 0 = direita, 1 = esquerda
    animacao: aleatorio() * 4, // para não se mexerem todos ao mesmo tempo
  };
}

function centro(inimigo) {
  const e = TIPOS[inimigo.tipo].escala;
  return { x: inimigo.x + 6, y: inimigo.y + 13 - 5 * e, raio: 6 * e };
}

function atualizarInimigos(dt) {
  for (const efeito of efeitos) efeito.tempo += dt;
  efeitos = efeitos.filter((e) => e.tempo < DURACAO_MORTE);
  for (const inimigo of inimigos) {
    const tipo = TIPOS[inimigo.tipo];
    const paraX = jogador.x - inimigo.x, paraY = jogador.y - inimigo.y;
    const distancia = Math.hypot(paraX, paraY) || 1;
    inimigo.ferido = Math.max(0, inimigo.ferido - dt);
    inimigo.relogio += dt;

    let vx = 0, vy = 0;
    if (inimigo.tipo === 'guardiao' && distancia < tipo.visao) {
      // Ciclo do chefe: persegue, brilha (aviso) e faz uma investida
      const fase = inimigo.relogio % 4;
      if (fase < 2.4) {
        vx = paraX / distancia * tipo.velocidade;
        vy = paraY / distancia * tipo.velocidade;
        inimigo.investida = 0;
      } else if (fase < 3.2) {
        inimigo.investida = 1;                 // aviso: fica parado
        inimigo.dx = paraX / distancia;
        inimigo.dy = paraY / distancia;
      } else {
        inimigo.investida = 2;
        vx = inimigo.dx * 140;
        vy = inimigo.dy * 140;
      }
    } else if (distancia < tipo.visao) {       // perseguição
      vx = paraX / distancia * tipo.velocidade;
      vy = paraY / distancia * tipo.velocidade;
    } else if (inimigo.tipo !== 'guardiao') {  // patrulha
      if (inimigo.relogio > 2) {
        inimigo.relogio = 0;
        const voltar = Math.hypot(inimigo.x - inimigo.origemX, inimigo.y - inimigo.origemY) > 40;
        const angulo = voltar
          ? Math.atan2(inimigo.origemY - inimigo.y, inimigo.origemX - inimigo.x)
          : Math.random() * Math.PI * 2;
        inimigo.dx = Math.cos(angulo);
        inimigo.dy = Math.sin(angulo);
      }
      vx = inimigo.dx * tipo.velocidade * 0.5;
      vy = inimigo.dy * tipo.velocidade * 0.5;
    }

    if (Math.abs(vx) > 1) inimigo.virado = vx < 0 ? 1 : 0;
    inimigo.animacao += dt * tipo.quadrosPorSegundo;

    mover(inimigo, (vx + inimigo.recuoX) * dt, (vy + inimigo.recuoY) * dt);
    inimigo.recuoX *= Math.pow(0.001, dt);
    inimigo.recuoY *= Math.pow(0.001, dt);

    const c = centro(inimigo);

    // A espada acertou?
    if (jogador.ataque > 0 && inimigo.golpeRecebido !== jogador.golpe) {
      const [zx, zy, zl, za] = zonaEspada();
      const pertoX = limitar(c.x, zx, zx + zl), pertoY = limitar(c.y, zy, zy + za);
      if (Math.hypot(c.x - pertoX, c.y - pertoY) < c.raio) {
        inimigo.golpeRecebido = jogador.golpe;
        inimigo.vida -= jogador.espada;
        inimigo.ferido = 0.2;
        const forca = inimigo.tipo === 'guardiao' ? 40 : 200;
        inimigo.recuoX = -paraX / distancia * forca;
        inimigo.recuoY = -paraY / distancia * forca;
        SONS.acerto();
      }
    }

    // O inimigo tocou no jogador?
    const toca = Math.hypot(jogador.x + 6 - c.x, jogador.y + 8 - c.y) < c.raio + 4;
    if (inimigo.vida > 0 && toca && jogador.invulneravel === 0) {
      jogador.vida = Math.max(0, jogador.vida - tipo.dano);
      jogador.invulneravel = 1;
      mover(jogador, paraX / distancia * 8, paraY / distancia * 8);
      SONS.dano();
    }
  }

  for (const morto of inimigos.filter((i) => i.vida <= 0)) {
    efeitos.push({ tipo: morto.tipo, x: morto.x, y: morto.y, tempo: 0 });
    aoDerrotar(morto);
  }
  inimigos = inimigos.filter((i) => i.vida > 0);
}

// Recorta um quadro da folha e desenha-o com os pés no sítio certo
function desenharQuadro(ctx, camara, tipo, quem, coluna, linha) {
  const { folha, largura, altura, pes } = TIPOS[tipo];
  const x = Math.round(quem.x + 6 - largura / 2) - camara.x;
  const y = Math.round(quem.y + 14 - pes) - camara.y;
  ctx.drawImage(folha, coluna * largura, linha * altura, largura, altura, x, y, largura, altura);
}

function desenharInimigo(ctx, camara, inimigo) {
  const tipo = TIPOS[inimigo.tipo];
  const brilha = inimigo.ferido > 0 || (inimigo.investida === 1 && Math.floor(inimigo.relogio * 10) % 2);
  const sombra = 12 * tipo.escala;
  pixel(ctx, Math.round(inimigo.x + 6 - sombra / 2) - camara.x, Math.round(inimigo.y) + 12 - camara.y, sombra, 3, '#0004');
  desenharQuadro(ctx, camara, inimigo.tipo, inimigo,
    Math.floor(inimigo.animacao) % 4, inimigo.virado + (brilha ? 2 : 0));
}

function desenharEfeito(ctx, camara, efeito) {
  desenharQuadro(ctx, camara, efeito.tipo, efeito, Math.floor(efeito.tempo / DURACAO_MORTE * 4), 4);
}
