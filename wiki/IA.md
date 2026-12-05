# Resumo com IA

Como o botão **Resumir com IA** funciona: qual modelo roda, o que exatamente é pedido a ele, com quais configurações, o que o app faz com a resposta e como ajustar tudo isso.

O resumo roda no próprio aparelho (desktop e Android), sem servidor. A internet só é usada para buscar o README no GitHub e, uma única vez, para baixar o modelo.

O resumo de um projeto da coleção (Match ou Super Match) fica salvo no aparelho, e abrir a coleção não roda o modelo de novo. Dos outros projetos, o resumo vale enquanto o app está aberto (`generated.js`).

A tradução do documento usa o mesmo motor, com outro modelo. Ela está em [TRADUCAO.md](TRADUCAO.md).

## O caminho, do toque ao resumo

1. **Na primeira vez, o app baixa o modelo** (~806 MB) e confere o arquivo. Depois disso, não baixa mais.
2. O app pega **o documento que está na tela**, no HTML que o GitHub gera. Pode ser o README do projeto ou outro documento do repositório aberto por um link dele, como uma tradução ou um guia. Se você abriu a versão em português do README, é ela que é resumida.
3. **O README vira texto enxuto:** sai tudo que gasta espaço e não diz o que o projeto é.
4. **O texto é cortado** para caber no modelo (~1.000 tokens).
5. **O prompt é montado** com a instrução, um exemplo pronto, o texto do projeto e o começo da resposta.
6. **O modelo escreve** a continuação, e o texto aparece na tela enquanto é escrito.
7. **A resposta é limpa** (sem markdown, no máximo 3 frases) e **o idioma é conferido**.
8. Se a resposta não veio em português, **o app tenta de novo** uma vez, com um começo mais firme.
9. O resumo fica guardado, um por documento: voltar a um projeto ou documento já resumido não roda o modelo outra vez.

Na tela, isso aparece como avisos:

| Aviso                                                          | Quando                                                                 |
| -------------------------------------------------------------- | ---------------------------------------------------------------------- |
| "Baixando o modelo de IA · 42% de 806 MB (só na primeira vez)" | o modelo ainda não está no aparelho                                    |
| "Preparando o modelo (só na primeira vez)…"                    | o modelo está sendo carregado na memória                               |
| "Lendo o README…"                                              | o modelo está processando o prompt; no celular é a parte mais demorada |
| "Escrevendo o resumo…"                                         | o texto está saindo                                                    |

## O modelo

|            |                                                                                        |
| ---------- | -------------------------------------------------------------------------------------- |
| Modelo     | **Gemma 3 1B it**, do Google (1 bilhão de parâmetros, treinado para seguir instruções) |
| Arquivo    | `gemma-3-1b-it-Q4_K_M.gguf`, ~806 MB                                                   |
| Formato    | GGUF com quantização Q4_K_M: pesos em ~4 bits, para caber e rodar num celular          |
| Motor      | llama.cpp: `node-llama-cpp` no desktop, `llama-cpp-capacitor` no Android               |
| Contexto   | 2.048 tokens: prompt, README e resposta precisam caber aí                              |
| Velocidade | ~3–5 s por resumo no PC com placa de vídeo; ~110 s no Moto g23 (estimativa)            |

O Gemma 3 1B foi escolhido numa comparação de modelos, com 34 READMEs lado a lado. Ele substituiu o Qwen2.5-0.5B, usado antes, porque escreve resumos mais fiéis ao texto e um português melhor. O custo é a velocidade: no celular ele é mais lento que o modelo anterior. O tamanho (~806 MB) ainda cabe num celular de 4 GB de RAM.

### Onde o modelo fica

O instalador e o APK não levam o modelo. Na primeira vez que alguém pede um resumo, o app baixa o arquivo do Hugging Face, mostra a porcentagem e confere o SHA-256. Se o arquivo vier corrompido, é descartado.

| Onde            | Pasta do modelo                                                              | Quem baixa                                                                                      |
| --------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Desktop         | pasta de dados do usuário (no Linux, `~/.config/Garimpo Open Source/models`) | o app (`source/src-electron/llm/model-files.js`); se a conexão cair, continua de onde parou     |
| Android         | armazenamento interno do app                                                 | o app (`ModelAssetPlugin.java`)                                                                 |
| Desenvolvimento | uma pasta local do projeto, fora do git                                      | `npm run setup` ou `npm run model:download`; `npm run model:push` copia para o celular pelo USB |

