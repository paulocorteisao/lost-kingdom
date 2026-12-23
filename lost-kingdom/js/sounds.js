// sounds.js — efeitos, ambiente e música, tudo criado com a Web Audio API
let audio = null;
let saida, canalEfeitos, canalMusica, canalAmbiente; // "misturadores" de volume
let ruidoBase;                                       // 1 segundo de ruído branco
let modoSom = 0;                                     // 0 tudo · 1 sem música · 2 sem som
const MODOS_SOM = ['ligado', 'sem música', 'desligado'];

// Os navegadores só permitem som depois de uma ação do jogador
function ligarAudio() {
  try {
    if (!audio) criarAudio();
    if (audio.state === 'suspended') audio.resume();
  } catch (erro) {
    audio = null;
  }
}

function criarCanal(volume) {
  const canal = audio.createGain();
  canal.gain.value = volume;
  canal.connect(saida);
  return canal;
}

function criarAudio() {
  audio = new (window.AudioContext || window.webkitAudioContext)();
  saida = audio.createGain();
  saida.connect(audio.destination);
  canalEfeitos = criarCanal(1);
  canalMusica = criarCanal(0.7);
  canalAmbiente = criarCanal(0.8);

  ruidoBase = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const dados = ruidoBase.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;

  criarVento();
  aplicarModo();
}

function aplicarModo() {
  if (!audio) return;
  saida.gain.value = modoSom === 2 ? 0 : 1;
  canalMusica.gain.value = modoSom === 0 ? 0.7 : 0;
}
function alternarSom() {
  modoSom = (modoSom + 1) % 3;
  aplicarModo();
}

// Se o separador ficar escondido, o som pára
document.addEventListener('visibilitychange', () => {
  if (!audio) return;
  if (document.hidden) audio.suspend();
  else audio.resume();
});

// ---------- Peças básicas ----------
// Volume que sobe depressa e desce até quase zero
function envelope(canal, inicio, duracao, volume, ataque = 0.005) {
  const ganho = audio.createGain();
  ganho.gain.setValueAtTime(0.0001, inicio);
  ganho.gain.linearRampToValueAtTime(volume, inicio + ataque);
  ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);
  ganho.connect(canal);
  return ganho;
}

// Uma nota; "destino" permite deslizar a frequência
function nota(freq, duracao, { tipo = 'square', atraso = 0, volume = 0.06, destino, canal, ataque } = {}) {
  if (!audio) return;
  const inicio = audio.currentTime + atraso;
  const o = audio.createOscillator();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, inicio);
  if (destino) o.frequency.exponentialRampToValueAtTime(destino, inicio + duracao);
  o.connect(envelope(canal || canalEfeitos, inicio, duracao, volume, ataque));
  o.start(inicio);
  o.stop(inicio + duracao);
}

// Ruído filtrado: serve para passos, golpes de espada, pancadas...
function chiado(duracao, freq, { volume = 0.1, destino, filtro = 'bandpass', atraso = 0 } = {}) {
  if (!audio) return;
  const inicio = audio.currentTime + atraso;
  const fonte = audio.createBufferSource();
  fonte.buffer = ruidoBase;
  const f = audio.createBiquadFilter();
  f.type = filtro;
  f.frequency.setValueAtTime(freq, inicio);
  if (destino) f.frequency.exponentialRampToValueAtTime(destino, inicio + duracao);
  fonte.connect(f).connect(envelope(canalEfeitos, inicio, duracao, volume));
  fonte.start(inicio, Math.random() * 0.5, duracao);
}

// ---------- Efeitos ----------
const SONS = {
  espada: () => chiado(0.16, 700, { volume: 0.22, destino: 4000 }),
  acerto: () => { chiado(0.1, 900, { volume: 0.25, filtro: 'lowpass' }); nota(180, 0.12, { destino: 60, volume: 0.1 }); },
  dano: () => { nota(220, 0.28, { tipo: 'sawtooth', destino: 55, volume: 0.1 }); chiado(0.15, 500, { volume: 0.18, filtro: 'lowpass' }); },
  moeda: () => { nota(988, 0.08); nota(1319, 0.22, { atraso: 0.07 }); },
  item: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, 0.3, { tipo: 'triangle', atraso: i * 0.09, volume: 0.12 })),
  derrota: () => [330, 262, 196, 131].forEach((f, i) => nota(f, 0.45, { tipo: 'triangle', atraso: i * 0.24, volume: 0.12 })),
  // o som do passo depende do chão que se pisa
  passo: (chao) => {
    if (chao === 's') chiado(0.06, 2200, { volume: 0.07 });
    else if (chao === 'p') chiado(0.07, 700, { volume: 0.09, filtro: 'lowpass' });
    else chiado(0.09, 3200, { volume: 0.035, filtro: 'highpass' }); // relva
  },
};

