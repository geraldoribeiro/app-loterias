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

/* A versão mora aqui e em mais lugar nenhum: o rodapé do detalhe, a linha de
   metadados e o que se publica lêem esta string. */
var VERSAO = '1.0.3';

var telas = {
  topo: document.getElementById('topo-home'),
  home: document.getElementById('tela-home'),
  jogo: document.getElementById('tela-jogo'),
  cartoes: document.getElementById('cartoes'),
  faixa: document.getElementById('faixa-jogo'),
  voltar: document.getElementById('btn-voltar'),
  nome: document.getElementById('nome-jogo'),
  subtitulo: document.getElementById('subtitulo-fonte'),
  concurso: document.getElementById('numero-concurso'),
  data: document.getElementById('data-concurso'),
  dia: document.getElementById('dia-semana'),
  anterior: document.getElementById('btn-anterior'),
  proximo: document.getElementById('btn-proximo'),
  aviso: document.getElementById('aviso-estado'),
  palco: document.getElementById('palco'),
  status: document.getElementById('rodape-status'),
  orgao: document.getElementById('rodape-orgao'),
  metadados: document.getElementById('rodape-versao'),
  atualizar: document.getElementById('btn-atualizar')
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

/* O carimbo da consulta entra numa cópia, não no objeto que está na tela: quem
   mostra o resultado lê o concurso e a data do sorteio, e a linha de metadados do
   rodapé lê quando aquilo chegou no aparelho. São coisas diferentes. */
function guardar(dados) {
  try {
    var comCarimbo = JSON.parse(JSON.stringify(dados));
    comCarimbo.atualizadoEm = Date.now();
    localStorage.setItem(chaveConcurso(dados.jogo, dados.concurso), JSON.stringify(comCarimbo));
    var conhecido = Number(localStorage.getItem(chaveUltimo(dados.jogo)) || 0);
    if (dados.concurso >= conhecido) localStorage.setItem(chaveUltimo(dados.jogo), String(dados.concurso));
    dados.atualizadoEm = comCarimbo.atualizadoEm;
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
  telas.topo.hidden = true;
  telas.faixa.hidden = false;
  atual.jogo = jogo;
  atual.concurso = numero == null ? null : Number(numero);

  /* A cor do jogo é escrita uma vez no corpo: faixa, cards, setas, bolinhas e o
     contorno do destaque lêem todas daqui. O nome não pinta na cor do jogo — ele
     mora na faixa colorida e precisa de texto com contraste conferido. */
  poeCores(jogo);
  corDaBarra(jogo.cor);
  telas.nome.textContent = jogo.nome;
  ajustaNomeJogo();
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

/* ------------------------------------------------- cores, data e contraste */

var CLARO = '#FFFFFF';
var ESCURO = '#111111';

function paraRgb(hex) {
  var t = String(hex || '').replace('#', '');
  if (t.length === 3) t = t[0] + t[0] + t[1] + t[1] + t[2] + t[2];
  return [parseInt(t.substr(0, 2), 16), parseInt(t.substr(2, 2), 16), parseInt(t.substr(4, 2), 16)];
}

function luminancia(rgb) {
  var canais = rgb.map(function (v) {
    var c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

function contraste(a, b) {
  var x = luminancia(paraRgb(a)), y = luminancia(paraRgb(b));
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * A paleta oficial da Caixa não foi desenhada pensando em contraste: medido
 * 12/12/2026, o branco sobre o laranja da LOTOMANIA dá 2,59 contra a tela, e a
 * palavra some. Aqui a cor do jogo manda no fundo, mas o texto escolhe a ponta
 * que se lê — respeitando a cor declarada quando ela passa nos 3:1.
 */
function corDeTexto(jogo) {
  if (contraste(jogo.cor, jogo.texto) >= 3) return jogo.texto;
  return contraste(jogo.cor, CLARO) >= contraste(jogo.cor, ESCURO) ? CLARO : ESCURO;
}

/** A cor do jogo quase toda branca: o fundo dos cards, que leem preto por cima. */
function corSuave(cor) {
  var rgb = paraRgb(cor).map(function (v) { return Math.round(v + (255 - v) * 0.9); });
  return 'rgb(' + rgb.join(',') + ')';
}

/** Uma linha de CSS variável no corpo: nove modalidades, um só desenho. */
function poeCores(jogo) {
  var s = document.body.style;
  s.setProperty('--cor', jogo.cor);
  s.setProperty('--cor-texto', corDeTexto(jogo));
  s.setProperty('--cor-suave', corSuave(jogo.cor));
}

function tiraCores() {
  var s = document.body.style;
  s.removeProperty('--cor');
  s.removeProperty('--cor-texto');
  s.removeProperty('--cor-suave');
}

/** A barra do navegador/estado segue a cor do jogo e volta para o preto do app. */
function corDaBarra(cor) {
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', cor);
}

/** Quantas fileiras de letra o nome do jogo está ocupando na faixa. */
function linhasDoNome() {
  var faixa = document.createRange();
  faixa.selectNodeContents(telas.nome);
  var topos = {}, n = 0;
  var ret = faixa.getClientRects();
  for (var i = 0; i < ret.length; i++) {
    if (!ret[i].width) continue;
    var topo = Math.round(ret[i].top);
    if (!topos[topo]) { topos[topo] = 1; n++; }
  }
  return n;
}

/**
 * O nome do jogo cabe numa fileira? Medido na tela de 360 px, o título tem 182 px
 * ao lado do botão VOLTAR e "+MILIONÁRIA" a 30 px pede 222 — ele quebrava no meio,
 * "+MILIONÁ / RIA". Desce a letra de um em um até caber e para no piso de 20 px
 * (na tela de 320 px, apertada, é o que os nomes mais longos ainda alcançam); o que
 * passar do piso parte com hífen da língua, nunca com letra órfã.
 */
function ajustaNomeJogo() {
  var nome = telas.nome;
  nome.style.fontSize = '';
  var px = Math.round(parseFloat(getComputedStyle(nome).fontSize) || 30);
  while (px > 20 && linhasDoNome() > 1) {
    px -= 1;
    nome.style.fontSize = px + 'px';
  }
  if (px <= 20) nome.style.fontSize = '20px';
}

var DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira',
            'Sexta-feira', 'Sábado'];

/**
 * O nome do dia vem da tabela do app, não do relógio do aparelho: um celular
 * configurado em inglês devolveria "Friday" dentro de um programa português.
 * Data que não se lê como dia válido devolve texto vazio — a linha simplesmente
 * não aparece, em vez de jurar um dia inventado.
 */
function diaDaSemana(textoData) {
  var m = /(\d{1,2})\D+(\d{1,2})\D+(\d{2,4})/.exec(String(textoData || ''));
  if (!m) return '';
  var dia = Number(m[1]), mes = Number(m[2]), ano = Number(m[3]);
  if (ano < 100) ano += 2000;
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return '';
  var d = new Date(ano, mes - 1, dia);
  if (d.getDate() !== dia || d.getMonth() !== mes - 1) return '';
  return DIAS[d.getDay()];
}

function duasCasas(n) { return (n < 10 ? '0' : '') + n; }

/** Data em que o resultado entrou no aparelho, no formato que o app mostra. */
function dataDeEpoch(ms) {
  var n = Number(ms);
  if (!n) return '';
  var d = new Date(n);
  return duasCasas(d.getDate()) + '/' + duasCasas(d.getMonth() + 1) + '/' + d.getFullYear();
}

/* --------------------------------------------------------- faixa e rodapé */

var ORGAO = 'LOTARIA FEDERAL · CAIXA ECONÔMICA FEDERAL';

/**
 * Uma palavra só diz de onde veio o número, e ela aparece no subtítulo da faixa e
 * no rodapé. A frase não jura que a Caixa esteve fora: ela pode ter respondido um
 * concurso mais velho que o do espelho, e aí o que aparece é o mais novo.
 */
var FONTES = {
  caixa:    { sub: 'RESULTADO OFICIAL',      status: '✓ RESULTADO ATUALIZADO',     neutro: false, orgao: ORGAO },
  espelho:  { sub: 'FONTE ALTERNATIVA',      status: '✓ RESULTADO ATUALIZADO',     neutro: false,
              orgao: ORGAO + ' · DADO COPIADO DE SITE DA COMUNIDADE' },
  guardado: { sub: 'GUARDADO NO CELULAR',    status: '✓ GUARDADO NESTE CELULAR',   neutro: true,
              orgao: ORGAO + ' · SEM INTERNET AGORA' },
  pedindo:  { sub: 'BUSCANDO RESULTADO...',  status: '',                            neutro: true,  orgao: ORGAO }
};

function escreveFonte(origem, dados) {
  var f = FONTES[origem] || FONTES.pedindo;
  telas.subtitulo.textContent = f.sub;
  telas.status.textContent = f.status;
  telas.status.className = 'status' + (f.neutro ? ' neutro' : '');
  telas.orgao.textContent = f.orgao;

  /* A data do "atualizado em" é a da consulta, nunca a do sorteio: são duas
     informações e o rodapé já diz a do sorteio no card da DATA. */
  var quando = dataDeEpoch(dados && dados.atualizadoEm);
  telas.metadados.textContent = 'VERSÃO: ' + VERSAO + (quando ? ' · ATUALIZADO EM ' + quando : '');
}

/* ---------------------------------------------------------------- desenho */

function mostrarCarregando() {
  esconderAviso();
  telas.concurso.textContent = '';
  telas.data.textContent = '';
  telas.dia.textContent = '';
  habilitarSetas(false, false);
  escreveFonte('pedindo', null);
  telas.palco.replaceChildren(elemento('div', 'carregando', [
    elemento('div', 'giro'),
    elemento('p', '', ['CARREGANDO RESULTADO...'])
  ]));
}

function mostrar(dados, origem, mensagem) {
  var jogo = atual.jogo;
  esconderAviso();
  if (mensagem) mostrarAviso(mensagem, true);

  /* Os dois cards mostram o número e a data crus: a palavra "CONCURSO" e o rótulo
   "DATA" já estão escritos em cima de cada um, repeti-los no valor seria a mesma
   coisa dita duas vezes para quem tem letra grande na tela. */
  telas.concurso.textContent = String(dados.concurso);
  telas.data.textContent = dados.data || 'NÃO INFORMADA';
  var dia = diaDaSemana(dados.data);
  telas.dia.textContent = dia ? '(' + dia + ')' : '';

  escreveFonte(origem, dados);

  /* O "ultimoConcurso" da Caixa não vale para concurso numerado: medido
     12/12/2026, ela responde true também para um sorteio antigo. A borda do
     PRÓXIMO é o maior número já visto neste aparelho. */
  var ultimo = ultimoGuardado(jogo.slug) || dados.concurso;
  habilitarSetas(dados.concurso > 1, dados.concurso < ultimo);
  atual.concurso = dados.concurso;
  history.replaceState(null, '', '#/' + jogo.slug + '/' + dados.concurso);

  var blocos = [];
  if (jogo.slug === 'duplasena') {
    blocos.push(blocoDezenas('NÚMEROS DO 1º SORTEIO', dados.dezenas));
    if (dados.segundo.length) blocos.push(blocoDezenas('NÚMEROS DO 2º SORTEIO', dados.segundo));
  } else if (jogo.slug === 'supersete') {
    blocos.push(blocoColunas('NÚMEROS SORTEADOS', dados.dezenas));
  } else {
    blocos.push(blocoDezenas('NÚMEROS SORTEADOS', dados.dezenas));
  }

  if (dados.trevos && dados.trevos.length) blocos.push(blocoTrevos('TREVOS DA SORTE', dados.trevos));
  if (dados.mes) blocos.push(blocoDestaque('MÊS DA SORTE', dados.mes));
  if (dados.time) blocos.push(blocoDestaque('TIME DO CORAÇÃO', dados.time));

  telas.palco.replaceChildren.apply(telas.palco, blocos);

  /* O nome se mede DEPOIS de o resultado estar na tela, e não só na abertura da
     faixa: as bolinhas é que decidem se a página passa de uma tela e ganha barra
     vertical — e no computador a barra come 15 px da largura. Medido em 12/12/2026
     no site publicado, a 384 px: com o palco carregado, "TIMEMANIA" a 30 px pedia
     191 px num espaço de 176 e quebrava em duas fileiras, enquanto a conta feita com
     o palco vazio dizia que cabia. A função limpa a letra antes de medir, então aqui
     ela tanto cresce quanto encolhe conforme o conteúdo. */
  ajustaNomeJogo();
}

function mostrarErro() {
  var jogo = atual.jogo;
  var bruto = lastGuardadoQualquer(jogo.slug);
  if (bruto) { mostrar(bruto, 'guardado', 'SEM INTERNET AGORA — MOSTRANDO O ÚLTIMO RESULTADO GUARDADO.'); return; }

  habilitarSetas(false, false);
  telas.concurso.textContent = '';
  telas.data.textContent = '';
  telas.dia.textContent = '';
  escreveFonte('pedindo', null);
  telas.status.textContent = 'RESULTADO NÃO CARREGADO';
  telas.status.className = 'status neutro';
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

function blocoDezenas(titulo, dezenas) {
  var bolas = elemento('div', 'bolas ' + atual.jogo.grade, dezenas.map(function (n) {
    return bola(n);
  }));
  return elemento('div', '', [elemento('h3', 'bloco-titulo', [titulo]), bolas]);
}

function blocoColunas(titulo, valores) {
  var colunas = elemento('div', 'bolas c7', valores.slice(0, 7).map(function (n, i) {
    return elemento('div', 'coluna', [
      elemento('p', 'coluna-rotulo', ['COLUNA ' + (i + 1)]),
      bola(n)
    ]);
  }));
  return elemento('div', '', [elemento('h3', 'bloco-titulo', [titulo]), colunas]);
}

function blocoTrevos(titulo, trevos) {
  var bolas = elemento('div', 'bolas c2', trevos.map(bola));
  return elemento('div', '', [elemento('h3', 'bloco-titulo', [titulo]), bolas]);
}

function blocoDestaque(titulo, valor) {
  return elemento('div', 'destaque', [
    elemento('p', 'destaque-rotulo', [titulo]),
    elemento('p', 'destaque-valor', [valor])
  ]);
}

/* A cor vem do --cor escrito no corpo pela poeCores(): nove modalidades, um só
   desenho, e nenhuma tinta repetida em cada bolinha. */
function bola(numero) {
  return elemento('div', 'bola', [numero]);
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
  telas.topo.hidden = false;
  telas.faixa.hidden = true;
  tiraCores();
  corDaBarra('#111111');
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
/* Recomeçar pela abertura da tela é o que faz a busca ir atrás do concurso mais
   novo em vez de repetir o número que já está na tela. */
telas.atualizar.addEventListener('click', function () {
  if (atual.jogo) abrirTela(atual.jogo.slug, null);
});
/* Girar o celular muda a largura da faixa, e com ela o tamanho que o nome cabe. */
window.addEventListener('resize', function () {
  if (!telas.faixa.hidden) ajustaNomeJogo();
});
window.addEventListener('hashchange', lerRota);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(function () { /* sem SW o app segue usando a rede */ });
}

desenharHome();
lerRota();
