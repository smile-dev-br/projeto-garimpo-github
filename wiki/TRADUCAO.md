# Tradução com IA

Como o botão **Traduzir com IA** funciona: qual modelo roda, o que exatamente é pedido a ele, com quais configurações, como cada resposta é conferida, o que acontece quando ela é reprovada e onde a tradução fica guardada.

A tradução roda no próprio aparelho (desktop e Android), pelo mesmo motor do resumo (llama.cpp), sem servidor. A internet só é usada para buscar o documento no GitHub e, uma única vez, para baixar o modelo.

O resumo usa o mesmo motor, com outro modelo. Ele está em [IA.md](IA.md).

## O caminho, do documento à tradução

1. **Na primeira vez, o app baixa o modelo de tradução** (~1,1 GB) e confere o arquivo. Depois disso, não baixa mais.
2. **O idioma é detectado** assim que o documento abre, e fica salvo com o projeto.
3. Em português, ou num idioma que o app não reconhece, nada aparece. Nos outros, aparece "Este documento está em inglês." e o botão **Traduzir com IA**.
4. **O documento vira trechos:** cada título, parágrafo, item de lista ou célula de tabela vira uma linha de texto para o modelo.
5. **Os trechos são juntados em blocos** pequenos, de ~20 a 90 tokens: na prática, um parágrafo por bloco.
6. **Cada bloco vai sozinho para o modelo**, começando pelo trecho que está na tela.
7. **A resposta é conferida.** Se for reprovada, o bloco é tentado de novo, de outro jeito (até 3 vezes).
8. **A tradução entra no lugar do original** assim que o bloco termina, marcada como num diff.
9. **Cada linha traduzida é guardada**, com a linha original como chave. Reabrir o documento não roda o modelo de novo; se o README oficial mudar, só as linhas novas ou alteradas voltam para o modelo.

Na tela, o painel mostra, em ordem:

- "Baixando o modelo de IA · 42% de 1133 MB (só na primeira vez)", com a barra acompanhando o download;
- "Preparando o modelo (só na primeira vez)…";
- "Traduzindo do inglês no aparelho · 12 de 85 trechos (2 no original)", com a barra acompanhando a tradução.

O contador soma o que foi traduzido e o que ficou no original: os dois já foram tentados.

## Como a tradução aparece no documento

O documento mostra a tradução como um diff, para se ver o que já foi feito:

| Marca                                     | Significado                                                       |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Fundo verde-claro, barra verde à esquerda | trecho traduzido                                                  |
| Fundo violeta pulsando, barra violeta     | bloco que o modelo está traduzindo agora                          |
| Fundo âmbar-claro, barra âmbar            | trecho que ficou no original (a explicação aparece ao tocar nele) |

Os botões:

- **Parar:** para na hora. A tela não espera o modelo devolver o motor; o que já foi traduzido fica.
- **Continuar** / **Traduzir o que falta:** retoma do ponto onde parou.
- **Ver original** / **Ver tradução:** troca o texto e tira ou põe as marcas, sem perder nada.

As cores estão em [`src/css/markdown.css`](../source/src/css/markdown.css) (`tr-done`, `tr-working`, `tr-failed`) e acompanham o tema claro e o escuro.

## O modelo

|            |                                                                                               |
| ---------- | --------------------------------------------------------------------------------------------- |
| Modelo     | **HY-MT1.5-1.8B**, da Tencent: um modelo treinado só para traduzir (1,8 bilhão de parâmetros) |
| Arquivo    | `HY-MT1.5-1.8B-Q4_K_M.gguf`, ~1,1 GB (GGUF, quantização Q4_K_M)                               |
| Motor      | llama.cpp: `node-llama-cpp` no desktop, `llama-cpp-capacitor` no Android                      |
| Velocidade | ~10 s por bloco no PC com placa de vídeo; ~70 s no Moto g23 (estimativa)                      |
| Licença    | Tencent HY Community License, que não cobre a União Europeia, o Reino Unido e a Coreia do Sul |

O HY-MT foi escolhido numa comparação de 13 modelos traduzindo os mesmos READMEs com a mesma conferência. Ele teve a maior taxa de blocos aprovados (77%) e é o mais rápido entre os que chegaram a esse nível. Os modelos de conversa testados, inclusive o Gemma 3 1B do resumo, ficaram bem atrás.

