'use strict';
/* Mede o contraste WCAG de cada par cor/texto pedido na especificação. */

function canal(v) {
  var c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function luminancia(hex) {
  var h = hex.replace('#', '');
  var r = parseInt(h.substring(0, 2), 16);
  var g = parseInt(h.substring(2, 4), 16);
  var b = parseInt(h.substring(4, 6), 16);
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}
function razao(claro, escuro) {
  var a = Math.max(luminancia(claro), luminancia(escuro));
  var b = Math.min(luminancia(claro), luminancia(escuro));
  return (a + 0.05) / (b + 0.05);
}

var JOGOS = [
  ['MEGA-SENA', '#209869', '#FFFFFF'],
  ['LOTOFACIL', '#930089', '#FFFFFF'],
  ['QUINA', '#260085', '#FFFFFF'],
  ['LOTOMANIA', '#F78100', '#FFFFFF'],
  ['TIMEMANIA', '#00FF48', '#111111'],
  ['DUPLA SENA', '#A61324', '#FFFFFF'],
  ['DIA DE SORTE', '#CB852B', '#FFFFFF'],
  ['SUPER SETE', '#A8CF45', '#111111'],
  ['+MILIONARIA', '#2E3078', '#FFFFFF']
];

var FIXOS = [
  ['cabecalho / faixa concurso', '#111111', '#FFFFFF'],
  ['texto da pagina', '#FFFFFF', '#111111'],
  ['ajuda e rotulo de coluna', '#FFFFFF', '#3A3A3A'],
  ['seta desabilitada', '#D4D4D4', '#7A7A7A'],
  ['LOTOMANIA com letra preta', '#F78100', '#111111']
];

function linha(nome, fundo, texto) {
  var r = razao(fundo, texto);
  var grande = r >= 3 ? 'passa AA grande (3:1)' : 'NAO passa nem 3:1';
  var normal = r >= 4.5 ? 'passa AA normal (4,5:1)' : (r >= 3 ? 'so grande' : 'reprovado');
  return nome.padEnd(26) + ' ' + fundo + ' / ' + texto + '  razao ' + r.toFixed(2) + ':1  |  ' + grande + '  |  ' + normal;
}

var saida = [];
saida.push('=== CORES DOS JOGOS (card e bolinha) ===');
JOGOS.forEach(function (j) { saida.push(linha(j[0], j[1], j[2])); });
saida.push('');
saida.push('=== FIXOS DO APP ===');
FIXOS.forEach(function (j) { saida.push(linha(j[0], j[1], j[2])); });

require('fs').writeFileSync(__dirname + '/stdout-contraste.txt', saida.join('\n') + '\n');
console.log(saida.join('\n'));
