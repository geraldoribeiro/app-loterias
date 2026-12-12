'use strict';

/* Duas medides que a correcao precisa:
   1) o cabecalho CORS que a Caixa devolve QUANDO ha navegador na frente
      (o fetch do Node nao manda Origin, entao ausencia ali nao prova nada);
   2) quanto demora cada fonte, porque a tela nova espera as tres em paralelo.
   Rodar: node sondas/latencia.js */

var SLUGS = ['megasena', 'lotofacil', 'quina', 'lotomania', 'timemania',
             'duplasena', 'diadesorte', 'supersete', 'maismilionaria'];

var URLS = {
  caixa:      function (s) { return 'https://servicebus2.caixa.gov.br/portaldeloterias/api/' + s; },
  principal:  function (s) { return 'https://loteriascaixa-api.herokuapp.com/api/' + s + '/latest'; },
  alternativ: function (s) { return 'https://api.guidi.dev.br/loteria/' + s + '/ultimo'; }
};

function cronometrar(nome, url) {
  var ini = Date.now();
  var ctl = new AbortController();
  var prazo = setTimeout(function () { ctl.abort(); }, 15000);
  return fetch(url, { signal: ctl.signal, headers: { Origin: 'https://geraldoribeiro.github.io' } })
    .then(function (r) {
      return r.text().then(function (t) {
        clearTimeout(prazo);
        return { fonte: nome, ms: Date.now() - ini, status: r.status,
                 cors: r.headers.get('access-control-allow-origin'),
                 json: (function () { try { return JSON.parse(t).numero || JSON.parse(t).concurso; } catch (e) { return null; } })() };
      });
    })
    .catch(function (e) { clearTimeout(prazo); return { fonte: nome, ms: Date.now() - ini, status: 0, cors: '-', erro: String(e.message || e) }; });
}

function linha(s) { process.stdout.write(s + '\n'); return s + '\n'; }
var saida = [];

(function () {
  var corrente = Promise.resolve();
  var piores = { caixa: 0, principal: 0, alternativ: 0 };
  var tempos = { caixa: [], principal: [], alternativ: [] };
  var cabecalhoVisto = {};

  SLUGS.forEach(function (slug) {
    corrente = corrente.then(function () {
      return Promise.all([
        cronometrar('caixa', URLS.caixa(slug)),
        cronometrar('principal', URLS.principal(slug)),
        cronometrar('alternativ', URLS.alternativ(slug))
      ]).then(function (tres) {
        tres.forEach(function (r) {
          tempos[r.fonte].push(r.ms);
          if (r.ms > piores[r.fonte]) piores[r.fonte] = r.ms;
          if (r.cors && r.cors !== '-') cabecalhoVisto[r.fonte + ' -> ' + r.cors] = (cabecalhoVisto[r.fonte + ' -> ' + r.cors] || 0) + 1;
          saida.push(linha(slug.padEnd(14) + ' ' + r.fonte.padEnd(11) + ' ' + String(r.ms).padStart(5) + ' ms  HTTP ' + r.status +
                          '  cors=' + (r.cors || '-') + '  concurso=' + r.json));
        });
        saida.push(linha(''));
      });
    });
  });

  corrente.then(function () {
    saida.push(linha('=== tempo por fonte (ms) ==='));
    Object.keys(tempos).forEach(function (f) {
      var v = tempos[f].slice().sort(function (a, b) { return a - b; });
      saida.push(linha(f.padEnd(11) + ' mediana=' + v[Math.floor(v.length / 2)] + '  pior=' + piores[f] + '  todos=' + v.join(',')));
    });
    saida.push(linha(''));
    saida.push(linha('=== cabecalho access-control-allow-origin com Origin de navegador ==='));
    Object.keys(cabecalhoVisto).forEach(function (k) { saida.push(linha(k + '   (' + cabecalhoVisto[k] + ' respostas)')); });
    if (!Object.keys(cabecalhoVisto).length) saida.push(linha('nenhuma fonte devolveu o cabecalho CORS'));
    require('fs').writeFileSync(__dirname + '/stdout-latencia.txt', saida.join(''));
    linha('gravado em sondas/stdout-latencia.txt');
  });
})();
