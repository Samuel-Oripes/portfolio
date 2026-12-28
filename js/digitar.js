// DIGITAR: mostra um texto uma letra por vez.
//
// O problema: se o parágrafo começasse vazio, ele cresceria a cada letra e empurraria o resto da página.
// A solução: o texto inteiro está sempre lá, dividido em dois <span>. O primeiro tem as letras já digitadas, e o segundo
// tem as que faltam, invisíveis (classe "falta", no animacoes.css), mas ocupando o seu lugar.

// ritmo: quantos milésimos de segundo entre uma letra e outra. Se ninguém informar, vale 32.
export function digitar(elemento, ritmo = 32) {
	const texto = textoDe(elemento);

	const digitado = document.createElement('span');
	digitado.className = 'digitado escrevendo'; // "escrevendo" mostra o cursor que pisca
	const falta = document.createElement('span');
	falta.className = 'falta';
	falta.textContent = texto;
	elemento.replaceChildren(digitado, falta); // troca tudo o que havia no elemento pelos dois <span>

	let letras = 0;
	// setInterval repete a função a cada "ritmo" milésimos, até o clearInterval mandar parar.
	const relogio = setInterval(() => {
		letras++;
		digitado.textContent = texto.slice(0, letras); // do começo até a letra atual
		falta.textContent = texto.slice(letras);       // da letra atual até o fim
		if (letras < texto.length) return;             // ainda falta letra: espera a próxima repetição

		clearInterval(relogio);
		setTimeout(() => digitado.classList.remove('escrevendo'), 1400); // o cursor pisca mais um pouco e some
	}, ritmo);
}

// Deixa o texto invisível, mas com o lugar reservado, à espera de ser digitado.
export function esconder(elemento) {
	const falta = document.createElement('span');
	falta.className = 'falta';
	falta.textContent = textoDe(elemento);
	elemento.replaceChildren(falta);
}

// Na primeira vez, guarda o texto original no próprio elemento (atributo data-texto) e, depois, lê sempre de lá.
// O sinal ??= significa: "se ainda estiver vazio, guarde este valor".
function textoDe(elemento) {
	return elemento.dataset.texto ??= elemento.textContent;
}