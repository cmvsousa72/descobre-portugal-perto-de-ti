# Descobre Portugal Perto De Ti

Cria uma web app moderna, responsiva (mobile-first) e bilingue (Português PT / Inglês EN, com botão de troca rápida no topo) chamada "DescobrePT" — um guia e marketplace de turismo hiperlocal em Portugal focado inicialmente nos distritos do Porto, Lisboa e Algarve (Faro).



OBJETIVO PRINCIPAL:

Atrair turistas e residentes com tudo o que existe de GRATUITO em cada concelho (jardins, miradouros, feiras semanais, mercados, festas populares, eventos culturais) e monetizar com operadores turísticos e negócios locais PAGOS (passeios de barco, tours guiados, provas de vinho, experiências, alugueres).



FUNCIONALIDADES E ECRÃS OBRIGATÓRIOS:



1. CABEÇALHO E NAVEGAÇÃO:

- Logótipo "DescobrePT"

- Seletor de Idioma (PT | EN) que traduz toda a interface e conteúdos

- Botão "Para Empresas / For Businesses" (leva a uma página simples onde operadores turísticos podem submeter a sua atividade paga ou pedir destaque no concelho)



2. HERO SECTION & FILTROS INTELIGENTES (O coração da app):

- Título atrativo sobre descobrir o melhor de Portugal (grátis e pago) por região.

- Barra de filtros interativa com:

  * Distrito: Todos, Porto, Lisboa, Algarve (Faro)

  * Concelho (dinâmico conforme o distrito escolhido — incluir exemplos reais como Porto, Matosinhos, Vila Nova de Gaia; Lisboa, Sintra, Cascais; Faro, Loulé, Silves, Albufeira, Lagos)

  * Tipo: Todos | Grátis (Free) | Experiências Pagas (Paid)

  * Categoria: Todos, Jardins & Natureza, Feiras & Mercados, Eventos & Festas, Tours & Barcos, Gastronomia & Vinhos

  * Filtro rápido: "Acontece Hoje / Este Fim de Semana"



3. LISTAGEM DE CARDS + VISTA DE MAPA:

- Alternador entre "Vista em Lista" e "Mapa Interativo" (com pins coloridos diferentes para Grátis vs Pago).

- Design dos Cards:

  * Fotografia própria do registo (`imagem_url`); sem foto, cartão com gradiente e ícone da categoria

  * Badge bem visível no canto: "GRÁTIS" (verde) ou "EXPERIÊNCIA PAGA - desde XX€" (dourado/azul)

  * Badge "DESTAQUE" (Sponsored) para alguns operadores pagos no topo

  * Nome do local/atividade, Distrito • Concelho, horário/data (ex: "Todos os sábados de manhã" para feiras)

  * Ao clicar no card, abre um modal ou página de detalhe com descrição completa (PT/EN), localização, dicas úteis e:

    - Se for GRÁTIS: botão "Abrir no Google Maps / Como Chegar" e botão "Partilhar".

    - Se for PAGO: botão direto para "Reservar / Falar no WhatsApp" e "Visitar Website".



4. DADOS DE EXEMPLO REAIS (Povoar logo a app para ficar funcional):

Cria pelo menos 12 exemplos realistas divididos entre Porto, Lisboa e Algarve (ex.: Feira de Silves, Jardins do Palácio de Cristal no Porto, Miradouro de Santa Luzia em Lisboa, Passeio de Barco às Grutas de Benagil, Mercado de Loulé, Prova de Vinhos em Gaia, Parque Marechal Carmona em Cascais, etc.).



DESIGN & ESTILO:

- Estética limpa, luminosa e inspiradora (tons de azul atlântico, branco, areia e verde natureza).

- Experiência muito fluida em telemóvel (botões fáceis de tocar, filtros acessíveis).

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/052f8fa2-dbc6-4d5c-9003-667c4fca857d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
