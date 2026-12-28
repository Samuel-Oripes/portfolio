// MAIN: o ponto de partida. Procura na página os elementos que têm animação e entrega cada um ao arquivo que cuida dele.
//
// Este arquivo é um módulo (type="module" no HTML). Um módulo pode usar "import" para pegar funções de outros arquivos,
// parecido com o #include do C, e só roda depois que o HTML inteiro foi lido.
import { digitar, esconder } from './digitar.js';
import { carreira } from './carreira.js';
import { bolinhas } from './bolinhas.js';
import { deslizar } from './deslizar.js';
import { carregarMao } from './mao/carregar.js';

// As classes do <html> foram colocadas pelo preparar.js.
const classes = document.documentElement.classList;
const calmo = classes.contains('calmo');
const ligada = nome => classes.contains('anima-' + nome);

// O mesmo main.js serve às duas páginas. Quando o elemento não existe na página, querySelector devolve null, e o "if" pula a animação.
const cargo = document.querySelector('.cargo');
const botaoDaMao = document.querySelector('.mao');
const linhaDoTempo = document.querySelector('.linha-do-tempo');
const telaDasBolinhas = document.querySelector('.bolinhas');
const cartoes = document.querySelectorAll('#principais .cartao-projeto');
const cartoesMenores = document.querySelectorAll('#menores .cartao-projeto');

// 1. Texto digitado: esconde a frase e, meio segundo depois (500 milésimos), começa a digitar.
if (cargo && ligada('texto')) {
	esconder(cargo);
	setTimeout(() => digitar(cargo), 500);
}

// 2. Mão
if (botaoDaMao && ligada('mao')) carregarMao(botaoDaMao, calmo);

// 3. Linha da carreira
if (linhaDoTempo && ligada('carreira')) carreira(linhaDoTempo);

// 4. Escrita com bolinhas
if (telaDasBolinhas && ligada('bolinhas')) bolinhas(telaDasBolinhas, calmo);

// 5. Painéis dos projetos
if (cartoes.length && ligada('paineis')) deslizar(cartoes);

// 6. Próximos projetos: a mesma função avisa que o cartão chegou. Quem muda o movimento é o CSS, que aqui faz crescer, em cascata.
if (cartoesMenores.length && ligada('menores')) deslizar(cartoesMenores);