# Como contribuir

Como o trabalho anda no Garimpo, da primeira linha de código até a versão lançada.

```
feature/<nome>  →  develop  →  release/<versão>  →  main + tag v<versão>
   trabalho        integração      fechamento          versão lançada
```

## Antes de começar

- **Node.js 24** e a ferramenta **git flow** (versão AVH).
- Os comandos `npm` rodam dentro de `source/`.
- A árvore de trabalho precisa estar limpa (`git status` sem nada). Sem `git stash`: o que estiver pendente é
  terminado e commitado na branch certa, ou descartado por quem é dono.

## Branches (Gitflow)

| Branch      | Para quê                                             | Sai de    | Volta para         |
| ----------- | ---------------------------------------------------- | --------- | ------------------ |
| `main`      | só versões lançadas, cada uma com a sua tag          | —         | —                  |
| `develop`   | o que está pronto para a próxima versão              | `main`    | —                  |
| `feature/*` | uma funcionalidade ou mudança                        | `develop` | `develop`          |
| `bugfix/*`  | um erro encontrado no que ainda não foi lançado      | `develop` | `develop`          |
| `release/*` | preparar uma versão: número, changelog, sem novidade | `develop` | `main` e `develop` |
| `hotfix/*`  | erro urgente numa versão já lançada                  | `main`    | `main` e `develop` |

- Ninguém commita direto em `main` nem em `develop`: tudo passa pelo `git flow`.
- O nome é curto, em minúsculas, sem acento e com hífens: `feature/filtro-por-linguagem`,
  `bugfix/swipe-no-desktop`.
- Uma mudança, uma branch.

```bash
git checkout develop
git flow feature start filtro-por-linguagem     # ou: git flow bugfix start swipe-no-desktop
```

## Commits

- Em **português**, no presente, na terceira pessoa, dizendo o que muda: "Adiciona filtro por linguagem",
  "Corrige o arraste dos cards no desktop".
- Primeira linha com até ~72 caracteres. Se precisar explicar o porquê, uma linha em branco e um parágrafo.
- Sem linha de coautoria nem assinatura de ferramenta (`Co-Authored-By`, "gerado com"...). O autor do commit é quem
  fez o trabalho.

## Antes de fechar a branch

1. **Testes e formatação** passando, dentro de `source/`:
   ```bash
   npm test
   npm run lint:check
   ```
2. **CHANGELOG.md**: uma linha em **[Não lançado]**, no grupo certo (**Adicionado**, **Alterado**, **Removido**,
   **Corrigido**, **Segurança**), escrita para quem usa o app.
3. **README.md** atualizado se mudou algo que quem instala ou usa precisa saber.

```bash
git flow feature finish filtro-por-linguagem    # junta na develop e apaga a branch
```

## Versão

A versão tem três partes, **X.Y.Z**, cada uma de 0 a 99, sem zeros à esquerda:

| Parte | Vai de | Sobe quando                                                                    |
| ----- | ------ | ------------------------------------------------------------------------------ |
| **X** | 0 a 99 | o projeto muda de fase: 0 antes de o app ir ao ar, 1 a partir da beta pública. |
| **Y** | 0 a 99 | entra uma melhoria.                                                            |
| **Z** | 0 a 99 | só corrige erros.                                                              |

- Quando uma parte sobe, as da direita voltam a zero: depois da `0.1.1` vêm a `0.1.2`, a `0.2.0` ou a `1.0.0`.
- A versão muda na release, não a cada commit. Quem decide a parte que sobe é o que está em **[Não lançado]**: só
  **Corrigido** sobe o Z; alguma melhoria sobe o Y; a mudança de fase do projeto sobe o X.
- Uma versão que pede algo de quem usa (reinstalar, baixar de novo um modelo de IA) diz isso em destaque no começo
  dela, no `CHANGELOG.md`.
- O número fica só no `source/package.json` e é trocado por um comando, que confere o formato e a regra de zerar:
  ```bash
  npm run version:set            # mostra a versão atual
  npm run version:set -- 0.1.1   # troca a versão
  ```

## Release (versão nova)

Feita quando o dono do projeto decide lançar o que está em `develop`.

```bash
git checkout develop
git flow release start 0.1.1
```

Na branch `release/0.1.1`:

1. `npm run version:set -- 0.1.1`, dentro de `source/`. Ele troca a versão no `package.json` e no badge do README.
2. No `CHANGELOG.md`, **[Não lançado]** vira `## [0.1.1] - AAAA-MM-DD`, e uma **[Não lançado]** vazia volta em
   cima.
3. Commit: `Lança a versão 0.1.1`.
4. `git push origin release/0.1.1`: o workflow **Release** gera os quatro arquivos (Linux, Windows e Android, cada um
   no seu sistema) sem publicar nada. Espere ele passar na aba **Actions**; os arquivos ficam nos artefatos da
   execução, para testar antes de lançar.

```bash
git flow release finish -m "Versão 0.1.1" 0.1.1
git push origin main develop v0.1.1
```

A tag `v0.1.1` dispara o workflow **Release** de novo: ele gera os arquivos, confere se a tag é a versão do
`package.json`, confere a assinatura do APK e publica a release com os arquivos e o texto tirado do `CHANGELOG.md`
(`node scripts/release-notes.js 0.1.1` mostra esse texto antes). O APK é assinado com a chave dos secrets do
repositório (`GARIMPO_KEYSTORE_BASE64`, `GARIMPO_KEYSTORE_PASSWORD`, `GARIMPO_KEY_ALIAS` e `GARIMPO_KEY_PASSWORD`).

## Hotfix (erro numa versão lançada)

Para o que não pode esperar a próxima release. Sai de `main` e sobe o Z:

```bash
git checkout main
git flow hotfix start 0.1.2
# conserta, troca a versão e o CHANGELOG como na release, commita
git push origin hotfix/0.1.2                     # opcional: gera os arquivos para testar
git flow hotfix finish -m "Versão 0.1.2" 0.1.2
git push origin main develop v0.1.2              # publica a release
```

Push, release e hotfix só acontecem quando o dono do projeto pede.
