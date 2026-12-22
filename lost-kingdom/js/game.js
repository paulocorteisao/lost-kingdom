// game.js — estado do jogo, níveis, objetos, gravação e ciclo principal
const canvas = document.getElementById('jogo');
const ctx = canvas.getContext('2d');
const ZOOM = 2; // o canvas tem 800x500: vemos 400x250 píxeis do mundo
const VISTA_LARGURA = canvas.width / ZOOM;
const VISTA_ALTURA = canvas.height / ZOOM;
const camara = { x: 0, y: 0 };

const estado = {
  ecra: 'menu', nivel: 0, tempo: 0, recorde: 0,
  mortos: 0, missaoFeita: false, fala: 0,
  aviso: { texto: '', tempo: 0 },
  objetos: [], npc: null,
};

function limitar(valor, minimo, maximo) {
  return Math.max(minimo, Math.min(maximo, valor));
}
function avisar(t) { estado.aviso = { texto: t, tempo: 2.5 }; }

// ---------- Gravação (LocalStorage) ----------
const CHAVE_GRAVACAO = 'lost-kingdom';
const CHAVE_RECORDE = 'lost-kingdom-recorde';
let inicioDoNivel = null; // cópia do jogador no começo do nível

function ler(chave) {
  try { return JSON.parse(localStorage.getItem(chave)); } catch (erro) { return null; }
}
function escrever(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (erro) { /* sem gravação */ }
}
function temGravacao() { return inicioDoNivel !== null || ler(CHAVE_GRAVACAO) !== null; }

function guardar() {
  const { vidaMaxima, moedas, espada, pocoes, artefactos } = jogador;
  inicioDoNivel = { nivel: estado.nivel, tempo: estado.tempo, vidaMaxima, moedas, espada, pocoes, artefactos };
  escrever(CHAVE_GRAVACAO, inicioDoNivel);
}

// ---------- Níveis ----------
// Todos os tiles a que se consegue chegar a pé a partir do início
function tilesLivres(inicio) {
  const vistos = new Set(), fila = [inicio], livres = [];
  while (fila.length) {
    const [c, l] = fila.pop();
    if (vistos.has(c + ',' + l) || eSolido(c, l)) continue;
    vistos.add(c + ',' + l);
    livres.push([c, l]);
    fila.push([c + 1, l], [c - 1, l], [c, l + 1], [c, l - 1]);
  }
  return livres;
}

function objeto(tipo, [coluna, linha]) {
  return { tipo, x: coluna * TILE + 8, y: linha * TILE + 8 };
}

function carregarNivel(numero) {
  const nivel = NIVEIS[numero];
  estado.nivel = numero;
  estado.mortos = 0;
  estado.missaoFeita = false;
  estado.aviso = { texto: '', tempo: 0 };
  MAPA = nivel.mapa.slice();
  prepararMapa();

  jogador.x = nivel.inicio[0] * TILE + 2;
  jogador.y = nivel.inicio[1] * TILE;
  jogador.direcao = 'down';
  jogador.vida = jogador.vidaMaxima;
  jogador.chave = false;
  jogador.ataque = jogador.espera = jogador.invulneravel = 0;

  estado.npc = objeto('npc', nivel.npc.pos);
  estado.objetos = [];
  if (nivel.artefacto) estado.objetos.push(objeto('artefacto', nivel.artefacto));
  if (nivel.chave) estado.objetos.push(objeto('chave', nivel.chave));
  if (nivel.portal) estado.objetos.push(objeto('portal', nivel.portal));

  // Moedas e inimigos: só em sítios alcançáveis e longe do início
  semente = 99 + numero;
  const livres = tilesLivres(nivel.inicio).filter(([c, l]) =>
    Math.hypot(c - nivel.inicio[0], l - nivel.inicio[1]) > 7);
  const sortear = () => livres.splice(Math.floor(aleatorio() * livres.length), 1)[0];

  for (let i = 0; i < nivel.moedas; i++) estado.objetos.push(objeto('moeda', sortear()));
  inimigos = [];
  for (const [tipo, quantos] of Object.entries(nivel.inimigos)) {
    for (let i = 0; i < quantos; i++) inimigos.push(criarInimigo(tipo, ...sortear()));
  }
  if (nivel.chefe) inimigos.push(criarInimigo('guardiao', ...nivel.chefe));
  atualizarCamara();
}

function novoJogo() {
  Object.assign(jogador, { vidaMaxima: 100, moedas: 0, espada: 1, pocoes: 1, artefactos: 0 });
  estado.tempo = 0;
  carregarNivel(0);
  guardar();
  estado.ecra = 'nivel';
}

function continuarJogo() {
  const g = inicioDoNivel || ler(CHAVE_GRAVACAO);
  if (!g || !NIVEIS[g.nivel]) return novoJogo();
  const { nivel, tempo, ...dados } = g;
  Object.assign(jogador, dados);
  estado.tempo = tempo;
  carregarNivel(nivel);
  guardar();
  estado.ecra = 'nivel';
}

