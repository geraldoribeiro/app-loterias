# Resultados Loterias — PWA

Aplicativo de celular que mostra o resultado das loterias da Caixa com letra grande,
alto contraste e tela cheia. Feito para pessoa idosa: nove botões na primeira tela,
um toque no jogo e o sorteio aparece inteiro, com as bolinhas grandes.

Não tem servidor próprio, não precisa compilar nada e não custa nada: são arquivos
estáticos que vivem no GitHub Pages e se instalam na tela inicial do Android como
qualquer app da Play Store.

---

## Os arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | As duas telas (menu e sorteio) e as `<meta>` que fazem o Chrome abrir em tela cheia |
| `style.css` | Letra grande, botões de no mínimo 48 px, bolinhas de 56 px (48 px nos 320 px de largura, onde cinco colunas não caberiam), cores de cada jogo |
| `app.js` | Busca o resultado nas duas fontes, guarda no celular, desenha as bolinhas |
| `manifest.json` | Nome do app, ícone, `display: standalone`, `orientation: portrait` |
| `sw.js` | Service worker: guarda a casca do app para ele abrir sem internet |
| `icones/` | `icone-192.png` + `icone-512.png` + `icone-maskable-512.png` + `icone.svg` (o `.svg` é só o favicon do navegador; o Android não sabe ler SVG e por isso não está no `manifest.json`) |
| `gerar-icones.ps1` | Roda no PowerShell e regrava os três PNGs a partir da tabela de desenhos no começo do arquivo |
| `sondas/` | As medições que sustentam este documento: scripts de prova (`*.js`, `*.ps1`) e a saída de cada corrida (`stdout-*.txt`, `previa-icone.png`) |

Para mudar o app inteiro você só mexe nesses arquivos. Não há `npm`, `node_modules`
nem etapa de build — os scripts da pasta `sondas` rodam com o Node que já está no
computador (`node sondas/tres-fontes.js`) e só servem para conferir as medidas.

---

## Colocando no ar (GitHub Pages)

Este repositório já é a raiz do site: o `index.html` mora nele, não dentro de uma
pasta. Isso importa, porque o endereço publicado é sempre
`https://seu-usuario.github.io/<nome-do-repositório>/`.

### Se você está subindo o código agora, pelo terminal

```
git init
git add .
git commit -m "Versão inicial do app de loterias"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/app-loterias.git
git push -u origin main
```

