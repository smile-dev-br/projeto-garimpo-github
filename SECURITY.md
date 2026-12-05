# Segurança

## Versões que recebem correção

Só a versão mais recente, a da página de [Releases](https://github.com/smile-dev-br/projeto-garimpo-github/releases/latest).

## Como avisar de uma falha

**Não abra uma issue pública.** Use o aviso privado do GitHub: aba **Security → Report a vulnerability**, neste
repositório. Só quem mantém o projeto vê o relato.

Conte o que você encontrou, como repetir e o que alguém poderia fazer com a falha. A resposta vem pelo próprio relato,
e a correção sai numa versão nova, com o crédito para quem avisou, se a pessoa quiser.

## O que o app faz com os seus dados

- Não tem login nem servidor próprio: a coleção, os interesses e o que a IA gerou ficam só no aparelho.
- Fala com a API pública do GitHub, sem token, e baixa os modelos de IA do Hugging Face, conferindo cada arquivo antes
  de usar.
- O APK é assinado com a chave do projeto: um APK com outra assinatura não é do Garimpo.