function vencer() {
  estado.ecra = 'vitoria';
  const anterior = ler(CHAVE_RECORDE);
  estado.recorde = anterior ? Math.min(anterior, estado.tempo) : estado.tempo;
  escrever(CHAVE_RECORDE, estado.recorde);
  inicioDoNivel = null;
  try { localStorage.removeItem(CHAVE_GRAVACAO); } catch (erro) { /* sem gravação */ }
}

// ---------- Regras ----------
function objetivoAtual() {
  const tem = (tipo) => estado.objetos.some((o) => o.tipo === tipo);
  if (NIVEIS[estado.nivel].chefe) return tem('artefacto') ? 'Apanha o artefacto!' : 'Derrota o Guardião';
  if (!tem('artefacto')) return 'Entra no portal';
  if (tem('chave')) return 'Encontra a chave';
  return 'Encontra o artefacto';
}

function aoDerrotar(inimigo) {
  estado.mortos++;
  const c = centro(inimigo);
  if (inimigo.tipo === 'guardiao') {
    estado.objetos.push({ tipo: 'artefacto', x: c.x, y: c.y });
    avisar('O Guardião caiu!');
  } else {
    // Cada criatura deixa uma moeda ou, às vezes, uma poção
    estado.objetos.push({ tipo: Math.random() < 0.2 ? 'pocao' : 'moeda', x: c.x, y: c.y });
  }
  const m = NIVEIS[estado.nivel].missao;
  if (!estado.missaoFeita && estado.mortos >= m.matar) {
    estado.missaoFeita = true;
    jogador.moedas += m.premio;
    avisar(`Missão concluída: +${m.premio} moedas`);
    SONS.item();
  }
}

function apanharObjetos() {
  for (const o of [...estado.objetos]) {
    if (Math.hypot(jogador.x + 6 - o.x, jogador.y + 9 - o.y) > 11) continue;
    if (o.tipo === 'portal') {
      if (estado.objetos.some((x) => x.tipo === 'artefacto')) {
        if (estado.aviso.tempo <= 0) avisar('O portal está fechado. Falta o artefacto.');
        continue;
      }
      carregarNivel(estado.nivel + 1);
      guardar();
      estado.ecra = 'nivel';
      return;
    }
    estado.objetos.splice(estado.objetos.indexOf(o), 1);
    if (o.tipo === 'moeda') { jogador.moedas++; SONS.moeda(); }
    if (o.tipo === 'pocao') { jogador.pocoes++; avisar('Poção! Tecla 1 para usar'); SONS.item(); }
    if (o.tipo === 'chave') { jogador.chave = true; avisar('Encontraste a chave!'); SONS.item(); }
    if (o.tipo === 'artefacto') {
      jogador.artefactos++;
      jogador.vidaMaxima += 20;
      jogador.vida = jogador.vidaMaxima;
      SONS.item();
      if (NIVEIS[estado.nivel].chefe) return vencer();
      avisar('Artefacto! +20 de vida. O portal abriu.');
    }
  }
}

// Encostar a uma porta com a chave abre-a
function abrirPortas() {
  const c = Math.floor((jogador.x + 6) / TILE), l = Math.floor((jogador.y + 11) / TILE);
  const perto = [[c + 1, l], [c - 1, l], [c, l + 1], [c, l - 1]].some(([a, b]) => MAPA[b]?.[a] === 'D');
  if (!perto) return;
  if (!jogador.chave) {
    if (estado.aviso.tempo <= 0) avisar('Porta trancada. Precisas da chave.');
    return;
  }
  MAPA = MAPA.map((linha) => linha.replaceAll('D', 's'));
  prepararMapa();
  avisar('A porta abriu-se!');
  SONS.item();
}

function pertoDoNPC() {
  return Math.hypot(jogador.x + 6 - estado.npc.x, jogador.y + 8 - estado.npc.y) < 24;
}
function precoEspada() {
  return jogador.espada >= 3 ? 'máximo' : `${jogador.espada * 15} moedas`;
}
function comprar(opcao) {
  if (opcao === 'um' && jogador.espada < 3 && jogador.moedas >= jogador.espada * 15) {
    jogador.moedas -= jogador.espada * 15;
    jogador.espada++;
    SONS.item();
  }
  if (opcao === 'dois' && jogador.moedas >= 5) {
    jogador.moedas -= 5;
    jogador.pocoes++;
    SONS.moeda();
  }
}

