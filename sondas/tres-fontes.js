'use strict';

/* Mede as tres fontes nas duas situacoes que o app usa:
   (a) abrir a tela sem numero  -> "ultimo concurso"
   (b) navegar com ANTERIOR/PROXIMO -> numero pedido
   Escreve o concurso que cada uma devolve. Rodar: node sondas/tres-fontes.js */

var SLUGS = ['megasena', 'lotofacil', 'quina', 'lotomania', 'timemania',
             'duplasena', 'diadesorte', 'supersete', 'maismilionaria'];

function caixa(slug, n) {
  return 'https://servicebus2.caixa.gov.br/portaldeloterias/api/' + slug + (n == null ? '' : '/' + n);
}
function principal(slug, n) {
  return 'https://loteriascaixa-api.herokuapp.com/api/' + slug + '/' + (n == null ? 'latest' : n);
}
function alternativa(slug, n) {
  return 'https://api.guidi.dev.br/loteria/' + slug + '/' + (n == null ? 'ultimo' : n);
}

function obter(url) {
  var ctl = new AbortController();
  var prazo = setTimeout(function () { ctl.abort(); }, 12000);
  return fetch(url, { signal: ctl.signal, cache: 'no-store' })
    .then(function (r) {
      return r.text().then(function (texto) {
        clearTimeout(prazo);
        return { status: r.status, aceita: r.headers.get('access-control-allow-origin'), texto: texto };
      });
    })
    .catch(function (e) { clearTimeout(prazo); return { status: 0, erro: String(e && e.message || e) }; });
}

/** Numero e data do jeito cru de cada fonte, sem passar pelo app. */
function resumo(fonte, resp) {
  if (resp.erro) return fonte + ' FALHOU ' + resp.erro;
  var b;
  try { b = JSON.parse(resp.texto); } catch (e) { return fonte + ' HTTP ' + resp.status + ' nao-e-json'; }
  var n = b.concurso != null ? b.concurso : (b.numeroConcurso != null ? b.numeroConcurso : b.numero);
  var data = b.data || b.dataApuracao || b.dataApuracaoPrevista || '';
  var dezenas = b.dezenas || b.listaDezenas || [];
  return fonte + ' HTTP ' + resp.status + ' cors=' + (resp.aceita || '- ') +
         ' concurso=' + n + ' data=' + data + ' dezenas=' + dezenas.length +
         (b.ultimoConcurso != null ? ' ultimo=' + b.ultimoConcurso : '');
}

function linha(s) { process.stdout.write(s + '\n'); return s + '\n'; }

var saida = [];
saida.push(linha('medido em ' + new Date().toISOString() + ' (UTC)'));
saida.push(linha(''));
saida.push(linha('=== (a) SEM NUMERO: o que cada fonte chama de ultimo ==='));

(function () {
  var encadeado = Promise.resolve();
  SLUGS.forEach(function (slug) {
    encadeado = encadeado.then(function () {
      return Promise.all([obter(caixa(slug, null)), obter(principal(slug, null)), obter(alternativa(slug, null))])
        .then(function (tres) {
          saida.push(linha(slug.padEnd(14) + ' | ' + resumo('caixa     ', tres[0])));
          saida.push(linha('               | ' + resumo('principal ', tres[1])));
          saida.push(linha('               | ' + resumo('alternativ', tres[2])));
        });
    });
  });

  encadeado.then(function () {
    saida.push(linha(''));
    saida.push(linha('=== (b) NUMERO PEDIDO = (ultimo da caixa - 1) ==='));
    var enc2 = Promise.resolve();
    SLUGS.forEach(function (slug) {
      enc2 = enc2.then(function () {
        return obter(caixa(slug, null)).then(function (r) {
          var b = null;
          try { b = JSON.parse(r.texto); } catch (e) { /* sem numero base */ }
          var base = b && (b.numero || b.numeroConcurso);
          if (!base) { saida.push(linha(slug.padEnd(14) + ' | a caixa nao deu numero base, pulando')); return; }
          var pedido = Number(base) - 1;
          return Promise.all([obter(caixa(slug, pedido)), obter(principal(slug, pedido)), obter(alternativa(slug, pedido))])
            .then(function (tres) {
              saida.push(linha(slug.padEnd(14) + ' pedido=' + pedido));
              saida.push(linha('               | ' + resumo('caixa     ', tres[0])));
              saida.push(linha('               | ' + resumo('principal ', tres[1])));
              saida.push(linha('               | ' + resumo('alternativ', tres[2])));
            });
        });
      });
    });
    return enc2;
  }).then(function () {
    require('fs').writeFileSync(__dirname + '/stdout-tres-fontes.txt', saida.join(''));
    linha('gravado em sondas/stdout-tres-fontes.txt');
  });
})();
