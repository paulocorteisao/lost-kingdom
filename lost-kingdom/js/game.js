// game.js — regras: estado, níveis, objetos, gravação e ciclo principal
const estado = {
  ecra: 'menu', nivel: 0, tempo: 0, recorde: 0,
  mortos: 0, missaoFeita: false, fala: 0,
  aviso: { texto: '', tempo: 0 },
  objetos: [], npc: null,
};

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
  jogador.ataque = jogador.espera = jogador.invulneravel = jogador.tempoMorte = 0;
  jogador.aAndar = false;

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
  efeitos = [];
  for (const [tipo, quantos] of Object.entries(nivel.inimigos)) {
    for (let i = 0; i < quantos; i++) inimigos.push(criarInimigo(tipo, ...sortear()));
  }
  if (nivel.chefe) inimigos.push(criarInimigo('guardiao', ...nivel.chefe));
  centrarCamara();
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
  if (estado.ecra === 'morrer') { // deixa ver a animação antes do ecrã de derrota
    jogador.tempoMorte += dt;
    if (jogador.tempoMorte > 1.4) estado.ecra = 'derrota';
    return;
  }
  if (estado.ecra !== 'jogo') return;

  estado.tempo += dt;
  estado.aviso.tempo -= dt;
  atualizarJogador(dt);
  atualizarInimigos(dt);
  abrirPortas();
  apanharObjetos();
  atualizarCamara(dt);
  if (jogador.vida <= 0 && estado.ecra === 'jogo') {
    estado.ecra = 'morrer';
    jogador.invulneravel = jogador.ataque = 0;
    SONS.derrota();
  }
}

let tempoAnterior = 0;
function ciclo(tempo) {
  const dt = Math.min(0.05, (tempo - tempoAnterior) / 1000);
  tempoAnterior = tempo;
  atualizar(dt);
  desenhar(tempo);
  requestAnimationFrame(ciclo);
}