O endereço, o tamanho e o SHA-256 de cada modelo ficam num lugar só: [`src/services/model-catalog.js`](../source/src/services/model-catalog.js).

Tudo o que define como o modelo roda está em [`src/services/summary-model.js`](../source/src/services/summary-model.js). Desktop, Android e o script de avaliação leem dali, então rodam o mesmo arquivo com as mesmas configurações.

## O que é pedido à IA

Esta é a parte central. O modelo não recebe o README do jeito que ele é, nem uma pergunta solta: recebe um texto montado em quatro partes. O código está em [`src/services/summary.js`](../source/src/services/summary.js).

### 1. O README vira texto enxuto

Isso é feito pela função `readmeToText`, a partir do HTML do README:

- **Sai:** blocos de código, imagens, SVGs, tabelas, seções recolhidas (`<details>`), scripts e estilos. Também saem linhas sem nenhuma letra (fileiras de badges, separadores) e linhas repetidas.
- **Fica:** títulos (viram `# Título`), parágrafos, itens de lista (viram `- item`) e citações.

O motivo: código e tabelas custam muitos tokens e quase nada dizem sobre _o que_ o projeto é. O modelo tem pouco espaço e precisa da apresentação, não do `npm install`.

### 2. O texto é cortado em ~1.000 tokens

Isso é feito pela função `fitToBudget`. Ela guarda linhas inteiras **a partir do começo** até completar 1.000 tokens (`README_TOKENS`) e descarta o resto. O começo do README é onde fica a apresentação do projeto, então é o que mais importa.

A contagem de tokens é uma estimativa (`estimateTokens`), sem rodar o tokenizador: ~3 caracteres por token em texto latino, 1 por caractere em chinês, japonês e coreano, e 2 em outros alfabetos. É por isso que um README em chinês "acaba" bem antes.

A descrição curta do GitHub (`repo.description`) entra antes do README, como primeira linha do texto. Se não houver descrição nem texto no README, o app não chama o modelo e avisa "Este README não tem texto para resumir.". Sem nada para ler, um modelo pequeno inventa um projeto inteiro.

### 3. O prompt: instrução, exemplo e o projeto

O prompt tem três partes, nesta ordem.

**a) Instrução** (o papel e as regras):

```text
You write short summaries of software projects in Brazilian Portuguese. The text may be in any language. Answer with 2 or 3 sentences: what the project is, what it does and who it is for. Use only facts from the text. Plain text only.
```

Em português: _"Você escreve resumos curtos de projetos de software em português do Brasil. O texto pode estar em qualquer idioma. Responda com 2 ou 3 frases: o que o projeto é, o que faz e para quem é. Use só fatos do texto. Só texto simples."_

Cada pedaço tem um motivo:

| Trecho                                       | Por quê                                                                       |
| -------------------------------------------- | ----------------------------------------------------------------------------- |
| "in Brazilian Portuguese"                    | o resumo é para o usuário do app, que lê em português                         |
| "The text may be in any language"            | avisa que um README em chinês ou francês ainda deve virar resumo em português |
| "2 or 3 sentences"                           | é um resumo de card, não um texto; e cada token custa tempo no celular        |
| "what it is, what it does and who it is for" | diz _o que_ procurar no texto, em vez de deixar o modelo escolher             |
| "Use only facts from the text"               | reduz invenção                                                                |
| "Plain text only"                            | sem markdown, listas ou negrito, que não cabem no card                        |

A instrução está **em inglês de propósito**: nos testes com READMEs reais, os modelos pequenos seguiram melhor instruções em inglês do que em português.

**b) Um exemplo pronto** (uma pergunta e a resposta esperada). O exemplo de verdade está em `summary.js`; aqui ele aparece no mesmo formato, com um projeto fictício:

```text
[usuário]
Project name: alfa-notas

Text:
alfa-notas is a command-line tool that keeps your notes in plain text files and finds them by tag. It works offline and syncs through any folder you choose.

[modelo]
O alfa-notas é uma ferramenta de linha de comando que guarda anotações em arquivos de texto e as encontra por etiquetas. Funciona sem internet e é voltado para quem quer organizar notas sem sair do terminal.
```

Modelos pequenos aprendem muito mais com um exemplo do que com regras. Esse mostra de uma vez o formato da entrada, uma resposta em português a partir de um texto em inglês, o tamanho certo e o começo "O <projeto> é". Duas alternativas foram testadas e ficaram piores:

