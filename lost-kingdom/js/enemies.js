// enemies.js — criaturas: comportamento, dano e desenho
const TIPOS = {
  slime: {
    vida: 2, dano: 10, velocidade: 28, visao: 70, escala: 1,
    cores: { a: '#7ad15a', b: '#47913a', e: '#132010' },
    sprite: ['............', '............', '............', '............', '....aaaa....', '..aaaaaaaa..',
      '.aaaaaaaaaa.', '.aaeaaaaeaa.', 'aaaeaaaaeaaa', 'aaaaaaaaaaaa', 'abbbbbbbbbba', '.bbbbbbbbbb.'],
  },
  esqueleto: {
    vida: 4, dano: 16, velocidade: 40, visao: 100, escala: 1,
    cores: { a: '#e6e2d0', b: '#a8a390', e: '#b3261e' },
    sprite: ['...aaaaaa...', '..aaaaaaaa..', '..aeeaaeea..', '..aaaaaaaa..', '...abababa..', '....aaaa....',
      '..bbaaaabb..', '..a.abba.a..', '..a.aaaa.a..', '....bbbb....', '...aa..aa...', '...bb..bb...'],
  },
  guardiao: {
    vida: 40, dano: 24, velocidade: 34, visao: 150, escala: 2.5,
    cores: { a: '#8a8d7c', b: '#55584c', e: '#ffb02e' },
    sprite: ['..b......b..', '..bb....bb..', '...aaaaaa...', '..aeeaaeea..', '..aaaaaaaa..', '.bbaabbaabb.',
      'aabaaaaaabaa', 'aa.abeeba.aa', 'bb.aaeeaa.bb', '...aaaaaa...', '...aa..aa...', '..bbb..bbb..'],
  },
};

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
  };
}

function centro(inimigo) {
  const e = TIPOS[inimigo.tipo].escala;
  return { x: inimigo.x + 6, y: inimigo.y + 13 - 5 * e, raio: 6 * e };
}

function atualizarInimigos(dt) {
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

  for (const morto of inimigos.filter((i) => i.vida <= 0)) aoDerrotar(morto);
  inimigos = inimigos.filter((i) => i.vida > 0);
}

function desenharInimigos(ctx, camara) {
  for (const inimigo of inimigos) {
    const tipo = TIPOS[inimigo.tipo];
    const lado = 12 * tipo.escala;
    const x = Math.round(inimigo.x + 6 - lado / 2 - camara.x);
    const y = Math.round(inimigo.y + 14 - lado - camara.y);
    const brilha = inimigo.ferido > 0 || (inimigo.investida === 1 && Math.floor(inimigo.relogio * 10) % 2);
    pixel(ctx, x + lado * 0.15, y + lado - 1, lado * 0.7, 2, '#0005');
    tipo.sprite.forEach((linha, j) => {
      for (let i = 0; i < 12; i++) {
        const cor = tipo.cores[linha[i]];
        if (cor) pixel(ctx, x + i * tipo.escala, y + j * tipo.escala, Math.ceil(tipo.escala), Math.ceil(tipo.escala), brilha ? '#fff' : cor);
      }
    });
  }
}