// ---------- Ações de um só toque ----------
function tratarAcao(acao) {
  const confirma = acao === 'confirmar' || acao === 'toque';
  if (acao === 'som') somLigado = !somLigado;

  switch (estado.ecra) {
    case 'menu':
      if (acao === 'novo') novoJogo();
      else if (confirma || acao === 'atacar') temGravacao() ? continuarJogo() : novoJogo();
      break;
    case 'nivel':
      if (confirma) estado.ecra = 'jogo';
      break;
    case 'jogo':
      if (acao === 'pausa') estado.ecra = 'pausa';
      else if (acao === 'inventario') estado.ecra = 'inventario';
      else if (acao === 'atacar') atacar();
      else if (acao === 'um') usarPocao();
      else if (acao === 'interagir' && pertoDoNPC()) { estado.fala = 0; estado.ecra = 'dialogo'; }
      break;
    case 'dialogo':
      if (acao === 'pausa') estado.ecra = 'jogo';
      else if (estado.fala >= NIVEIS[estado.nivel].npc.falas.length) {
        if (acao === 'um' || acao === 'dois') comprar(acao);
        else if (confirma || acao === 'interagir') estado.ecra = 'jogo';
      } else if (confirma || acao === 'interagir') estado.fala++;
      break;
    case 'pausa':
      if (acao === 'pausa' || confirma) estado.ecra = 'jogo';
      break;
    case 'inventario':
      if (acao === 'inventario' || acao === 'pausa' || confirma) estado.ecra = 'jogo';
      else if (acao === 'um') usarPocao();
      break;
    case 'derrota':
      if (confirma) continuarJogo();
      break;
    case 'vitoria':
      if (confirma) estado.ecra = 'menu';
      break;
  }
}

// ---------- Atualizar e desenhar ----------
function atualizar(dt) {
  for (const acao of carregadas.splice(0)) tratarAcao(acao);
  if (estado.ecra !== 'jogo') return;

  estado.tempo += dt;
  estado.aviso.tempo -= dt;
  atualizarJogador(dt);
  atualizarInimigos(dt);
  abrirPortas();
  apanharObjetos();
  if (jogador.vida <= 0 && estado.ecra === 'jogo') {
    estado.ecra = 'derrota';
    SONS.derrota();
  }
}

function atualizarCamara() {
  camara.x = Math.round(limitar(jogador.x + 6 - VISTA_LARGURA / 2, 0, COLUNAS * TILE - VISTA_LARGURA));
  camara.y = Math.round(limitar(jogador.y + 7 - VISTA_ALTURA / 2, 0, LINHAS * TILE - VISTA_ALTURA));
}

function desenharAgua(tempo) {
  for (let linha = 0; linha < LINHAS; linha++) {
    for (let coluna = 0; coluna < COLUNAS; coluna++) {
      if (MAPA[linha][coluna] !== 'w') continue;
      const x = coluna * TILE - camara.x, y = linha * TILE - camara.y;
      const onda = Math.floor(tempo / 250 + coluna * 5 + linha * 3) % 10;
      pixel(ctx, x + onda, y + 4, 4, 1, '#5c93aa');
      pixel(ctx, x + 9 - onda, y + 11, 5, 1, '#4a7f98');
    }
  }
}

function desenharObjetos(tempo) {
  const flutua = Math.round(Math.sin(tempo / 250) * 2);
  for (const o of estado.objetos) {
    const x = Math.round(o.x - camara.x), y = Math.round(o.y - camara.y);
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
}

function desenharNPC() {
  const x = Math.round(estado.npc.x - 6 - camara.x), y = Math.round(estado.npc.y - 8 - camara.y);
  pixel(ctx, x + 2, y + 13, 8, 2, '#0005');
  pixel(ctx, x + 2, y + 6, 8, 8, '#6d4a8c');
  pixel(ctx, x + 3, y + 1, 6, 6, '#e6b185');
  pixel(ctx, x + 2, y, 8, 2, '#d8d8d0');
  pixel(ctx, x + 3, y + 6, 6, 3, '#d8d8d0');
  pixel(ctx, x + 4, y + 3, 1, 1, '#23180f');
  pixel(ctx, x + 7, y + 3, 1, 1, '#23180f');
  texto(pertoDoNPC() ? 'E: falar' : '!', x + 6, y - 10, '#ffe58a', 'center');
}

function desenhar(tempo) {
  ctx.setTransform(ZOOM, 0, 0, ZOOM, 0, 0);
  ctx.imageSmoothingEnabled = false;
  atualizarCamara();
  ctx.drawImage(imagemMapa, -camara.x, -camara.y);
  desenharAgua(tempo);
  if (estado.ecra !== 'menu') {
    desenharObjetos(tempo);
    desenharNPC();
    desenharInimigos(ctx, camara);
    desenharJogador(ctx, camara);
  }
  desenharEcra();
}

let tempoAnterior = 0;
function ciclo(tempo) {
  const dt = Math.min(0.05, (tempo - tempoAnterior) / 1000);
  tempoAnterior = tempo;
  atualizar(dt);
  desenhar(tempo);
  requestAnimationFrame(ciclo);
}