- **dois exemplos:** o conteúdo do segundo vazava para as respostas;
- **rótulos de metadados**, como estrelas e linguagem: o modelo copiava os rótulos de volta.

**c) O projeto de verdade**, no mesmo formato do exemplo:

```text
Project name: <nome do repositório>

Text:
<descrição do GitHub>
<README enxuto e cortado>
```

### 4. O começo da resposta já vem escrito

O prompt termina abrindo a vez do modelo e **já escrevendo as primeiras palavras da resposta**: `O <projeto> é`. O modelo só continua dali.

Sem isso, o modelo tende a responder no idioma do README (chinês, espanhol…), ignorando a instrução. Começando a frase em português, a continuação natural é em português. Por isso o prompt é escrito à mão no formato de conversa do modelo ([`src/services/chat-format.js`](../source/src/services/chat-format.js)): as APIs de chat dos plugins não têm um jeito confiável de começar a resposta pelo modelo.

### O prompt completo, como o modelo recebe

O Gemma não tem um papel de "sistema": a instrução abre a primeira mensagem do usuário. Os marcadores `<start_of_turn>` e `<end_of_turn>` são tokens especiais do Gemma que separam as mensagens. O `<bos>` do começo é posto pelo próprio arquivo do modelo.

```text
<start_of_turn>user
You write short summaries of software projects in Brazilian Portuguese. The text may be in any language. Answer with 2 or 3 sentences: what the project is, what it does and who it is for. Use only facts from the text. Plain text only.

Project name: alfa-notas

Text:
alfa-notas is a command-line tool that keeps your notes in plain text files and finds them by tag. It works offline and syncs through any folder you choose.<end_of_turn>
<start_of_turn>model
O alfa-notas é uma ferramenta de linha de comando que guarda anotações em arquivos de texto e as encontra por etiquetas. Funciona sem internet e é voltado para quem quer organizar notas sem sair do terminal.<end_of_turn>
<start_of_turn>user
Project name: <nome>

Text:
<descrição>
<README enxuto><end_of_turn>
<start_of_turn>model
O <nome> é
```

### Exemplo (fictício)

Um README de um projeto inventado, `beta-painel`, com logo, badges, vídeo, uma tabela de recursos, um bloco de instalação e as seções de apresentação. Depois da limpeza e do corte, chega ao modelo assim:

```text
Project name: beta-painel

Text:
A dashboard for small teams
# beta-painel
Build charts and dashboards from your spreadsheets in minutes.
# Why beta-painel?
- Drag-and-drop chart builder, no code needed
- Connects to CSV files and SQL databases
- Share a dashboard with a link
# Installation
Run the installer for your system and open the app.
# Contributing
...
```

O logo, os badges, o vídeo, a tabela e o bloco de instalação não aparecem: foram removidos na limpeza. Sobram os títulos, os parágrafos e os itens de lista.

Uma resposta típica:

> O beta-painel é uma ferramenta para criar gráficos e painéis a partir de planilhas, sem precisar programar. Ele se conecta a arquivos CSV e bancos de dados SQL e permite compartilhar um painel por link, e é voltado para equipes pequenas.

## Configurações de geração

Ficam em [`summary-model.js`](../source/src/services/summary-model.js), no objeto `GENERATION`:

| Configuração    | Valor                            | O que faz                                                                                                                                                                      |
| --------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `maxTokens`     | 120                              | Teto da resposta. 2–3 frases cabem com folga, e divagações são cortadas no celular lento.                                                                                      |
| `temperature`   | 0.3                              | Baixa: respostas previsíveis e presas ao texto. Mais alta = mais variação e mais invenção.                                                                                     |
| `topK`          | 40                               | Em cada passo, só as 40 palavras mais prováveis concorrem.                                                                                                                     |
| `topP`          | 0.9                              | Ignora as palavras mais improváveis em cada passo.                                                                                                                             |
| `repeatPenalty` | 1.1                              | Desestimula repetir as mesmas palavras, um vício de modelos pequenos.                                                                                                          |
| `stop`          | `<end_of_turn>`, linha em branco | Para de escrever no fim da resposta. A linha em branco também para: depois do primeiro parágrafo, o modelo costuma começar a listar as seções do README, o que só gasta tempo. |

E os limites de espaço:

| Limite                            | Valor        |
| --------------------------------- | ------------ |
| Contexto total (`CONTEXT_TOKENS`) | 2.048 tokens |
| Texto do README (`README_TOKENS`) | 1.000 tokens |
| Resposta (`SUMMARY_TOKENS`)       | 120 tokens   |

