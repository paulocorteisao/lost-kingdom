// controls.js — teclado e botões tácteis
const teclas = {};        // direções que estão pressionadas
let carregadas = [];      // ações de um só toque (atacar, falar, ...)

const MAPA_TECLAS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'atacar', KeyE: 'interagir', Escape: 'pausa', KeyP: 'pausa',
  KeyI: 'inventario', KeyM: 'som', KeyN: 'novo', Enter: 'confirmar',
  Digit1: 'um', Digit2: 'dois', Numpad1: 'um', Numpad2: 'dois',
};

function premir(acao) {
  ligarAudio();
  if (!teclas[acao]) carregadas.push(acao);
  teclas[acao] = true;
}
function soltar(acao) { teclas[acao] = false; }

window.addEventListener('keydown', (evento) => {
  const acao = MAPA_TECLAS[evento.code];
  if (!acao) return;
  evento.preventDefault();
  if (!evento.repeat) premir(acao);
});
window.addEventListener('keyup', (evento) => {
  const acao = MAPA_TECLAS[evento.code];
  if (acao) soltar(acao);
});
window.addEventListener('blur', () => {
  for (const acao in teclas) teclas[acao] = false;
});

// Botões no ecrã (telemóvel e tablet)
document.querySelectorAll('[data-acao]').forEach((botao) => {
  botao.addEventListener('pointerdown', (evento) => {
    evento.preventDefault();
    botao.setPointerCapture(evento.pointerId);
    premir(botao.dataset.acao);
  });
  for (const tipo of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    botao.addEventListener(tipo, () => soltar(botao.dataset.acao));
  }
});

// Tocar ou clicar no jogo serve de "Enter" nos menus
document.getElementById('jogo').addEventListener('pointerdown', () => {
  ligarAudio();
  carregadas.push('toque');
});
