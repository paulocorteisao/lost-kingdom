// ui.js — barra de vida, mensagens e ecrãs (menu, pausa, inventário...)
function texto(t, x, y, cor = '#f4ecd0', alinhar = 'left', tamanho = 8) {
  ctx.font = `bold ${tamanho}px monospace`;
  ctx.textAlign = alinhar;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#000c';
  ctx.fillText(t, x + 1, y + 1);
  ctx.fillStyle = cor;
  ctx.fillText(t, x, y);
}

// Escreve um texto longo em várias linhas
function paragrafo(t, x, y, largura) {
  ctx.font = 'bold 8px monospace';
  let linha = '';
  for (const palavra of t.split(' ')) {
    if (ctx.measureText(linha + palavra).width > largura && linha) {
      texto(linha, x, y);
      linha = '';
      y += 11;
    }
    linha += palavra + ' ';
  }
  texto(linha, x, y);
}

function painel(x, y, l, a) {
  pixel(ctx, x, y, l, a, '#c9a95c');
  pixel(ctx, x + 2, y + 2, l - 4, a - 4, '#1c2416');
}

function desenharHUD() {
  painel(4, 4, 108, 30);
  pixel(ctx, 10, 10, 96, 8, '#3a1512');
  pixel(ctx, 10, 10, 96 * jogador.vida / jogador.vidaMaxima, 8, '#d9443a');
  texto(`${jogador.vida}/${jogador.vidaMaxima}`, 58, 10, '#fff', 'center', 7);
  texto(`Moedas ${jogador.moedas}`, 10, 21, '#f4c64a');
  texto(`Poções ${jogador.pocoes}`, 64, 21, '#9fe08a');

  const nivel = NIVEIS[estado.nivel];
  texto(nivel.nome, VISTA_LARGURA - 6, 6, '#f0e3b0', 'right');
  texto(objetivoAtual(), VISTA_LARGURA - 6, 17, '#d8ddc8', 'right');
  const m = nivel.missao;
  texto(estado.missaoFeita ? 'Missão concluída' : `Missão: ${Math.min(estado.mortos, m.matar)}/${m.matar} criaturas`,
    VISTA_LARGURA - 6, 28, '#a9b89a', 'right');

  const chefe = inimigos.find((i) => i.tipo === 'guardiao');
  if (chefe && Math.hypot(chefe.x - jogador.x, chefe.y - jogador.y) < 180) {
    texto('GUARDIÃO', VISTA_LARGURA / 2, VISTA_ALTURA - 24, '#ffb02e', 'center');
    pixel(ctx, 100, VISTA_ALTURA - 12, 200, 6, '#3a1512');
    pixel(ctx, 100, VISTA_ALTURA - 12, 200 * chefe.vida / TIPOS.guardiao.vida, 6, '#ffb02e');
  }
}

function escurecer() { pixel(ctx, 0, 0, VISTA_LARGURA, VISTA_ALTURA, '#000b'); }

function ecraCentral(titulo, linhas, cor = '#d9c27a') {
  escurecer();
  const meio = VISTA_LARGURA / 2;
  texto(titulo, meio, 50, cor, 'center', 24);
  linhas.forEach((l, i) => texto(l, meio, 100 + i * 14, '#e4e8d4', 'center'));
}

function desenharEcra() {
  if (estado.ecra === 'menu') {
    ecraCentral('LOST KINGDOM', [
      'Recupera os 3 artefactos do reino perdido',
      '',
      temGravacao() ? 'ENTER ou toque: continuar    N: novo jogo' : 'ENTER ou toque: começar',
      '',
      'WASD/setas: andar   ESPAÇO: atacar   E: falar',
      'I: inventário   ESC: pausa   M: som',
    ]);
    return;
  }
  desenharHUD();
  if (estado.aviso.tempo > 0) texto(estado.aviso.texto, VISTA_LARGURA / 2, 48, '#ffe58a', 'center');

  if (estado.ecra === 'dialogo') {
    const npc = NIVEIS[estado.nivel].npc;
    painel(20, 162, 360, 80);
    texto(npc.nome, 30, 170, '#f4c64a');
    if (estado.fala < npc.falas.length) {
      paragrafo(npc.falas[estado.fala], 30, 184, 336);
      texto('E / ENTER / toque: continuar', 370, 228, '#a9b89a', 'right', 7);
    } else {
      texto(`1: melhorar espada (${precoEspada()})`, 30, 186);
      texto('2: comprar poção (5 moedas)', 30, 200);
      texto(`Tens ${jogador.moedas} moedas`, 30, 214, '#f4c64a');
      texto('E / ENTER / toque: sair', 370, 228, '#a9b89a', 'right', 7);
    }
  } else if (estado.ecra === 'inventario') {
    ecraCentral('INVENTÁRIO', [
      `Espada: nível ${jogador.espada}`,
      `Moedas: ${jogador.moedas}`,
      `Poções: ${jogador.pocoes}   (tecla 1 para usar)`,
      `Chave: ${jogador.chave ? 'sim' : 'não'}`,
      `Artefactos: ${jogador.artefactos}/3`,
      '',
      'I ou toque: voltar',
    ]);
  } else if (estado.ecra === 'pausa') {
    ecraCentral('PAUSA', ['ESC ou toque: continuar', `M: som ${somLigado ? 'ligado' : 'desligado'}`]);
  } else if (estado.ecra === 'derrota') {
    ecraCentral('FOSTE DERROTADO', ['ENTER ou toque: repetir o nível'], '#e0665c');
  } else if (estado.ecra === 'nivel') {
    ecraCentral('NÍVEL ' + (estado.nivel + 1), [NIVEIS[estado.nivel].nome, '', 'ENTER ou toque: avançar']);
  } else if (estado.ecra === 'vitoria') {
    ecraCentral('VITÓRIA!', [
      'Reuniste os três artefactos.',
      'O segredo do reino perdido é teu.',
      '',
      `Moedas: ${jogador.moedas}   Tempo: ${formatarTempo(estado.tempo)}`,
      estado.recorde ? `Melhor tempo: ${formatarTempo(estado.recorde)}` : '',
      'ENTER ou toque: menu',
    ]);
  }
}

function formatarTempo(segundos) {
  return `${Math.floor(segundos / 60)}:${String(Math.floor(segundos % 60)).padStart(2, '0')}`;
}