O que sobra (~900 tokens) cobre a instrução, o exemplo, a descrição e a margem de erro da estimativa de tokens.

## O que o app faz com a resposta

Em [`summary.js`](../source/src/services/summary.js) e [`summarizer.js`](../source/src/services/summarizer.js):

1. **Limpeza** (`cleanSummary`): tira markdown (`*`, `_`, `` ` ``, `#`, `>`) e rótulos como "Resumo:", que modelos pequenos acrescentam mesmo sem pedir. Descarta a última frase se ela foi cortada no meio pelo limite de tokens e guarda no máximo 3 frases.
2. **Alfabeto** (`isUsableSummary`): pelo menos 80% das letras precisam ser do alfabeto latino, e a resposta precisa ter pelo menos 20 caracteres. Um nome como 网易云 dentro de uma frase em português passa; uma resposta em chinês não. Se falhar, o app mostra "O modelo não conseguiu resumir este README."
3. **Idioma** (`looksPortuguese`): francês, espanhol e inglês usam o mesmo alfabeto. Por isso o app conta palavras pequenas típicas de cada idioma ("é", "um", "para", "não" contra "est", "pour", "the"…) e terminações que só o português usa ("-ção", "-ões"). O português precisa ganhar.
4. **Nova tentativa:** se o idioma não for português, o modelo roda de novo, agora com o começo `O <projeto> é um projeto`. O motivo: com `O <projeto> é`, o modelo às vezes emendava o "é" numa palavra francesa ("élabore une…") e seguia em francês. "é um projeto" só continua bem em português e serve para qualquer projeto.
5. Se a segunda tentativa também falhar, o app mostra "O modelo respondeu em outro idioma. Tente de novo."

Roda um trabalho por vez no motor. Começar outro resumo, ou fechar os detalhes, interrompe o anterior. Um resumo pedido no meio de uma tradução pausa a tradução. No celular, só um modelo fica carregado por vez: carregar o do resumo descarrega o da tradução (`llm/runner.js`).

## Como ajustar e avaliar

O prompt e as configurações são iguais em todas as plataformas, então o ciclo é: **mudar, testar no desktop e só depois gerar o APK**. Dentro de `source/`:

```bash
npm run summary:eval                                  # resume a lista padrão de projetos
npm run summary:eval -- dono/projeto-a dono/projeto-b  # projetos específicos
npm run summary:eval -- --cpu                         # sem placa de vídeo, mais perto do celular
```

O script ([`scripts/eval-summaries.js`](../source/scripts/eval-summaries.js)) usa o mesmo código do app e grava um relatório local. Para cada projeto, o relatório traz o resumo, o tempo, a descrição do GitHub e **o texto exato que o modelo leu**. É por esse texto que se descobre se um resumo ruim veio do modelo ou do corte do README. Os READMEs baixados ficam guardados no computador, porque o GitHub só permite 60 downloads de README por hora sem token.

A lista padrão mistura de propósito READMEs em inglês, chinês e espanhol, para pegar resumos no idioma errado.

Ao ler um relatório, confira:

- **Idioma:** está tudo em português? Palavras soltas em outro idioma indicam que o modelo está colando do README.
- **Fatos:** o resumo diz algo que não está no "texto que o modelo leu"? Então é invenção.
- **Conteúdo:** o resumo responde _o que é, o que faz e para quem_?
- **Tamanho e tempo:** 2–3 frases; no PC, poucos segundos.

Os testes também cobrem essa parte, todos em `source/test/`:

- sem o modelo: `unit/summary.test.js`, `unit/summarizer.test.js` e `unit/model-catalog.test.js`;
- com o modelo real, se ele foi baixado: `integration/desktop-summary.test.js`.

Rode `npm test` depois de mexer no prompt.

## Limitações conhecidas

- **Erros de fato:** o modelo às vezes atribui ao projeto algo que o README não diz.
- **Idioma misturado:** a conferência pega respostas em outro idioma, mas não palavras soltas no meio de uma frase em português.
- **Só o começo do README:** o corte guarda o início. Projetos que se apresentam só no fim, ou que abrem com uma longa lista de badges e links, recebem resumos piores.
- **README sem texto:** READMEs feitos só de imagens, código ou tabelas não têm o que resumir; o app avisa em vez de inventar.
- **Cota do GitHub:** sem README (cota de 60 por hora esgotada), não há resumo.
- **Primeiro uso:** o primeiro resumo precisa de internet para baixar os ~806 MB do modelo.
