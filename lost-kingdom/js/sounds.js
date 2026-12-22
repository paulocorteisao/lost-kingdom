// sounds.js — efeitos sonoros criados com a Web Audio API (sem ficheiros)
let audio = null;
let somLigado = true;

// Os navegadores só permitem som depois de uma ação do jogador
function ligarAudio() {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch (erro) {
    audio = null;
  }
}

function nota(frequencia, duracao, tipo = 'square', atraso = 0) {
  if (!audio || !somLigado) return;
  const inicio = audio.currentTime + atraso;
  const oscilador = audio.createOscillator();
  const volume = audio.createGain();
  oscilador.type = tipo;
  oscilador.frequency.value = frequencia;
  volume.gain.setValueAtTime(0.06, inicio);
  volume.gain.exponentialRampToValueAtTime(0.001, inicio + duracao);
  oscilador.connect(volume).connect(audio.destination);
  oscilador.start(inicio);
  oscilador.stop(inicio + duracao);
}

const SONS = {
  espada: () => nota(220, 0.08, 'sawtooth'),
  acerto: () => nota(130, 0.12),
  dano: () => nota(80, 0.25, 'sawtooth'),
  moeda: () => { nota(880, 0.07); nota(1320, 0.1, 'square', 0.07); },
  item: () => [523, 659, 784, 1046].forEach((f, i) => nota(f, 0.15, 'triangle', i * 0.1)),
  derrota: () => [330, 262, 196, 131].forEach((f, i) => nota(f, 0.3, 'triangle', i * 0.2)),
};