Antes disso, crie o repositório **vazio** (sem README) em
[github.com/new](https://github.com/new), com **Public** marcado.

### Ligando o Pages (uma vez só)

1. Abra o repositório no navegador → **Settings**.
2. Na coluna da esquerda, **Pages**.
3. Em **Build and deployment → Source**, escolha **Deploy from a branch**.
4. Em **Branch**, escolha `main` e a pasta **`/(root)`** → **Save**.
5. Espere cerca de um minuto e recarregue a mesma tela. Vai aparecer a faixa verde
   **Your site is live at** `https://seu-usuario.github.io/app-loterias/`.
   **Abra esse endereço no celular.** Pronto.

Se um dia aparecer **404** na página publicada, são duas possibilidades e nenhuma é
mistério: o Pages ainda não terminou de construir (espere e recarregue a tela
**Settings → Pages**) ou o `index.html` foi parar dentro de uma pasta do repositório.

### Atualizando depois

```
git add .
git commit -m "o que mudou"
git push
```

O GitHub Pages refaz o site em ~1 minuto. No celular, a primeira abertura depois da
mudança ainda mostra a versão antiga (é o cache — veja "Como o app se atualiza");
a segunda abertura já vem nova.

---

## Instalando na tela inicial do Android

1. Abra o endereço `https://...github.io/...` **no Chrome** (não é no Firefox nem no
   navegador da marca do celular: o Chrome é o que instala o app direito).
2. Toque nos **três pontinhos** no canto superior direito.
3. Toque em **Adicionar à tela principal** (em algumas versões: **Instalar aplicativo**).
4. Confirme. Vai aparecer o ícone **Loterias** junto dos outros apps.

**Se os três pontinhos oferecerem só "Adicionar atalho"**, você não está no Chrome de
verdade: link aberto de dentro do WhatsApp, do Instagram ou do Facebook abre num
navegador emprestado que não instala nada. Copie o endereço, abra o Chrome, cole na
barra de cima e vá por ele — aí o menu traz a opção de instalar.

Abrindo por esse ícone o site entra **em tela cheia**, sem a barra do navegador —
é o `"display": "standalone"` do `manifest.json` junto da
`<meta name="mobile-web-app-capable" content="yes">` do `index.html`.

iPhone funciona parecido: abra no **Safari**, toque no botão **Compartilhar** e depois
em **Adicionar à Tela de Início**.

### Por que o ícone tem duas versões PNG

O lançador do Android **recorta** o ícone em círculo (ou em quadrado arredondado):
ele pega o arquivo e joga fora o que passa da forma. Com `icone-512.png` sozinho, as
quatro bolinhas encostam na borda e o recorte corta o miolo delas. Medido em
`sondas/previa-icone.png` (o `previa-icone.ps1` desenha os dois arquivos a 48 px e a
108 px, quadrados e recortados): no círculo de 108 a bolinha do **7** e a do **58**
saem mordidas.

Por isso existe `icone-maskable-512.png`: as mesmas quatro peças puxadas para dentro,
com folga para o recorte. O `manifest.json` declara os dois com `purpose` diferente —
`any` para quem desenha o quadrado inteiro, `maskable` para quem recorta — e o Android
escolhe sozinho qual usar. **O SVG não está no manifest** de propósito: lançador do
Android não rasteriza SVG, e uma entrada dessas faz o ícone cair no genérico.

---

## De onde vêm os resultados

O `app.js` consulta **duas** fontes **ao mesmo tempo** e mostra o **concurso mais alto**
das duas. Empate fica com a Caixa, que é a fonte oficial e está na posição 0 da lista
(`listarFontes`).

| # | Fonte | Endereço |
|---|---|---|
| 1 | **Caixa (oficial)** | `https://servicebus2.caixa.gov.br/portaldeloterias/api/{jogo}[/{numero}]` |
| 2 | espelho da comunidade | `https://loteriascaixa-api.herokuapp.com/api/{jogo}/{latest\|numero}` |

Sem o número do concurso, **as duas respondem o sorteio mais recente** — medido
12/12/2026 nas nove modalidades, com a única exceção do SUPER SETE, onde a Caixa
devolve erro 500. Por isso as setas ◀ ANTERIOR / PRÓXIMO ▶ pedem o número e funcionam
nas duas fontes.

### Por que as duas, e não só a mais rápida

Porque o espelho **atrasa**. Medido em 12/12/2026 no navegador dele (`sondas/tres-fontes.js`,
saída em `sondas/stdout-tres-fontes.txt`), o que cada uma chamava de "último":

| Jogo | Caixa (oficial) | Espelho | Quem estava na frente |
|---|---|---|---|
| MEGA-SENA | 3097 · 10/12/2026 | 3097 · 10/12/2026 | empate |
| LOTOFÁCIL | **3852 · 11/12/2026** | 3851 · 10/12/2026 | Caixa |
| QUINA | **7184 · 11/12/2026** | 7183 · 10/12/2026 | Caixa |
| LOTOMANIA | **3010 · 11/12/2026** | 3009 · 09/12/2026 | Caixa |
| TIMEMANIA | 2479 · 10/12/2026 | 2479 · 10/12/2026 | empate |
| DUPLA SENA | **3043 · 11/12/2026** | 3042 · 09/12/2026 | Caixa |
| DIA DE SORTE | **1370 · 11/12/2026** | 1369 · 10/12/2026 | Caixa |
| SUPER SETE | erro 500 | **932 · 09/12/2026** | espelho |
| +MILIONÁRIA | **415 · 11/12/2026** | 414 · 09/12/2026 | Caixa |

**Seis das nove** modalidades estavam um concurso atrasadas no espelho na mesma hora.
Foi exatamente isso que fez a QUINA mostrar o concurso 7183 (10/12) quando o 7184 (11/12)
já tinha sido sorteado. Consultar as duas e ficar com o número maior conserta a classe
inteira do problema, e não só a QUINA — e o SUPER SETE é a prova da outra ponta: ali é a
Caixa que está fora, e o resultado vem do espelho, com a tela dizendo isso.

O atraso do espelho não é defeito dele: é o tempo que ele leva para copiar a Caixa. Por
isso as duas são chamadas juntas e não uma depois da outra.

### A terceira fonte que foi tirada do app

Havia uma terceira, `https://api.guidi.dev.br/loteria/{jogo}/ultimo`. Ela **saiu**, por
medida e não por gosto:

- Ela não manda o cabeçalho `Access-Control-Allow-Origin`, então **o navegador recusa a
  leitura** — conferido no console do Chrome: 9 jogos deram **18 erros de CORS**, todos
  dela (`sondas/stdout-latencia.txt`: só `caixa` e `principal` aparecem com `-> *`).
- Quando respondia, devolvia **HTTP 429** ("muitas chamadas") em 4 das 9 modalidades.

Uma fonte que o navegador não consegue ler não resgata nada: ela só enchia a tela de
console e atrasava o carregamento. Se um dia ela liberar o CORS, voltar para
`listarFontes()` é acrescentar uma linha.

### O que é medido antes de cada escolha

- **Latência** (`sondas/stdout-latencia.txt`, 12/12/2026): Caixa mediana **143 ms**
  (pior 649), espelho mediana **150 ms** (pior 526). As duas juntas fecham entre
  **140 e 650 ms**.
- **Prazo** (`ESPERA_MAXIMA = 2500` ms): se uma fonte travar, a tela mostra a que
  respondeu dentro do prazo em vez de ficar esperando. Uma fonte pendurada não segura
  a tela de quem já tem resultado na mão.
- **Corpo recusado**: resposta sem dezena nenhuma, ou que traz um concurso diferente do
  pedido, é contada como falha daquela fonte (`lerFonte`), não como resultado vazio.
- **CORS das duas**: as duas mandam `Access-Control-Allow-Origin: *` nas nove
  modalidades (medido 12/12/2026, `sondas/stdout-latencia.txt`).

Se as duas falharem, a tela diz isso com todas as letras e mostra o **TENTAR DE NOVO**.

---

## Funciona sem internet?

Sim, das duas maneiras:

- **Os últimos sorteios que você abriu ficam guardados no celular** (localStorage).
  Abrindo um concurso já visto sem sinal, a tela escreve
  *"ESTÁ SEM INTERNET — MOSTRANDO O RESULTADO GUARDADO NESTE CELULAR."*; se o concurso
  ainda não estava guardado e a rede falhou, ela mostra o último que estava e diz
  *"SEM INTERNET AGORA — MOSTRANDO O ÚLTIMO RESULTADO GUARDADO."*. É a mesma tela, com
  um aviso honesto de que aquilo não acabou de chegar.
- **A casca do app** (as telas, a letra, os botões) fica no cache do service worker,
  então o aplicativo **abre** mesmo sem sinal.

Provado no navegador em 12/12/2026 com a rede desligada por dentro: a QUINA 7183 abriu
com as cinco dezenas do celular e a frase do aviso, sem pedir nada à internet.

---

## Como o app se atualiza sozinho

O `sw.js` usa a regra *"mostra o que está guardado, baixa a novidade por trás"*.
Ele entrega a cópia na hora — é o que faz o app abrir sem internet — e **ao mesmo
tempo** pede a versão nova ao servidor e troca o arquivo guardado. Resultado: depois
de qualquer mudança publicada, a **primeira** abertura do celular ainda mostra a versão
velha e a **segunda já mostra a nova**. Não precisa limpar cache nem mudar número de
versão à mão.

Isso vale só para os arquivos do app. O **resultado** do sorteio nunca passa por
esse cache: ele é buscado na internet a cada abertura e guardado numa chave própria do
localStorage (`resultados-loterias-v1:{jogo}:{concurso}`).

Se você quiser pular a fila (num teste), no Chrome do celular:
**⋮ → Configurações do site → Privacidade → Limpar dados**.

---

## Contraste medido (WCAG)

Calculado pela fórmula oficial do WCAG por uma sonda fora do app (`sondas/contraste.js`),
nas cores pedidas na especificação. Texto grande (≥ 24 px ou 18,66 px em negrito — que é o
caso dos cards e das bolinhas daqui) precisa de **3:1**.

| Jogo | Cor / texto | Razão | |
|---|---|---|---|
| QUINA | `#260085` branco | 14,78:1 | ótimo |
| TIMEMANIA | `#00FF48` preto | 13,85:1 | ótimo |
| +MILIONÁRIA | `#2E3078` branco | 11,60:1 | ótimo |
| SUPER SETE | `#A8CF45` preto | 10,50:1 | ótimo |
| LOTOFÁCIL | `#930089` branco | 8,07:1 | ótimo |
| DUPLA SENA | `#A61324` branco | 7,66:1 | ótimo |
| MEGA-SENA | `#209869` branco | 3,65:1 | passa (só texto grande) |
| DIA DE SORTE | `#CB852B` branco | 3,03:1 | passa no fio de cabelo |
| **LOTOMANIA** | `#F78100` branco | **2,59:1** | **não passa nem os 3:1** |

Ordem decrescente, do melhor para o pior. Os números vêm do arquivo de saída da sonda
(`sondas/stdout-contraste.txt`), corrido na máquina dele em 12/12/2026.

A LOTOMANIA é a cor oficial do jogo, por isso ela **continua** como foi pedida. Se um
dia quiser letra preta nesse card e nessas bolinhas, a razão sobe para
**7,28:1** (medido na mesma sonda) com a cor de fundo intacta — troca de uma linha no
`app.js` (o campo `texto` do jogo).

A seta **PRÓXIMO ▶ desabilitada** mede 2,90:1 de propósito: é o cinza de "não tem
concurso seguinte", e o WCAG dispensa controle desabilitado.

---

## Testando no computador antes de publicar

Service worker **só funciona em `http://` ou `https://`** — abrir o `index.html` com
um duplo clique (endereço `file:///`) faz o app funcionar, mas sem cache e sem o
"instalar na tela inicial". Para medir de verdade, suba um servidorzinho na pasta:

```
node sondas/servir.js
```

(a porta é a 8731 e ele serve com `Cache-Control: no-store`, que é o que permite trocar
um arquivo e ver a troca na hora). Ou, se preferir outra coisa:

```
npx serve .
py -m http.server 8000
```

e abra `http://localhost:8000`. O Chrome aceita `localhost` sem HTTPS.

---

## Perguntas rápidas

**Mudou o sorteio e o celular não mostrou?** Feche o app e abra de novo. O cache se
renova sozinho na primeira abertura (seção acima).

**Quero tirar um jogo da lista?** Apague a linha dele no array `JOGOS`, no começo do
`app.js`. As cores de texto e o formato da grade (`c5`, `c6`, `c7` = colunas) estão na
mesma linha.

**O resultado veio errado ou incompleto?** O `app.js` aceita os dois formatos que as
fontes entregam (`dezenas`, `listaDezenas`, `listaDezenasSegundoSorteio`, `trevos`,
`timeCoracao`, `mesSorte`) numa função só — `normalizar`. É nela que se arruma um
campo novo que apareceu numa fonte.

**Aparece "RESULTADO BUSCADO FORA DO SITE OFICIAL DA CAIXA"?** Isso é informativo, não
erro: o concurso chegou pelo espelho e era o mais alto dos dois. Na SUPER SETE a frase
aparece sempre, porque ali a Caixa devolve erro 500 (medido 12/12/2026).

**A borda do "PRÓXIMO ▶" não bate com o concurso que existe no site?** Ela é desenhada
pelo maior número **já visto neste aparelho**, não pelo campo `ultimoConcurso` da Caixa:
medido 12/12/2026, esse campo responde `true` também para um sorteio antigo, e a seta
ficaria apagada numa tela de concurso velho onde ainda há para onde andar.
