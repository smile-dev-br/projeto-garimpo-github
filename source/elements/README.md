# Elementos visuais do Garimpo

Peças desenhadas à mão em SVG a partir do [`DESIGN.md`](../../DESIGN.md) (Afrofuturismo Digital). Elas vão aos poucos substituindo o visual padrão do Quasar e do Capacitor.

Mudou um elemento? Rode `npm run elements`: ele redesenha todos os ícones e telas de abertura (navegador, desktop e Android) a partir destes arquivos. Depois, gere o app de novo (`npm run build:android`, `npm run build:desktop`).

## Peças e onde cada uma é usada

| Arquivo                    | O que é                                                                                                       | Onde é usado                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `losango-garimpo.svg`      | A marca: losango de ouro, losango roxo dentro e a pepita âmbar no centro                                      | Cabeçalho do app (`src/components/BrandMark.vue` importa este arquivo)                                                         |
| `faixa-kente.svg`          | Um ciclo de 64 dos blocos ouro, terracota, petróleo e roxo; repete na horizontal                              | Linha sob o cabeçalho e topo dos painéis (variável `--kente` em `src/css/tokens.css`)                                          |
| `faixa-kente-vertical.svg` | A mesma faixa em pé; repete na vertical                                                                       | Lateral dos cards da Coleção (`--kente-vertical`)                                                                              |
| `campo-estelar.svg`        | Céu de estrelas âmbar, areia e violeta, algumas com brilho em cruz; fundo transparente                        | Fundo do app no tema escuro (`src/css/base.css`)                                                                               |
| `abertura.svg`             | Céu estrelado, brilhos roxo e petróleo, a marca, "Garimpo OPEN SOURCE" e "um projeto por vez"                 | Primeira tela do app em todas as plataformas (`index.html` mostra `public/abertura.svg` até o app ficar pronto, mínimo ~1,2 s) |
| `logo-fundo-escuro.svg`    | A marca, "Garimpo OPEN SOURCE", a faixa kente e "um projeto por vez", sem fundo; texto claro                  | Capa do `README.md` no tema escuro do GitHub                                                                                   |
| `logo-fundo-claro.svg`     | O mesmo logo com texto obsidiana e ouro escuro, para fundo claro                                              | Capa do `README.md` no tema claro do GitHub                                                                                    |
| `previa-social.svg`        | Retângulo 1280×640: céu da abertura, a marca e o nome à esquerda, o que o app faz à direita e a kente na base | Prévia do repositório quando o link é compartilhado (GitHub → Settings → General → Social preview, enviada como PNG)           |
| `icone-app.svg`            | Ícone completo: marca sobre o céu obsidiana com brilho roxo e a faixa kente na base                           | Favicon e ícone do desktop (`.png`/`.ico`/`.icns`); ícone antigo do Android (versões antes da 8)                               |
| `icone-app-fundo.svg`      | Camada de trás do ícone do Android: o céu, as estrelas e a kente, sem cantos                                  | Ícone do Android 8+ (cada celular recorta no seu formato: círculo, squircle...)                                                |
| `icone-app-frente.svg`     | Camada da frente do ícone do Android: só a marca, na zona segura do centro                                    | Ícone do Android 8+ e a abertura do sistema no Android 12+ (que só mostra o ícone sobre a obsidiana, antes da abertura do app) |

`npm run elements` gera a partir delas: favicons (`public/icons`, `public/favicon.ico`), ícones do desktop (`src-electron/electron-assets/icons`), ícones e imagens de abertura antigas do Android (`src-capacitor/android/app/src/main/res`) a cópia `public/abertura.svg` e a cópia de todas as peças em `wiki/elementos/`, que o README da raiz usa.

**Ainda não vêm de `elements/`:** o tecido kente do card da tela Descobrir (`ProjectCard.vue`, um trançado com corte diferente por projeto) e o padrão de pontos do fundo no tema claro.

## Regras para criar peças novas

- **Cores:** só as do `design.md`: obsidiana `#0E0C0B`, roxo real `#6A0DAD`, violeta `#A45EE5`, ouro saara `#E6A817`, âmbar `#FFBF00`, terracota `#C1440E`, petróleo `#014D4E`, areia `#C2B280`. Nada de preto puro.
- **Ouro metálico:** use o degradê `#FFD978 → #E6A817 → #9C6A0A` (como na marca).
- **Texto:** Josefin Sans, pesos 400 e 700, com `font-family="Josefin Sans, sans-serif"`. O `npm run elements` embute a fonte dentro de todo SVG que tem texto (bloco `<style id="fontes">`), para ele aparecer igual no VS Code, no navegador ou em qualquer editor.
- **Nomes:** em português, curtos e descritivos (`faixa-kente.svg`, não `pattern-01.svg`).
- **Abertura:** é recortada para retrato e paisagem, então o que importa fica no quadrado central (1280 de 1920).