// ---------- Ambiente ----------
let filtroVento;
function criarVento() {
  const fonte = audio.createBufferSource();
  fonte.buffer = ruidoBase;
  fonte.loop = true;
  filtroVento = audio.createBiquadFilter();
  filtroVento.type = 'lowpass';
  filtroVento.frequency.value = 400;
  const volume = audio.createGain();
  volume.gain.value = 0.035;
  fonte.connect(filtroVento).connect(volume).connect(canalAmbiente);
  fonte.start();
}

// Sons que aparecem de vez em quando, diferentes em cada nível
const AMBIENTES = [
  { vento: 450, pausa: 2.5, som() { // pássaros
    const base = 2200 + Math.random() * 900;
    for (let i = 0; i < 3; i++) {
      nota(base, 0.09, { tipo: 'sine', atraso: i * 0.13, destino: base * 1.35, volume: 0.025, canal: canalAmbiente });
    }
  } },
  { vento: 300, pausa: 2, som() { // gotas nas ruínas, com eco
    const base = 900 + Math.random() * 500;
    [0, 0.22, 0.44].forEach((atraso, i) => {
      nota(base, 0.12, { tipo: 'sine', atraso, destino: base * 0.6, volume: 0.035 / (i + 1), canal: canalAmbiente });
    });
  } },
  { vento: 180, pausa: 4, som() { // um ronco antigo
    nota(55, 2.2, { tipo: 'sine', volume: 0.12, destino: 45, ataque: 0.6, canal: canalAmbiente });
  } },
];

// ---------- Música (composições originais) ----------
// Os números são meios-tons acima de lá (220 Hz); null é uma pausa
const MUSICAS = [
  { tempo: 0.34, baixo: [0, -4, -7, -5], // floresta: calma e curiosa
    melodia: [12, null, 15, 19, 17, null, 15, null, 8, null, 12, 15, 17, 15, 12, null,
      5, null, 8, 12, 15, null, 12, null, 7, null, 10, 14, 12, null, null, null] },
  { tempo: 0.4, baixo: [-5, -4, -9, -5], // fortaleza: tensa
    melodia: [7, null, null, 10, 8, 7, null, null, 8, null, 12, null, 11, null, null, null,
      3, null, null, 7, 8, null, 7, null, 7, 10, 14, null, 11, null, null, null] },
  { tempo: 0.24, baixo: [-12, -11, -7, -5], // santuário: combate
    melodia: [0, 0, 12, null, 0, 0, 13, null, 1, 1, 13, null, 1, 1, 12, null,
      5, 5, 17, null, 5, 8, 12, null, 7, 7, 19, 17, 15, 14, 11, null] },
];
const frequencia = (meiosTons) => 220 * 2 ** (meiosTons / 12);

let passoMusica = 0, proximaNota = 0, proximoAmbiente = 0;

// Chamada em cada frame: agenda as próximas notas um pouco antes de soarem
function atualizarAudio(nivel) {
  if (!audio || audio.state !== 'running') return;
  const agora = audio.currentTime;
  const musica = MUSICAS[nivel];
  if (proximaNota < agora) proximaNota = agora + 0.05;

  while (proximaNota < agora + 0.2) {
    const i = passoMusica % musica.melodia.length;
    const atraso = proximaNota - agora;
    if (musica.melodia[i] !== null) {
      nota(frequencia(musica.melodia[i]), musica.tempo * 1.8,
        { tipo: 'triangle', atraso, volume: 0.05, canal: canalMusica, ataque: 0.02 });
    }
    if (i % 4 === 0) { // baixo: uma nota grave a cada 4 passos
      nota(frequencia(musica.baixo[Math.floor(i / 8) % 4] - 12), musica.tempo * 3.8,
        { tipo: 'sine', atraso, volume: 0.09, canal: canalMusica, ataque: 0.04 });
    }
    proximaNota += musica.tempo;
    passoMusica++;
  }

  const ambiente = AMBIENTES[nivel];
  filtroVento.frequency.setTargetAtTime(ambiente.vento + Math.sin(agora * 0.4) * 140, agora, 0.3);
  if (agora > proximoAmbiente) {
    ambiente.som();
    proximoAmbiente = agora + ambiente.pausa + Math.random() * 3;
  }
}
