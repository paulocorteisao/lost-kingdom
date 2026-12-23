// ui.js — interface: HUD, notificações e ecrãs (menu, pausa, inventário...)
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

// ---------- Ícones em pixel art (8x8) ----------
const CORES_ICONE = { k: '#1a1208', r: '#d9443a', R: '#ff9a90', o: '#f4c64a', O: '#b98a1c', w: '#f4f0e0', g: '#9aa6ae', c: '#7ef2ff', C: '#2f9fb8', b: '#7a5230' };
const ICONES = {
  coracao: ['.kk..kk.', 'krrkkrrk', 'krRrrrrk', 'krrrrrrk', '.krrrrk.', '..krrk..', '...kk...', '........'],
  moeda: ['..kkkk..', '.koooOk.', 'kowooOOk', 'kowooOOk', 'koooooOk', 'kooooOOk', '.kOOOOk.', '..kkkk..'],
  pocao: ['..kbbk..', '..kggk..', '..kwgk..', '.krrrrk.', 'krRrrrrk', 'krrrrrrk', '.krrrrk.', '..kkkk..'],
  espada: ['......kk', '.....kwk', '....kwgk', 'k..kwgk.', 'okkwgk..', '.kogk...', '.kbok...', 'kbk.ko..'],
  chave: ['.kkk....', 'kooOk...', 'ko.okkkk', 'koooooOk', '.kkkkoko', '....k.k.', '........', '........'],
  fragmento: ['...kk...', '..kcwk..', '.kccwCk.', 'kcccwCCk', 'kccccCCk', '.kccCCk.', '..kCCk..', '...kk...'],
};

function icone(nome, x, y, escala = 1, apagado = false) {
  ICONES[nome].forEach((linha, j) => {
    for (let i = 0; i < linha.length; i++) {
      const cor = CORES_ICONE[linha[i]];
      if (cor) pixel(ctx, x + i * escala, y + j * escala, escala, escala, apagado && linha[i] !== 'k' ? '#3d4438' : cor);
    }
  });
}

// ---------- HUD ----------
function desenharHUD() {
  painel(4, 4, 128, 40);
  icone('coracao', 9, 10);
  pixel(ctx, 21, 10, 105, 8, '#1a1208');
  pixel(ctx, 22, 11, 103, 6, '#3a1512');
  const vida = 103 * jogador.vida / jogador.vidaMaxima;
  pixel(ctx, 22, 11, vida, 6, '#d9443a');
  pixel(ctx, 22, 11, vida, 2, '#ff7a6e');
  texto(`${jogador.vida}/${jogador.vidaMaxima}`, 73, 10, '#fff', 'center', 7);

  icone('moeda', 9, 23);
  texto(String(jogador.moedas), 20, 23, '#f4c64a');
  icone('pocao', 44, 23);
  texto(String(jogador.pocoes), 55, 23, '#9fe08a');
  icone('espada', 74, 23);
  texto(String(jogador.espada), 85, 23, '#dfe8ee');
  if (jogador.chave) icone('chave', 100, 23);

  // fragmentos reunidos e nível atual
  for (let i = 0; i < 3; i++) icone('fragmento', 9 + i * 11, 33, 1, i >= jogador.artefactos);
  texto(`Nível ${estado.nivel + 1}/3`, 126, 34, '#d9c27a', 'right', 7);

  const nivel = NIVEIS[estado.nivel], m = nivel.missao;
  const linhas = [
    [nivel.nome, '#f0e3b0'],
    [objetivoAtual(), '#e4e8d4'],
    [estado.missaoFeita ? 'Missão concluída' : `Missão: ${Math.min(estado.mortos, m.matar)}/${m.matar} criaturas`, '#a9b89a'],
  ];
  ctx.font = 'bold 8px monospace';
  const largura = Math.ceil(Math.max(...linhas.map(([t]) => ctx.measureText(t).width))) + 14;
  painel(VISTA_LARGURA - largura - 4, 4, largura, 38);
  linhas.forEach(([t, cor], i) => texto(t, VISTA_LARGURA - 11, 9 + i * 10, cor, 'right'));

  const chefe = inimigos.find((i) => i.tipo === 'guardiao');
  if (chefe && Math.hypot(chefe.x - jogador.x, chefe.y - jogador.y) < 180) {
    painel(94, VISTA_ALTURA - 30, 212, 26);
    texto('GUARDIÃO', VISTA_LARGURA / 2, VISTA_ALTURA - 25, '#ffb02e', 'center');
    pixel(ctx, 100, VISTA_ALTURA - 14, 200, 6, '#3a1512');
    pixel(ctx, 100, VISTA_ALTURA - 14, 200 * chefe.vida / TIPOS.guardiao.vida, 6, '#ffb02e');
  }
}

