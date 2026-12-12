'use strict';
/* Compare, modalidade por modalidade, o ultimo concurso que a fonte 1 (heroku)
   entrega com o que a fonte oficial da Caixa entrega sem numero de concurso.
   Rodar: node comparar-fontes.js  (saida em stdout-comparar.txt) */

var JOGOS = ['megasena', 'lotofacil', 'quina', 'lotomania', 'timemania',
             'duplasena', 'diadesorte', 'supersete', 'maismilionaria'];

function obter(url) {
  return fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
    .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)); })
    .catch(function (e) { return { _erro: e.message }; });
}

function linha(txt) { saida.push(txt); console.log(txt); }
var saida = [];

(async function () {
  linha('fonte 1: https://loteriascaixa-api.herokuapp.com/api/{jogo}/latest');
  linha('caixa  : https://servicebus2.caixa.gov.br/portaldeloterias/api/{jogo}  (sem numero)');
  linha('');
  linha('jogo          heroku        caixa         quem esta na frente');
  linha('--------------------------------------------------------------------------------');

  var desatualizadas = 0;
  for (var i = 0; i < JOGOS.length; i++) {
    var slug = JOGOS[i];
    var a = await obter('https://loteriascaixa-api.herokuapp.com/api/' + slug + '/latest');
    var b = await obter('https://servicebus2.caixa.gov.br/portaldeloterias/api/' + slug);

    var na = a && a.concurso ? a.concurso : (a && a._erro ? 'ERRO ' + a._erro : '-');
    var nb = b && b.numero ? b.numero : (b && b._erro ? 'ERRO ' + b._erro : '-');
    var quem;
    if (typeof nb !== 'number') quem = 'CAIXA FALHOU';
    else if (typeof na !== 'number') quem = 'HEROKU FALHOU';
    else if (nb > na) { quem = 'CAIXA + ' + (nb - na); desatualizadas++; }
    else if (nb === na) quem = 'iguais';
    else quem = 'HEROKU + ' + (na - nb);

    linha((slug + '            ').slice(0, 14) +
          (na + '              ').slice(0, 14) +
          (nb + '              ').slice(0, 14) + quem);

    if (b && b.numero) {
      linha('   data caixa: ' + (b.dataApuracao || '-') + ' | dezenas: ' +
            ((b.listaDezenas || []).join(',') || '-') +
            ' | trevos: ' + ((b.listaTrevos || []).join(',') || 'n/a') +
            ' | proximo: ' + (b.numeroConcursoProximo || '-'));
    }
  }

  linha('');
  linha('modalidades em que a fonte 1 esta ATRAS da Caixa: ' + desatualizadas + ' de ' + JOGOS.length);
  require('fs').writeFileSync(__dirname + '/stdout-comparar.txt', saida.join('\n') + '\n');
})();
