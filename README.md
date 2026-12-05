<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="wiki/elementos/logo-fundo-escuro.svg">
    <img src="wiki/elementos/logo-fundo-claro.svg" alt="Garimpo Open Source — um projeto por vez" width="300">
  </picture>
</p>

<h3 align="center">Descubra projetos open source do GitHub.</h3>

<p align="center">
  Deslize os cards, avalie e monte sua coleção. No desktop e no Android, uma IA que roda no próprio aparelho
  resume o README e o traduz para o português.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/vers%C3%A3o-0.1.0-E6A817?style=for-the-badge" alt="versão 0.1.0">
  <img src="https://img.shields.io/badge/Linux-testado-C1440E?style=for-the-badge&logo=linux&logoColor=white" alt="Linux">
  <img src="https://img.shields.io/badge/Windows-configurado-014D4E?style=for-the-badge&logo=windows&logoColor=white" alt="Windows">
  <img src="https://img.shields.io/badge/Android-7.0%2B-6A0DAD?style=for-the-badge&logo=android&logoColor=white" alt="Android 7.0+">
</p>
<p align="center">
  <img src="https://img.shields.io/badge/Node.js-24-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 24">
  <img src="https://img.shields.io/badge/Vue-3-4FC08D?style=flat-square&logo=vuedotjs&logoColor=white" alt="Vue 3">
  <img src="https://img.shields.io/badge/Quasar-2-1976D2?style=flat-square&logo=quasar&logoColor=white" alt="Quasar 2">
  <img src="https://img.shields.io/badge/IA-no%20aparelho-A45EE5?style=flat-square" alt="IA no aparelho">
  <img src="https://img.shields.io/badge/sem%20login-sem%20servidor-C2B280?style=flat-square" alt="sem login, sem servidor">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-MIT-FFBF00?style=flat-square" alt="Licença MIT"></a>
</p>

<p align="center">
  <a href="#-baixar"><b>Baixar</b></a> ·
  <a href="#-começo-rápido"><b>Começo rápido</b></a> ·
  <a href="#-funcionalidades"><b>Funcionalidades</b></a> ·
  <a href="#-ia-no-aparelho"><b>IA no aparelho</b></a> ·
  <a href="#-onde-roda"><b>Onde roda</b></a> ·
  <a href="CONTRIBUTING.md"><b>Contribuir</b></a> ·
  <a href="CHANGELOG.md"><b>Changelog</b></a>
</p>

<img src="wiki/elementos/faixa-kente.svg" alt="" width="100%" height="6">

## 📥 Baixar

<p align="center">
  <a href="https://github.com/smile-dev-br/projeto-garimpo-github/releases/latest"><img src="https://img.shields.io/badge/Linux-AppImage%20%C2%B7%20.deb-C1440E?style=for-the-badge&logo=linux&logoColor=white" alt="Baixar para Linux"></a>
  <a href="https://github.com/smile-dev-br/projeto-garimpo-github/releases/latest"><img src="https://img.shields.io/badge/Windows-instalador-014D4E?style=for-the-badge&logo=windows&logoColor=white" alt="Baixar para Windows"></a>
  <a href="https://github.com/smile-dev-br/projeto-garimpo-github/releases/latest"><img src="https://img.shields.io/badge/Android-APK-6A0DAD?style=for-the-badge&logo=android&logoColor=white" alt="Baixar para Android"></a>
</p>

