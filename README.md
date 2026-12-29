# Portfólio de Samuel Oripes

Meu site pessoal, com apresentação, conhecimentos, carreira, projetos e contatos. Foi feito com HTML, CSS e JavaScript puros, sem frameworks nem bibliotecas.

**[Acessar o site](https://samuel-oripes.github.io/portifolio/)**

## Destaques

- **Mão 3D interativa**, desenhada em canvas, com pontos de rastreio nas articulações. A cada clique, ela mostra um gesto diferente.
- **Escrita com partículas:** até 3.400 bolinhas formam uma frase e se afastam do cursor.
- **Animações conforme a rolagem:** texto digitado, linha do tempo que cresce e painéis que deslizam.
- **Layout responsivo**, adaptado a celular, tablet e computador.

## Estrutura

```
index.html        Sobre mim: apresentação, conhecimentos, carreira e contato
projetos.html     Projetos em destaque e próximos projetos
css/              Estilos: base, componentes, páginas e animações
js/               Uma animação por arquivo, iniciadas pelo main.js
js/mao/           Modelo, esqueleto, gestos e desenho da mão 3D
img/              Imagens do site
```

## Como executar

O JavaScript usa módulos, que precisam de um servidor local.

1. Clone o repositório:

   ```
   git clone https://github.com/Samuel-Oripes/portifolio.git
   ```

2. Abra a pasta no VS Code e inicie a extensão Live Server.

## Créditos

A mão usa como base o modelo `generic-hand`, do pacote `@webxr-input-profiles/assets`, sob a licença MIT. O aviso completo está em [js/mao/LICENCA-modelo.txt](js/mao/LICENCA-modelo.txt).

## Contato

[LinkedIn](https://www.linkedin.com/in/samuel-oripes) | [samuel.oripes.dev@gmail.com](mailto:samuel.oripes.dev@gmail.com)