// ---------- Notificações ----------
function desenharAvisos() {
  estado.avisos.forEach((aviso, i) => {
    ctx.font = 'bold 8px monospace';
    const largura = Math.ceil(ctx.measureText(aviso.texto).width) + (aviso.icone ? 26 : 14);
    // entra a deslizar e desaparece aos poucos
    const x = Math.round((VISTA_LARGURA - largura) / 2);
    const y = 50 + i * 18 - Math.round(Math.max(0, aviso.tempo - 2.6) * 40);
    ctx.globalAlpha = Math.min(1, aviso.tempo * 2);
    painel(x, y, largura, 16);
    if (aviso.icone) icone(aviso.icone, x + 6, y + 4);
    texto(aviso.texto, x + (aviso.icone ? 19 : 7), y + 4, '#ffe58a');
    ctx.globalAlpha = 1;
  });
}

// ---------- Ecrãs ----------
function escurecer() { pixel(ctx, 0, 0, VISTA_LARGURA, VISTA_ALTURA, '#000b'); }

function ecraCentral(titulo, linhas, cor = '#d9c27a') {
  escurecer();
  const meio = VISTA_LARGURA / 2;
  painel(40, 36, 320, 178);
  texto(titulo, meio, 50, cor, 'center', 22);
  pixel(ctx, meio - 60, 80, 120, 1, '#c9a95c');
  linhas.forEach((l, i) => texto(l, meio, 92 + i * 14, '#e4e8d4', 'center'));
}

function desenharMenu(tempo) {
  pixel(ctx, 0, 0, VISTA_LARGURA, VISTA_ALTURA, '#0006');
  const meio = VISTA_LARGURA / 2;
  const flutua = Math.round(Math.sin(tempo / 400) * 3);
  icone('fragmento', meio - 12, 18 + flutua, 3);
  texto('LOST KINGDOM', meio + 2, 52, '#5a3d10', 'center', 34);
  texto('LOST KINGDOM', meio, 50, '#f0d27a', 'center', 34);
  texto('O Coração de Aldária', meio, 88, '#bfe9e0', 'center', 10);

  painel(90, 112, 220, 46);
  const pisca = Math.floor(tempo / 500) % 2 ? '#fff' : '#f0d27a';
  texto(temGravacao() ? '▶ ENTER ou toque: continuar' : '▶ ENTER ou toque: começar', meio, 121, pisca, 'center', 9);
  texto(temGravacao() ? 'N: novo jogo' : 'Reúne os três fragmentos', meio, 140, '#a9b89a', 'center');

  painel(46, 182, 308, 34);
  texto('WASD/setas: andar   ESPAÇO: atacar   E: falar', meio, 189, '#d8ddc8', 'center', 7);
  texto('I: inventário   ESC: pausa   M: som', meio, 201, '#d8ddc8', 'center', 7);
}