Como o resumo, o modelo não vem no instalador nem no APK. O app baixa o arquivo na primeira vez que alguém pede uma tradução, mostra a porcentagem e confere o SHA-256. Os detalhes de onde o modelo fica estão em [IA.md](IA.md#onde-o-modelo-fica); o endereço, o tamanho e o SHA-256 estão em [`src/services/model-catalog.js`](../source/src/services/model-catalog.js).

Tudo o que define como a tradução roda está em [`src/services/translation-model.js`](../source/src/services/translation-model.js).

Trocar de modelo muda três lugares:

- `translation-model.js`: o arquivo, o formato de conversa e as configurações;
- `model-catalog.js`: o endereço, o tamanho e o SHA-256;
- o pedido em `translation.js`, porque cada modelo tem o seu.

## O que é pedido à IA

O código está em [`src/services/translation.js`](../source/src/services/translation.js). O modelo nunca recebe o HTML: recebe linhas de texto, com um Markdown mínimo que ele conhece.

### 1. O documento vira trechos

Função `findSegments`. Percorre o documento já renderizado na tela:

- **Vira trecho:** `h1`–`h6`, `p`, `li`, `dt`, `dd`, `th`, `td`, `summary` e `blockquote`. Um trecho é uma linha.
- **Não é traduzido:**
  - blocos de código (`pre`), SVGs, scripts e estilos;
  - trechos sem nenhuma letra;
  - trechos já em português, a partir de 6 palavras. Um README em português que cita uma frase em inglês tem a frase traduzida; o contrário não acontece.
- **Marcadores de linha:** títulos ganham `# `, itens de lista ganham `- `. Assim o modelo sabe o que é cada linha.
- **A formatação vai junto**, como marcas:

| No HTML                 | Para o modelo   | Na volta                                                    |
| ----------------------- | --------------- | ----------------------------------------------------------- |
| `<strong>`, `<b>`       | `**negrito**`   | o texto traduzido, em negrito                               |
| `<em>`, `<i>`           | `*itálico*`     | o texto traduzido, em itálico                               |
| `<code>`, `<kbd>`       | `` `código` ``  | **o código original, exatamente como era**, nunca traduzido |
| `<a href>`              | `[texto](1)`    | o texto traduzido, com o endereço original                  |
| imagens, selos (badges) | _saem da linha_ | voltam antes ou depois do texto traduzido                   |

O modelo só vê o número do link (`(1)`), nunca o endereço: não tem como estragá-lo.

### 2. Os trechos são juntados em blocos

Função `buildBlock`. A partir de um trecho, junta os seguintes até o bloco ter **pelo menos 20 tokens** (`BLOCK_MIN`), **sem passar de 90** (`BLOCK_MAX`).

Na prática: um parágrafo por bloco, e um título curto vai junto com o parágrafo seguinte.

Por que blocos pequenos:

- no celular cada bloco leva dezenas de segundos; um bloco pequeno mostra algo traduzido mais cedo;
- um bloco reprovado desperdiça menos trabalho;
- um modelo pequeno perde linhas quando recebe muitas de uma vez.

Um trecho sozinho com mais de 500 tokens (`LINE_MAX`) não cabe no contexto junto com a sua tradução: fica no original.

A contagem de tokens é a mesma estimativa do resumo (`estimateTokens`):

- ~3 caracteres por token em texto latino;
- 1 por caractere em chinês, japonês e coreano;
- 2 em outros alfabetos.

### 3. O bloco começa onde o leitor está

O próximo bloco começa no primeiro trecho ainda não traduzido que está na tela ou abaixo dela (`pickStart`, em `ReadmeTranslation.vue`). Quem rolou até a instalação vê a instalação traduzida primeiro.

### 4. O pedido: o do próprio modelo

O pedido é exatamente o que está na página do modelo (o "model card"). Um modelo treinado só para traduzir funciona melhor com o pedido em que foi treinado. Na comparação de modelos, esse pedido foi testado contra instrução + exemplo, que os modelos de conversa precisavam, e o pedido do próprio modelo ganhou.

O código é a função `buildTranslationPrompt`:

```text
Translate the following segment into Brazilian Portuguese, without additional explanation.
<o bloco>
```

Em português: _"Traduza o trecho a seguir para o português do Brasil, sem explicação adicional."_

Para documentos em chinês, vai o pedido em chinês da mesma página:

```text
将以下文本翻译为巴西葡萄牙语，注意只需要输出翻译后的结果，不要额外解释：
<o bloco>
```

Não há instrução de sistema nem exemplo. As marcas de formatação (`# `, `- `, `**`, `` ` ``, `[texto](n)`) vão dentro do próprio bloco, e o modelo as devolve no lugar.

### O pedido completo, como o modelo recebe

O pedido é escrito à mão no formato de conversa do Hunyuan, a família do HY-MT ([`src/services/chat-format.js`](../source/src/services/chat-format.js)):

```text
<｜hy_begin▁of▁sentence｜><｜hy_User｜>Translate the following segment into Brazilian Portuguese, without additional explanation.
# Getting started
alfa-notas keeps your notes in plain text files and finds them by [tag](1).<｜hy_Assistant｜>
```

O modelo escreve a tradução e termina com `<｜hy_place▁holder▁no▁2｜>`. Diferente do resumo, o começo da resposta **não** é pré-escrito: a primeira linha pode ser um título, um item ou um parágrafo.

## Configurações de geração

Em [`translation-model.js`](../source/src/services/translation-model.js). São as configurações recomendadas na página do modelo:

| Configuração     | Valor                                                        | O que faz                                                                  |
| ---------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------- |
| `temperature`    | 0.7                                                          | O valor da página do modelo.                                               |
| `topK`           | 20                                                           | Em cada passo, só as 20 palavras mais prováveis concorrem.                 |
| `topP`           | 0.6                                                          | Corta as palavras improváveis em cada passo.                               |
| `repeatPenalty`  | 1.05                                                         | Quase desligado: uma tradução repete as palavras do original de propósito. |
| `stop`           | `<｜hy_place▁holder▁no▁2｜>`                                 | Para no fim da resposta.                                                   |
| Nova tentativa   | temperatura 0.3 (`RETRY_TEMPERATURE`)                        | Mais estável que a primeira, mas não a mesma resposta.                     |
| Teto da resposta | 2,5 × tokens do bloco + 40 (4 × em chinês, japonês, coreano) | O português é um pouco mais longo que o inglês; o chinês cresce muito.     |

E os limites de tamanho:

| Limite                      | Valor        |
| --------------------------- | ------------ |
| Bloco, mínimo (`BLOCK_MIN`) | 20 tokens    |
| Bloco, máximo (`BLOCK_MAX`) | 90 tokens    |
| Trecho sozinho (`LINE_MAX`) | 500 tokens   |
| Contexto total              | 2.048 tokens |

## A conferência de cada resposta

Função `checkTranslation`. Toda resposta é conferida antes de entrar na tela. Uma lista vazia de problemas aprova; qualquer problema reprova o bloco inteiro.

| Problema     | Regra                                                                                                                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `empty`      | a resposta veio sem texto                                                                                                                                                                |
| `script`     | menos de 80% das letras são do alfabeto latino, ou **uma linha** tem 8 ou mais letras de outro alfabeto (uma linha em chinês esquecida no meio). Uma lista como "中文 \| English" passa. |
| `language`   | um idioma que não é o português foi reconhecido. Texto curto (menos de 6 palavras) ou ambíguo passa: "# Estruturas de Dados" não tem palavras suficientes para decidir.                  |
| `copy`       | com 4 ou mais palavras no original: mais de 70% delas voltam iguais. Com 2 ou 3: a resposta é idêntica. Uma palavra só ("# Alfa") nunca conta como cópia.                                |
| `length`     | a resposta tem menos de 0,6 ou mais de 1,9 vez o tamanho do original (de 1,2 a 6 vezes vindo de chinês, japonês ou coreano). Menor: algo sumiu. Maior: algo foi inventado.               |
| `lines`      | o número de linhas mudou: a tradução não teria como voltar ao lugar                                                                                                                      |
| `numbers`    | um número do original (versão, data, quantidade) não aparece na resposta                                                                                                                 |
| `repetition` | as mesmas 4 palavras aparecem 3 vezes, ou uma linha longa aparece duas vezes: o modelo entrou em loop                                                                                    |
| `format`     | um código ou um link sumiu, se repetiu ou foi inventado (`buildNodes` não consegue remontar a linha)                                                                                     |

Antes de contar palavras, saem código, números de link, endereços e códigos de emoji (`:beer:`): não há o que traduzir neles, e não podem contar como cópia.

**O que a conferência não pega:** um erro de sentido. Ela mede o que dá para medir (omissão, cópia, idioma errado, loop, formatação quebrada), não se a tradução está boa.

## Quando a resposta é reprovada: as novas tentativas

A IA erra; um tradutor comum não precisaria disso. Aqui cada bloco tem até 3 chances (`translateBlock`, em [`translator.js`](../source/src/services/translator.js)):

1. **1ª tentativa:** o bloco como está, com as configurações normais.
2. **2ª tentativa:** o mesmo pedido, com temperatura 0.3. Não vai aviso do que deu errado: um modelo treinado só para traduzir não entende "a tradução anterior teve problemas" e traduziria o aviso junto.
3. **3ª tentativa:** linha por linha. Cada trecho do bloco vai sozinho. Um bloco de uma linha só pula esta etapa, porque não há o que dividir.
4. **Se ainda falhar,** o trecho **fica no original**, com a barra âmbar. Isso também fica guardado: reabrir o documento não tenta de novo sozinho. **Traduzir o que falta** dá outra chance aos trechos que ficaram no original.

Cada tentativa é registrada no console, para quem depura pelo DevTools (no Android, `chrome://inspect`):

```text
[tradução] ok                { source, answer }
[tradução] copy, lines       { source, answer }
```

## O README local: só o que mudou volta para o modelo

Cada linha traduzida é guardada em [`generated.js`](../source/src/services/generated.js), com uma chave feita de:

- o modelo;
- o idioma de origem;
- **a linha original**.

É o README local, e é com ele que se faz o diff com o README oficial:

- **Reabrir um documento traduzido:** ele já abre traduzido, sem o modelo. Os trechos que ficaram no original também voltam marcados.
- **O README oficial mudou:**
  - as linhas iguais saem prontas;
  - **só as novas ou alteradas** vão para o modelo;
  - o painel avisa "Tradução salva · 3 trechos novos ou alterados desde a última vez", com **Traduzir o que falta**;
  - as linhas que o documento não tem mais são descartadas (`pruneLines`).
- **Uma tradução parada no meio** reabre como "Tradução salva pela metade", com **Traduzir o que falta**.
- **Trocar de modelo:** a chave muda, e tudo é traduzido de novo.

**Onde fica guardado depende da coleção**, como o resumo:

- **projeto na coleção** (Match ou Super Match): no aparelho (`localStorage`, chave `garimpo-generated-v1`). Abrir a coleção nunca roda o modelo de novo para o que já foi feito;
- **qualquer outro projeto:** só enquanto o app está aberto;
- **o Match leva junto** o que já tinha sido gerado: traduzir e depois dar Match guarda a tradução;
- **sair da coleção** (Passar, ou remover da coleção) apaga do aparelho.

## Resumo e tradução dividem o motor

O motor roda um trabalho de cada vez (`llm/runner.js`):

- pedir o resumo no meio de uma tradução **pausa a tradução**;
- o que já foi traduzido fica;
- **Continuar** retoma de onde parou.

No celular (4 GB de RAM) só um modelo fica carregado por vez: carregar o do resumo descarrega o da tradução, e vice-versa. No desktop os dois ficam carregados.

## Como ajustar e avaliar

- **Testes, sem o modelo:**
  - `test/unit/translation.test.js`: trechos, blocos, pedido, conferência, remontagem do HTML;
  - `test/unit/translator.test.js`: tentativas, marcas e o que fica guardado;
  - `test/unit/readme-translation.test.js`: o painel e o Parar.

  Os testes ficam em `source/test/`. Rode, dentro de `source/`, `npx vitest run --project unit`.

- **No celular:** os registros `[tradução]` no console mostram, tentativa por tentativa, o original, a resposta e o problema.

## Limitações conhecidas

- **Primeiro uso:** a primeira tradução precisa de internet para baixar o modelo (~1,1 GB).
- **Tempo no celular:** cada bloco leva dezenas de segundos num aparelho de entrada, e um README grande leva muito tempo. Por isso a tradução começa pelo trecho que está na tela, e cada bloco pronto já fica guardado.
- **Um modelo por vez no celular:** resumo e tradução usam modelos diferentes. Pedir um resumo no meio da tradução pausa a tradução e troca o modelo carregado; voltar a traduzir carrega o modelo de tradução de novo.
- **A conferência não mede qualidade:** ela pega omissão, cópia, idioma errado, loop, números trocados e formatação quebrada. Um erro de sentido, numa frase bem formada em português, passa.
- **Trechos que ficam no original:** um trecho reprovado nas três tentativas fica no original, marcado. Um trecho sozinho com mais de 500 tokens nem vai para o modelo: não cabe no contexto junto com a tradução.
- **Formatação:** só negrito, itálico, código e link são mantidos. Outras marcas (sobrescrito, tachado, `<span>`) se perdem no trecho traduzido; o texto fica.
- **Idiomas reconhecidos:** inglês, espanhol, francês, alemão, italiano, chinês, japonês, coreano e russo. Um documento em outro idioma, ou curto e ambíguo demais para decidir, não mostra o botão.
- **Tradução guardada só na coleção:** fora da coleção, a tradução vale enquanto o app está aberto; depois, o documento precisa ser traduzido de novo.
- **Licença do modelo:** a licença do HY-MT (Tencent HY Community License) não cobre a União Europeia, o Reino Unido e a Coreia do Sul.
