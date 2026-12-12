'use strict';

/* ==========================================================================
   RESULTADOS LOTERIAS
   A Caixa é a fonte oficial e a mais fresca: o espelho da comunidade demora
   mais para publicar o sorteio (medido 12/12/2026: 6 dos 9 concursos estavam
   atrasados nele). As duas são consultadas juntas e vale o concurso mais alto.
   Uma terceira fonte (api.guidi.dev.br) foi tirada: ela não manda o cabeçalho
   Access-Control-Allow-Origin e o navegador recusa a resposta (medido 9 de 9).
   Sem internet aparece o resultado guardado no localStorage do aparelho.
   ========================================================================== */

var JOGOS = [
  { slug: 'megasena',       nome: 'MEGA-SENA',    cor: '#209869', texto: '#FFFFFF', grade: 'c6' },
  { slug: 'lotofacil',      nome: 'LOTOFÁCIL',    cor: '#930089', texto: '#FFFFFF', grade: 'c5' },
  { slug: 'quina',          nome: 'QUINA',        cor: '#260085', texto: '#FFFFFF', grade: 'c5' },
  { slug: 'lotomania',      nome: 'LOTOMANIA',    cor: '#F78100', texto: '#FFFFFF', grade: 'c5' },
  { slug: 'timemania',      nome: 'TIMEMANIA',    cor: '#00FF48', texto: '#111111', grade: 'c7' },
  { slug: 'duplasena',      nome: 'DUPLA SENA',   cor: '#A61324', texto: '#FFFFFF', grade: 'c6' },
  { slug: 'diadesorte',     nome: 'DIA DE SORTE', cor: '#CB852B', texto: '#FFFFFF', grade: 'c7' },
  { slug: 'supersete',      nome: 'SUPER SETE',   cor: '#A8CF45', texto: '#111111', grade: 'c7' },
  { slug: 'maismilionaria', nome: '+MILIONÁRIA',  cor: '#2E3078', texto: '#FFFFFF', grade: 'c6' }
];

var PREFIXO = 'resultados-loterias-v1';

var telas = {
  home: document.getElementById('tela-home'),
  jogo: document.getElementById('tela-jogo'),
  cartoes: document.getElementById('cartoes'),
  voltar: document.getElementById('btn-voltar'),
  nome: document.getElementById('nome-jogo'),
  concurso: document.getElementById('numero-concurso'),
  data: document.getElementById('data-concurso'),
  anterior: document.getElementById('btn-anterior'),
  proximo: document.getElementById('btn-proximo'),
  aviso: document.getElementById('aviso-estado'),
  palco: document.getElementById('palco')
};

var atual = { jogo: null, concurso: null, pedindo: 0 };

/* ---------------------------------------------------------------- fontes */

function urlEspelho(slug, numero) {
  return 'https://loteriascaixa-api.herokuapp.com/api/' + slug + '/' + (numero == null ? 'latest' : numero);
}

/* Sem o número, a Caixa devolve o último sorteio (medido 12/12/2026 em oito
   das nove modalidades; o SUPER SETE responde erro 500 com e sem número). */
function urlCaixa(slug, numero) {
  return 'https://servicebus2.caixa.gov.br/portaldeloterias/api/' + slug +
         (numero == null ? '' : '/' + numero);
}

/* Índice 0 é a fonte oficial: empate de concurso fica com ela. */
function listarFontes(slug, numero) {
  return [
    { origem: 'caixa',   url: urlCaixa(slug, numero) },
    { origem: 'espelho', url: urlEspelho(slug, numero) }
  ];
}