function desenharInventario() {
  ecraCentral('INVENTÁRIO', []);
  const itens = [
    ['espada', `Espada de nível ${jogador.espada}`],
    ['moeda', `${jogador.moedas} moedas`],
    ['pocao', `Poções: ${jogador.pocoes} (tecla 1 para usar)`],
    ['chave', jogador.chave ? 'Chave da câmara' : 'Sem chave'],
    ['fragmento', `${jogador.artefactos}/3 fragmentos do Coração`],
  ];
  itens.forEach(([nome, descricao], i) => {
    painel(96, 90 + i * 20, 20, 18);
    icone(nome, 102, 95 + i * 20, 1, (nome === 'chave' && !jogador.chave) || (nome === 'fragmento' && !jogador.artefactos));
    texto(descricao, 124, 95 + i * 20);
  });
  texto('I ou toque: voltar', VISTA_LARGURA / 2, 196, '#a9b89a', 'center');
}

// Uma página de história, em texto corrido
function paginaDeHistoria(paginas) {
  escurecer();
  painel(30, 60, 340, 130);
  icone('fragmento', VISTA_LARGURA / 2 - 8, 68, 2);
  paragrafo(paginas[estado.pagina], 44, 96, 312);
  texto(`${estado.pagina + 1}/${paginas.length}`, 44, 172, '#a9b89a');
  texto('ENTER ou toque: continuar', 356, 172, '#a9b89a', 'right');
}

function desenharDialogo() {
  const npc = NIVEIS[estado.nivel].npc;
  painel(20, 162, 360, 80);
  texto(npc.nome, 30, 170, '#f4c64a');
  if (estado.fala < npc.falas.length) {
    paragrafo(npc.falas[estado.fala], 30, 184, 336);
    texto('E / ENTER / toque: continuar', 370, 228, '#a9b89a', 'right', 7);
  } else {
    icone('espada', 30, 186);
    texto(`1: melhorar espada (${precoEspada()})`, 43, 186);
    icone('pocao', 30, 200);
    texto('2: comprar poção (5 moedas)', 43, 200);
    icone('moeda', 30, 214);
    texto(`Tens ${jogador.moedas} moedas`, 43, 214, '#f4c64a');
    texto('E / ENTER / toque: sair', 370, 228, '#a9b89a', 'right', 7);
  }
}

function desenharEcra(tempo) {
  const e = estado.ecra;
  if (e === 'menu') desenharMenu(tempo);
  else if (e === 'historia') {
    paginaDeHistoria(HISTORIA_INICIO);
    texto('ESC: saltar', VISTA_LARGURA / 2, 200, '#a9b89a', 'center');
  } else if (e === 'epilogo') paginaDeHistoria(HISTORIA_FIM);
  else {
    desenharHUD();
    desenharAvisos();
    if (e === 'dialogo') desenharDialogo();
    else if (e === 'inventario') desenharInventario();
    else if (e === 'pausa') {
      ecraCentral('PAUSA', ['ESC ou toque: continuar', 'I: inventário (depois de continuar)', `M: som ${MODOS_SOM[modoSom]}`]);
    } else if (e === 'derrota') {
      ecraCentral('FOSTE DERROTADO', ['A floresta ainda espera por ti.', '', 'ENTER ou toque: repetir o nível'], '#e0665c');
    } else if (e === 'nivel') {
      ecraCentral('NÍVEL ' + (estado.nivel + 1), [NIVEIS[estado.nivel].nome, HISTORIA_NIVEL[estado.nivel], '', 'ENTER ou toque: avançar']);
    } else if (e === 'vitoria') {
      ecraCentral('VITÓRIA!', [
        'Reuniste o Coração do Reino.',
        'Aldária pode finalmente descansar.',
        '',
        `Moedas: ${jogador.moedas}   Tempo: ${formatarTempo(estado.tempo)}`,
        estado.recorde ? `Melhor tempo: ${formatarTempo(estado.recorde)}` : '',
        'ENTER ou toque: menu',
      ]);
    }
  }
  if (estado.escuro > 0) { // transição suave entre áreas
    ctx.globalAlpha = Math.min(1, estado.escuro);
    pixel(ctx, 0, 0, VISTA_LARGURA, VISTA_ALTURA, '#05080a');
    ctx.globalAlpha = 1;
  }
}

function formatarTempo(segundos) {
  return `${Math.floor(segundos / 60)}:${String(Math.floor(segundos % 60)).padStart(2, '0')}`;
}
