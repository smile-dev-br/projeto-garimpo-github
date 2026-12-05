# Changelog

As mudanças de cada versão do Garimpo, escritas para quem usa o app.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). A versão tem três partes,
**X.Y.Z**:

| Parte | Vai de | Sobe quando                                                                    |
| ----- | ------ | ------------------------------------------------------------------------------ |
| **X** | 0 a 99 | o projeto muda de fase: 0 antes de o app ir ao ar, 1 a partir da beta pública. |
| **Y** | 0 a 99 | entra uma melhoria.                                                            |
| **Z** | 0 a 99 | só corrige erros.                                                              |

Quando uma parte sobe, as que ficam à direita voltam a zero: depois da `0.1.1` vêm a `0.1.2`, a `0.2.0` ou a
`1.0.0`. Uma versão que pede algo de quem usa (reinstalar, baixar de novo um modelo de IA) diz isso em destaque no
começo dela. Cada versão lançada tem uma tag no git (`v0.1.0`). O que já foi feito e ainda não foi
lançado fica em **[Não lançado]**; ao lançar, essa seção ganha o número e a data da versão.

Seções usadas em cada versão: **Adicionado**, **Alterado**, **Removido**, **Corrigido** e **Segurança**.

## [Não lançado]

## [1.0.0] - 2026-12-05

Beta pública: o Garimpo sai da fase de testes internos e fica aberto para qualquer pessoa baixar, usar e mandar
erros e sugestões pelas issues do GitHub. O app é o mesmo da 0.1.1.

## [0.1.1] - 2026-12-05

### Adicionado

- **Cada versão sai sozinha**: os instaladores de Linux, Windows e Android são gerados e publicados no GitHub a partir
  da tag da versão, cada um no seu sistema.

### Corrigido

- **Linux**: a janela do app fica junto do ícone dele na barra de tarefas e no menu.

## [0.1.0] - 2026-12-05

Primeira versão.

### Adicionado

- **Cards de projetos do GitHub** ocupando a tela, com arraste por toque ou mouse: esquerda passa, direita dá Match,
  cima dá Super Match e baixo abre os detalhes. Há botões equivalentes.
- **Detalhes do projeto** com descrição, métricas, tópicos e o README completo. As imagens abrem num visualizador, e
  um link para outro documento do mesmo repositório abre no próprio painel, com **Voltar**.
- **Coleção** com os projetos que receberam Match ou Super Match, guardada no aparelho, com filtro de Super Match.
- **Exportar e importar** a coleção num arquivo `.gmatch`. Importar junta os matchs do arquivo aos que já existem,
  sem apagar nada.
- **Filtro de busca**: interesses, faixa de estrelas e prioridades (mais estrelas, mais forks, atualizados
  recentemente, recém-criados).
- **Resumo com IA**: um resumo curto do README, em português, gerado no próprio aparelho, sem internet depois do
  modelo baixado.
- **Tradução com IA**: o documento aberto é traduzido para o português no próprio lugar, mantendo links e código.
  **Ver original** volta ao texto de antes.
- **O que a IA gerou fica guardado** para os projetos da coleção: abrir de novo não roda o modelo outra vez.
- **Modelos de IA baixados na primeira vez** que são usados, com o progresso na tela. Uma queda de conexão continua
  de onde parou, e o arquivo é conferido antes de ser usado.
- **APK de release assinado** com a chave do projeto: uma versão nova instala por cima da anterior.
- **Instaladores**: Linux (AppImage e .deb), Windows (instalador .exe) e Android (APK, 7.0 ou mais novo, 64 bits).

### Corrigido

- **Links abrem no navegador** do computador, e não mais numa janela do próprio app.
- **O app abre sem as ferramentas de desenvolvedor** numa janela à parte.

[Não lançado]: https://github.com/smile-dev-br/projeto-garimpo-github/compare/v1.0.0...develop
[1.0.0]: https://github.com/smile-dev-br/projeto-garimpo-github/releases/tag/v1.0.0
[0.1.1]: https://github.com/smile-dev-br/projeto-garimpo-github/releases/tag/v0.1.1
[0.1.0]: https://github.com/smile-dev-br/projeto-garimpo-github/releases/tag/v0.1.0