function pedir(url, prazoMs) {
  var ctl = new AbortController();
  var prazo = setTimeout(function () { ctl.abort(); }, prazoMs || 9000);
  return fetch(url, { signal: ctl.signal, cache: 'no-store' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (json) { clearTimeout(prazo); return json; })
    .catch(function (e) { clearTimeout(prazo); throw e; });
}

/* -------------------------------------------------------------- leitura */

/** Converte os dois formatos diferentes para um objeto único. */
function normalizar(bruto, slug) {
  if (!bruto || typeof bruto !== 'object') return null;

  var numero = Number(bruto.concurso != null ? bruto.concurso
                   : (bruto.numeroConcurso != null ? bruto.numeroConcurso : bruto.numero));
  var data = bruto.data || bruto.dataApuracao || '';

  var bruto1 = pegos(bruto.dezenas || bruto.listaDezenas);
  var bruto2 = pegos(bruto.listaDezenasSegundoSorteio);

  if (slug === 'duplasena' && bruto2.length === 0 && bruto1.length > 6) {
    /* O espelho entrega os doze números numa lista só (a Caixa manda as duas
       separadas): os seis primeiros são o 1º sorteio, os seis últimos o 2º. */
    bruto2 = bruto1.slice(6);
    bruto1 = bruto1.slice(0, 6);
  }

  var trevos = pegos(bruto.trevos || bruto.trevosSorteados);
  var time = slug === 'timemania' ? limparNome(bruto.timeCoracao || bruto.nomeTimeCoracaoMesSorte) : '';
  var mes = slug === 'diadesorte' ? String(bruto.mesSorte || bruto.nomeTimeCoracaoMesSorte || '').trim().toUpperCase() : '';

  if (!numero || bruto1.length === 0) return null;

  return {
    jogo: slug,
    concurso: numero,
    data: data,
    dezenas: bruto1,
    segundo: bruto2,
    trevos: trevos,
    time: time,
    mes: mes
  };
}

function pegos(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.map(function (n) { return String(n).trim(); }).filter(function (n) { return n !== ''; });
}

/** "AMERICA          /RN" vira "AMERICA/RN". */
function limparNome(texto) {
  return String(texto || '').replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim().toUpperCase();
}

/* ------------------------------------------------------------------ guarda */

function chaveConcurso(slug, numero) { return PREFIXO + ':' + slug + ':' + numero; }
function chaveUltimo(slug) { return PREFIXO + ':' + slug + ':ultimo'; }

function guardar(dados) {
  try {
    localStorage.setItem(chaveConcurso(dados.jogo, dados.concurso), JSON.stringify(dados));
    var conhecido = Number(localStorage.getItem(chaveUltimo(dados.jogo)) || 0);
    if (dados.concurso >= conhecido) localStorage.setItem(chaveUltimo(dados.jogo), String(dados.concurso));
  } catch (e) { /* aparelho sem espaço ou em modo privado: o app segue funcionando */ }
}

function lerGuardado(slug, numero) {
  try {
    var bruto = localStorage.getItem(chaveConcurso(slug, numero));
    return bruto ? JSON.parse(bruto) : null;
  } catch (e) { return null; }
}

function ultimoGuardado(slug) {
  try { return Number(localStorage.getItem(chaveUltimo(slug)) || 0) || null; }
  catch (e) { return null; }
}

/* --------------------------------------------------------------- navegação */

function abrirTela(slug, numero) {
  var jogo = acharJogo(slug);
  if (!jogo) { irParaHome(); return; }

  telas.home.hidden = true;
  telas.jogo.hidden = false;
  atual.jogo = jogo;
  atual.concurso = numero == null ? null : Number(numero);

  telas.nome.textContent = jogo.nome;
  telas.nome.style.color = jogo.cor;
  document.title = jogo.nome + ' — Resultados Loterias';

  if (atual.concurso == null) {
    var guardado = ultimoGuardado(slug);
    mostrarCarregando();
    consultar(slug, null).then(function (r) {
      if (r) { mostrar(r.dados, r.origem); return; }
      if (guardado) { mostrar(lerGuardado(slug, guardado), 'guardado', 'ESTÁ SEM INTERNET — MOSTRANDO O RESULTADO GUARDADO NESTE CELULAR.'); return; }
      mostrarErro();
    });
  } else {
    irParaConcurso(atual.concurso);
  }
  window.scrollTo(0, 0);
}

function irParaConcurso(numero) {
  var slug = atual.jogo.slug;
  atual.concurso = numero;
  history.replaceState(null, '', '#/' + slug + '/' + numero);

  mostrarCarregando();
  consultar(slug, numero).then(function (r) {
    if (r) { mostrar(r.dados, r.origem); return; }
    var guardado = lerGuardado(slug, numero);
    if (guardado) { mostrar(guardado, 'guardado', 'ESTÁ SEM INTERNET — MOSTRANDO O RESULTADO GUARDADO NESTE CELULAR.'); return; }
    mostrarErro();
  });
  window.scrollTo(0, 0);
}

/** Lê uma fonte e recusa corpo sem resultado ou concurso que não é o pedido. */
function lerFonte(fonte, slug, numero) {
  return pedir(fonte.url).then(function (bruto) {
    var dados = normalizar(bruto, slug);
    if (!dados) throw new Error('corpo sem resultado');
    if (numero != null && dados.concurso !== numero) throw new Error('respondeu outro concurso');
    if (dados.jogo !== slug) dados.jogo = slug;
    return { dados: dados, origem: fonte.origem };
  });
}

/* Medido 12/12/2026: as duas juntas fecham em 140-650 ms (Caixa mediana 143,
   espelho 150). Depois disso uma fonte travada não pode segurar a tela de quem
   já tem resposta na mão. */
var ESPERA_MAXIMA = 2500;

/** Consulta as duas ao mesmo tempo e devolve o que respondeu dentro do prazo. */
function consultar(slug, numero) {
  var pedido = ++atual.pedindo;
  var fontes = listarFontes(slug, numero);

  return new Promise(function (resolve) {
    var respostas = [];
    var faltam = fontes.length;
    var prazo = setTimeout(function () { resolve(respostas); }, ESPERA_MAXIMA);

    fontes.forEach(function (fonte, i) {
      lerFonte(fonte, slug, numero).then(function (r) { respostas[i] = r; },
                                           function () { respostas[i] = null; })
        .then(function () {
          faltam--;
          if (faltam === 0) { clearTimeout(prazo); resolve(respostas); }
        });
    });
  }).then(function (respostas) {
    /* Uma resposta de pedido antigo não pode aparecer na tela nova. Ela fica
       sem dono de propósito: quem manda na tela agora é o pedido mais recente. */
    if (pedido !== atual.pedindo) return null;

    var melhor = null;
    for (var i = 0; i < respostas.length; i++) {
      var r = respostas[i];
      if (r && (!melhor || r.dados.concurso > melhor.dados.concurso)) melhor = r;
    }
    if (melhor) guardar(melhor.dados);
    return melhor;
  });
}

/* ---------------------------------------------------------------- desenho */

function mostrarCarregando() {
  esconderAviso();
  telas.concurso.textContent = '';
  telas.data.textContent = '';
  habilitarSetas(false, false);
  telas.palco.replaceChildren(elemento('div', 'carregando', [
    elemento('div', 'giro'),
    elemento('p', '', ['CARREGANDO RESULTADO...'])
  ]));
}

function mostrar(dados, origem, mensagem) {
  var jogo = atual.jogo;
  esconderAviso();
  if (mensagem) mostrarAviso(mensagem, true);

  telas.concurso.textContent = 'CONCURSO ' + dados.concurso;
  telas.data.textContent = 'DATA: ' + (dados.data || 'NÃO INFORMADA');

  /* O "ultimoConcurso" da Caixa não vale para concurso numerado: medido
     12/12/2026, ela responde true também para um sorteio antigo. A borda do
     PRÓXIMO é o maior número já visto neste aparelho. */
  var ultimo = ultimoGuardado(jogo.slug) || dados.concurso;
  habilitarSetas(dados.concurso > 1, dados.concurso < ultimo);
  atual.concurso = dados.concurso;
  history.replaceState(null, '', '#/' + jogo.slug + '/' + dados.concurso);

  var blocos = [];
  if (jogo.slug === 'duplasena') {
    blocos.push(blocoDezenas('1º SORTEIO', dados.dezenas, jogo));
    blocos.push(blocoDezenas('2º SORTEIO', dados.segundo, jogo));
  } else if (jogo.slug === 'supersete') {
    blocos.push(blocoColunas('NÚMEROS DAS COLUNAS', dados.dezenas, jogo));
  } else {
    blocos.push(blocoDezenas('DEZENAS SORTEADAS', dados.dezenas, jogo));
  }

  if (dados.trevos && dados.trevos.length) blocos.push(blocoTrevos('TREVOS DA SORTE', dados.trevos, jogo));
  if (dados.mes) blocos.push(blocoDestaque('MÊS DA SORTE', dados.mes, jogo));
  if (dados.time) blocos.push(blocoDestaque('TIME DO CORAÇÃO', dados.time, jogo));

  telas.palco.replaceChildren.apply(telas.palco, blocos);

  /* Fora da Caixa é resultado certo, mas não é o site oficial — e isso se diz.
     A frase não jura que a Caixa esteve fora: ela pode ter respondido um
     concurso mais velho que o do espelho, e aí o que aparece é o mais novo. */
  if (origem === 'espelho') mostrarAviso('RESULTADO BUSCADO FORA DO SITE OFICIAL DA CAIXA.', true);
}

function mostrarErro() {
  var jogo = atual.jogo;
  var bruto = lastGuardadoQualquer(jogo.slug);
  if (bruto) { mostrar(bruto, 'guardado', 'SEM INTERNET AGORA — MOSTRANDO O ÚLTIMO RESULTADO GUARDADO.'); return; }

  habilitarSetas(false, false);
  telas.concurso.textContent = jogo.nome;
  telas.data.textContent = '';
  mostrarAviso('NÃO FOI POSSÍVEL ABRIR O RESULTADO. VERIFIQUE A INTERNET E TOQUE EM TENTAR DE NOVO.', false, false);
  telas.palco.replaceChildren(elemento('button', 'botao-grande', ['TENTAR DE NOVO'], function (b) {
    b.type = 'button';
    b.addEventListener('click', function () { abrirTela(jogo.slug, null); });
  }));
}

function lastGuardadoQualquer(slug) {
  var ultimo = ultimoGuardado(slug);
  return ultimo ? lerGuardado(slug, ultimo) : null;
}

function blocoDezenas(titulo, dezenas, jogo) {
  var bolas = elemento('div', 'bolas ' + jogo.grade, dezenas.map(function (n) {
    return bola(n, jogo);
  }));
  return elemento('div', '', [elemento('h3', 'bloco-titulo', [titulo]), bolas]);
}

function blocoColunas(titulo, valores, jogo) {
  var colunas = elemento('div', 'bolas c7', valores.slice(0, 7).map(function (n, i) {
    return elemento('div', 'coluna', [
      elemento('p', 'coluna-rotulo', ['COLUNA ' + (i + 1)]),
      bola(n, jogo)
    ]);
  }));
  return elemento('div', '', [elemento('h3', 'bloco-titulo', [titulo]), colunas]);
}

function blocoTrevos(titulo, trevos, jogo) {
  var bolas = elemento('div', 'bolas c2', trevos.map(function (n) { return bola(n, jogo); }));
  return elemento('div', '', [elemento('h3', 'bloco-titulo', [titulo]), bolas]);
}

function blocoDestaque(titulo, valor, jogo) {
  return elemento('div', 'destaque', [
    elemento('p', 'destaque-rotulo', [titulo]),
    elemento('p', 'destaque-valor', [valor])
  ], function (d) { d.style.color = jogo.cor; });
}

function bola(numero, jogo) {
  var b = elemento('div', 'bola', [numero]);
  b.style.background = jogo.cor;
  b.style.color = jogo.texto;
  return b;
}

function elemento(tag, classe, filhos, configurar) {
  var el = document.createElement(tag);
  if (classe) el.className = classe;
  (filhos || []).forEach(function (f) {
    el.appendChild(typeof f === 'string' ? document.createTextNode(f) : f);
  });
  if (configurar) configurar(el);
  return el;
}

function habilitarSetas(podeAnterior, podeProximo) {
  telas.anterior.disabled = !podeAnterior;
  telas.proximo.disabled = !podeProximo;
  telas.proximo.title = podeProximo ? 'Ver o concurso seguinte' : 'Este já é o último concurso sorteado';
}

function mostrarAviso(texto, informativo, comBotao) {
  telas.aviso.textContent = texto;
  telas.aviso.className = 'aviso' + (informativo ? ' informativo' : '');
  telas.aviso.hidden = false;
  if (comBotao) {
    var b = elemento('button', 'botao-grande', ['TENTAR DE NOVO']);
    b.type = 'button';
    b.style.marginTop = '14px';
    b.addEventListener('click', function () { abrirTela(atual.jogo.slug, null); });
    telas.aviso.appendChild(document.createElement('br'));
    telas.aviso.appendChild(b);
  }
}

function esconderAviso() {
  telas.aviso.hidden = true;
  telas.aviso.textContent = '';
  telas.aviso.className = 'aviso';
}

/* ------------------------------------------------------------------- rotas */

function acharJogo(slug) {
  for (var i = 0; i < JOGOS.length; i++) if (JOGOS[i].slug === slug) return JOGOS[i];
  return null;
}

function irParaHome() {
  atual.pedindo++;            /* mata a resposta de um pedido em andamento */
  atual.jogo = null;
  atual.concurso = null;
  telas.jogo.hidden = true;
  telas.home.hidden = false;
  esconderAviso();
  document.title = 'Resultados Loterias';
  history.replaceState(null, '', '#/');
  window.scrollTo(0, 0);
}

function lerRota() {
  var partes = (location.hash || '').replace(/^#\/?/, '').split('/');
  if (!partes[0]) { irParaHome(); return; }
  var numero = partes[1] ? Number(partes[1]) : null;
  abrirTela(partes[0], isNaN(numero) ? null : numero);
}

function desenharHome() {
  var cartoes = JOGOS.map(function (j) {
    var b = elemento('button', 'cartao', [j.nome]);
    b.type = 'button';
    b.style.background = j.cor;
    b.style.color = j.texto;
    b.setAttribute('aria-label', 'Abrir o resultado da ' + j.nome);
    b.addEventListener('click', function () { location.hash = '#/' + j.slug; });
    return b;
  });
  telas.cartoes.replaceChildren.apply(telas.cartoes, cartoes);
}

/* ------------------------------------------------------------------ início */

telas.voltar.addEventListener('click', function () { location.hash = '#/'; });
telas.anterior.addEventListener('click', function () {
  if (atual.concurso > 1) irParaConcurso(atual.concurso - 1);
});
telas.proximo.addEventListener('click', function () {
  if (!telas.proximo.disabled) irParaConcurso(atual.concurso + 1);
});
window.addEventListener('hashchange', lerRota);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(function () { /* sem SW o app segue usando a rede */ });
}

desenharHome();
lerRota();
