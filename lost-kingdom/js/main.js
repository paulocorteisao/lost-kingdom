// main.js — ponto de partida
carregarNivel(0); // serve de fundo ao menu
window.addEventListener('blur', () => { if (estado.ecra === 'jogo') estado.ecra = 'pausa'; });
requestAnimationFrame(ciclo);