Os arquivos ficam na página da [última versão](https://github.com/smile-dev-br/projeto-garimpo-github/releases/latest). Escolha o do seu aparelho:

| Sistema    | Arquivo                                  | Como instalar                                                                                         |
| ---------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 🐧 Linux   | `Garimpo-<versão>-linux-x64.AppImage`    | dê permissão de execução e abra; não precisa instalar                                                 |
| 🐧 Linux   | `Garimpo-<versão>-linux-amd64.deb`       | Debian, Ubuntu e derivados: abra o arquivo ou `sudo apt install ./<arquivo>`                          |
| 🪟 Windows | `Garimpo-<versão>-windows-x64-setup.exe` | abra e siga; o Windows pode avisar "editor desconhecido": **Mais informações → Executar assim mesmo** |
| 🤖 Android | `Garimpo-<versão>-android.apk`           | abra no celular e permita instalar apps desta fonte                                                   |

> [!NOTE]
> Os modelos de IA não vêm no instalador: são baixados na primeira vez que você pede um resumo ou uma tradução
> (~806 MB para o resumo, ~1,1 GB para a tradução).

<img src="wiki/elementos/faixa-kente.svg" alt="" width="100%" height="6">

## ✨ Funcionalidades

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🃏 Cards</h3>
      Ocupando a tela, com arraste por toque ou mouse: <b>esquerda</b> passa, <b>direita</b> dá Match,
      <b>cima</b> dá Super Match e <b>baixo</b> abre os detalhes. Há botões equivalentes.
    </td>
    <td width="50%" valign="top">
      <h3>📖 Detalhes</h3>
      Descrição, métricas, tópicos e o README completo, renderizado pelo próprio GitHub e sanitizado com
      DOMPurify. As imagens do README abrem num visualizador.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>🔗 Documentos do repositório</h3>
      Um link do README para outro documento do mesmo repositório (uma tradução, um guia, uma pasta com
      README) abre no próprio painel, com <b>Voltar</b>. Links para código, issues e outros sites abrem no
      navegador.
    </td>
    <td valign="top">
      <h3>💎 Coleção</h3>
      Os projetos que receberam Match ou Super Match, guardados no aparelho, com destaque e filtro para
      Super Match.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>🧠 Resumo com IA</h3>
      Um resumo curto do README, em português, gerado no aparelho.
      <a href="wiki/IA.md">Como funciona</a>.
    </td>
    <td valign="top">
      <h3>🌍 Tradução com IA</h3>
      O documento aberto é traduzido para o português no próprio lugar, bloco a bloco, começando pelo trecho
      na tela, mantendo links e código. <b>Ver original</b> troca de volta.
      <a href="wiki/TRADUCAO.md">Como funciona</a>.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <h3>🎯 Filtro de busca</h3>
      Interesses (ligar, desligar, adicionar à mão), faixa de estrelas (slider com mínimo e máximo) e
      prioridades: mais estrelas, mais forks, atualizados recentemente, recém-criados.
    </td>
    <td valign="top">
      <h3>📦 Exportar e importar</h3>
      A lista de matchs num arquivo <code>.gmatch</code> (JSON Lines: um match por linha). Importar junta os
      matchs à coleção, sem apagar nada. No Android, o arquivo vai direto para
      <code>Documentos/Garimpo/</code>, sem sobrescrever um anterior.
    </td>
  </tr>
</table>

> [!TIP]
> **O que a IA gerou fica guardado.** O resumo e a tradução de um projeto da coleção ficam no aparelho, e abrir a
> coleção não roda o modelo de novo. Dos outros projetos, valem enquanto o app está aberto. Dar Match guarda o que já
> foi gerado; tirar da coleção apaga.

<img src="wiki/elementos/faixa-kente.svg" alt="" width="100%" height="6">

## 🚀 Começo rápido

**Requisitos:** Node.js 24 e Git. Para o Android, também o Java e o Android SDK (ver [Gerar o APK](#-gerar-o-apk)).

```bash
git clone https://github.com/smile-dev-br/projeto-garimpo-github.git garimpo
cd garimpo/source
npm run setup         # instala tudo, baixa o Electron e os modelos de IA (~1,9 GB, só na primeira vez)
npm run dev:desktop   # abre o app no computador, com IA
```

Na janela que abrir, toque em **Ver detalhes** num projeto e depois em **Resumir com IA**.

> [!NOTE]
> Se você pular o `npm run setup`, os outros comandos instalam o que faltar sozinhos.

### 🧰 Comandos

Todos dentro de `source/`:

```bash
npm run setup           # instala tudo e baixa os modelos (pode rodar de novo quando quiser)
npm run dev             # app no navegador (sem IA)
npm run dev:desktop     # app no computador, com IA
npm test                # testes (os que usam o modelo real só rodam se ele foi baixado)
npm run lint            # formata e confere o código
npm run build           # gera o app web
npm run build:desktop   # gera os instaladores do desktop
npm run build:android   # gera o APK de teste
npm run model:download  # baixa (ou confere) os modelos usados no desenvolvimento
npm run model:push      # copia os modelos para o celular pelo USB
npm run summary:eval    # resume READMEs reais com o código do app e gera um relatório
npm run elements        # redesenha ícones e aberturas a partir de elements/
npm run version:set     # mostra ou troca a versão do projeto
```

### 📁 Pastas

| Pasta / arquivo   | O que é                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `source/`         | a aplicação: código, scripts e testes. Todos os comandos `npm` rodam aqui.                                                     |
| `wiki/`           | a documentação: [IA.md](wiki/IA.md) (resumo), [TRADUCAO.md](wiki/TRADUCAO.md) (tradução) e as artes do projeto em `elementos/` |
| `README.md`       | este arquivo                                                                                                                   |
| `CHANGELOG.md`    | o que mudou em cada versão                                                                                                     |
| `CONTRIBUTING.md` | como contribuir: branches, commits, versão e release                                                                           |
| `LICENSE`         | a licença (MIT)                                                                                                                |
| `SECURITY.md`     | como avisar de uma falha de segurança                                                                                          |
| `.github/`        | modelos de issue e de pull request e o CI (lint e testes a cada push)                                                          |

<img src="wiki/elementos/faixa-kente.svg" alt="" width="100%" height="6">

## 💻 Onde roda

| Plataforma   | Sistema                                   | IA  | Situação                                               |
| ------------ | ----------------------------------------- | --- | ------------------------------------------------------ |
| 🐧 Desktop   | Linux, 64 bits (AppImage ou .deb)         | ✅  | testado                                                |
| 🪟 Desktop   | Windows 10 ou mais novo, 64 bits          | ✅  | instalador configurado, ainda não testado              |
| 🍎 Desktop   | macOS                                     | —   | sem instalador                                         |
| 🤖 Android   | Android 7.0 ou mais novo, 64 bits (arm64) | ✅  | testado                                                |
| 🌐 Navegador | qualquer navegador atual (`npm run dev`)  | ❌  | só para desenvolvimento: o navegador não roda o modelo |

Resumo e tradução usam os mesmos modelos, pedidos e configurações no desktop e no Android.

| Plataforma | Pasta (em `source/`) | Abrir                 | Gerar                   |
| ---------- | -------------------- | --------------------- | ----------------------- |
| Navegador  | `src/`               | `npm run dev`         | `npm run build`         |
| Desktop    | `src-electron/`      | `npm run dev:desktop` | `npm run build:desktop` |
| Android    | `src-capacitor/`     | —                     | `npm run build:android` |

<img src="wiki/elementos/faixa-kente.svg" alt="" width="100%" height="6">

## 🧠 IA no aparelho

Resumo e tradução rodam no próprio aparelho, pelo llama.cpp, sem servidor. Cada um tem o seu modelo:

| Uso         | Modelo        | Tamanho |
| ----------- | ------------- | ------- |
| 📝 Resumo   | Gemma 3 1B    | ~806 MB |
| 🌍 Tradução | HY-MT1.5-1.8B | ~1,1 GB |

> [!NOTE]
> **Os modelos não vão no instalador nem no APK.** Na primeira vez que você pede um resumo ou uma tradução, o app
> baixa o modelo, mostra a porcentagem e confere o arquivo. Depois disso, não baixa mais.

- **Um motor, duas plataformas.** O app conhece uma interface só (`source/src/services/llm/index.js`). No desktop,
  ela roda com `node-llama-cpp` no processo principal do Electron, usando a placa de vídeo quando há. No Android, roda
  com o plugin `llama-cpp-capacitor`.
- **Um trabalho por vez.** Pedir um resumo no meio de uma tradução pausa a tradução. No celular, só um modelo fica
  carregado por vez.
- **Ajuste no desktop primeiro.** Pedidos, limites e configurações são os mesmos nas duas plataformas, então o ciclo
  é: mudar, testar no desktop (`npm run summary:eval`) e só depois gerar o APK.

Os detalhes (o que é pedido a cada modelo, as configurações, a conferência das respostas) estão em
[wiki/IA.md](wiki/IA.md) e [wiki/TRADUCAO.md](wiki/TRADUCAO.md).

<details>
<summary><b>🩹 Patch do plugin do Android</b></summary>

<br>

O `llama-cpp-capacitor` 0.1.5 vem com problemas no Android. O patch em `source/src-capacitor/patches/` corrige e é
reaplicado a cada `npm install` em `src-capacitor/`:

- compila as rotinas ARM (NEON e dotprod) do llama.cpp, que vinham desligadas;
- respeita top_k, top_p, a penalidade de repetição, as palavras de parada, o fim de texto do modelo e `n_threads`;
- envia o texto para a tela enquanto gera;
- faz o `stopCompletion` parar de fato e roda a geração fora da thread compartilhada do Capacitor.

</details>

<img src="wiki/elementos/faixa-kente.svg" alt="" width="100%" height="6">

## 📜 Regras do app

- 💎 Só Match e Super Match entram na coleção.
- 🏷️ Só o Super Match cria interesses: os tópicos do projeto viram interesses. Remover o projeto tira os tópicos que
  só ele tinha.
- 🗑️ Qualquer interesse pode ser excluído no filtro. Um interesse vindo de Super Match volta se você der um novo Super
  Match num projeto com aquele tópico, ou digitá-lo de novo.
- 🔁 Cada rodada faz 3 consultas. Com interesses e "Misturar com descobertas gerais" ligado, 2 seguem os interesses e 1
  é geral. Desligado, as 3 seguem os interesses.
- 🌱 "Recém-criados" são os criados nos últimos 30 dias, ordenados por estrelas, porque a API de busca não ordena por
  data de criação.
- 🧹 "Limpar memória", no fim da Coleção, apaga coleção, interesses, filtros e histórico de vistos deste aparelho.

<details>
<summary><b>⭐ Como funciona o slider de estrelas</b></summary>

<br>

Um slider com mínimo e máximo, em escala logarítmica (cada potência de 10 ganha um pedaço do trilho). O fim do trilho
é o número de estrelas do projeto mais estrelado do GitHub + 100 mil, arredondado para o múltiplo de 50 mil mais
próximo; esse número é buscado no GitHub uma vez por semana. Alça no fim = sem limite. Dentro da faixa escolhida, cada
consulta sorteia uma fatia (até 1 mil, 1 mil–10 mil, 10 mil–100 mil, mais de 100 mil), para a rodada misturar projetos
pequenos e grandes.

</details>

### 🐙 API do GitHub e limites

O app usa a API REST pública do GitHub, sem token: tudo roda no aparelho.

> [!WARNING]
> Não coloque tokens pessoais no código.

- **Busca** (os cards): 10 consultas por minuto.
- **README** (os detalhes, o resumo e a tradução): 60 por hora por IP. Quando a cota acaba, os cards continuam
  chegando, mas o README, o resumo e a tradução ficam indisponíveis até ela voltar.

<img src="wiki/elementos/faixa-kente.svg" alt="" width="100%" height="6">

## 🤖 Gerar o APK

O projeto Android está em `source/src-capacitor/` (app id `com.garimpo.opensource`). Para compilar, instale uma vez:

1. **Java (JDK) 21**.
2. **Android Studio**. Abra-o uma vez para ele baixar o Android SDK.
3. No Android Studio: **Settings → Languages & Frameworks → Android SDK → aba SDK Tools**, marque **Show Package
   Details** e instale **NDK (Side by side) `29.0.13113456`** e **CMake `3.22.1`**. O llama.cpp é compilado a partir do
   código-fonte.

Depois, dentro de `source/`:

```bash
npm run build:android
```

O comando confere o Java, o SDK, o NDK e o CMake e explica em português o que faltar. Ele acha o SDK na pasta padrão do
Android Studio ou pela variável `ANDROID_HOME`. A primeira compilação demora alguns minutos. No fim, o comando mostra
onde ficou o APK e como instalá-lo pelo USB.

- Esse APK é de teste, assinado com a chave de debug do computador.
- `npm run build:android -- release` gera o APK que vai para download (`Garimpo-<versão>-android.apk`), assinado com a chave do projeto. Sem as variáveis da chave, o comando para e diz qual falta.
- O APK é só arm64-v8a e roda do Android 7.0 em diante.
- A versão do APK e dos instaladores é a do projeto, no formato X.Y.Z (veja o [CONTRIBUTING.md](CONTRIBUTING.md)).

> [!IMPORTANT]
> Um APK de release é assinado com a chave do projeto, que nunca entra no repositório. O build lê a chave das
> variáveis `GARIMPO_KEYSTORE`, `GARIMPO_KEYSTORE_PASSWORD`, `GARIMPO_KEY_ALIAS` e `GARIMPO_KEY_PASSWORD`. Sem a mesma
> chave, uma versão nova do APK não instala por cima da anterior.

## 🖥️ Gerar os instaladores do desktop

```bash
npm run build:desktop
```

Gera os instaladores do sistema em que roda, com o electron-builder. No Linux, `npm run build:desktop -- win` gera também o do Windows (precisa do Wine):

| Sistema    | Arquivo                                                                    |
| ---------- | -------------------------------------------------------------------------- |
| 🐧 Linux   | `Garimpo-<versão>-linux-x64.AppImage` e `Garimpo-<versão>-linux-amd64.deb` |
| 🪟 Windows | `Garimpo-<versão>-windows-x64-setup.exe`                                   |

Os instaladores têm ~190 MB. Só entram as versões do llama.cpp para CPU e Vulkan; as de CUDA (~570 MB) são removidas
no empacotamento.

<img src="wiki/elementos/faixa-kente.svg" alt="" width="100%" height="6">

## 🛠️ Problemas comuns

<details>
<summary><b>Um comando para e avisa que a versão do Node é antiga</b></summary>
<br>
Instale o Node.js 24 e rode o comando de novo num terminal novo. Todos os comandos (<code>dev</code>,
<code>test</code>, builds) conferem a versão antes de começar.
</details>

<details>
<summary><b>O download de um modelo falhou no meio</b></summary>
<br>
No app, peça o resumo ou a tradução de novo: o download continua e o arquivo é conferido. No desenvolvimento, rode
<code>npm run setup</code> de novo.
</details>

<details>
<summary><b>O README, o resumo e a tradução não aparecem, mas os cards continuam chegando</b></summary>
<br>
A cota do GitHub (60 READMEs por hora) acabou. Espere ela voltar.
</details>

<details>
<summary><b>O AppImage não abre</b></summary>
<br>
Ele precisa de permissão de execução. Clique com o botão direito no arquivo → Propriedades → marque
<b>Permitir executar como programa</b>.
</details>

<details>
<summary><b><code>npm run build:android</code> para antes de compilar</b></summary>
<br>
Falta alguma ferramenta (Java, SDK, NDK ou CMake). O próprio comando diz qual e como instalar.
</details>

<details>
<summary><b><code>npm run build:desktop</code> falha com disco cheio</b></summary>
<br>
O empacotamento usa uma pasta temporária dentro do projeto; libere espaço no disco do projeto.
</details>

<details>
<summary><b>O Electron falha com <code>does not provide an export named 'BrowserWindow'</code></b></summary>
<br>
A variável <code>ELECTRON_RUN_AS_NODE</code> estava ligada (o VS Code a liga em tarefas e extensões).
<code>npm run dev:desktop</code> e <code>npm run build:desktop</code> já a desligam; o erro só aparece rodando
<code>quasar dev -m electron</code> direto.
</details>

<details>
<summary><b>A janela do desktop fechou e o terminal mostra <code>Electron process was killed</code></b></summary>
<br>
A janela foi fechada por fora. Não é erro; rode <code>npm run dev:desktop</code> de novo.
</details>

<details>
<summary><b><code>npm run dev</code> sobe numa porta diferente da de sempre</b></summary>
<br>
Já há outro <code>npm run dev</code> aberto em algum terminal.
</details>

## ⚠️ Limitações

- Os dados ficam no aparelho; não há login nem sincronização.
- O primeiro resumo e a primeira tradução precisam de internet para baixar o modelo.
- As fatias de estrelas são uma aproximação de diversidade, não medem crescimento real de estrelas.

<img src="wiki/elementos/faixa-kente.svg" alt="" width="100%" height="6">

<p align="center">
  <img src="wiki/elementos/icone-app.svg" alt="" width="64"><br>
  <sub><b>Garimpo Open Source</b> · um projeto por vez</sub>
</p>
