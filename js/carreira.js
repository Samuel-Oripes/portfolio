// CARREIRA: a linha do tempo cresce conforme a rolagem. Quando ela toca um ponto, a etapa acende e o período é digitado.
import { digitar, esconder } from './digitar.js';

export function carreira(lista) {
	const etapas = [...lista.children]; // os <li>. Os três pontos transformam a coleção em um array comum.

	// Começo: todos os períodos ficam escondidos.
	etapas.forEach(etapa => esconder(etapa.querySelector('.periodo')));

	function atualizar() {
		// getBoundingClientRect diz onde a lista está na tela agora. "top" diminui conforme a página rola.
		const { top, height } = lista.getBoundingClientRect();

		// A ponta da linha acompanha uma altura fixa da tela: 62% de cima para baixo.
		// max e min impedem que o valor seja menor que zero ou maior que a lista.
		const percorrido = Math.min(Math.max(innerHeight * 0.62 - top, 0), height);

		// Entrega ao CSS um número de 0 a 1. É o CSS que desenha a linha com essa altura.
		lista.style.setProperty('--progresso', percorrido / height);

		for (const etapa of etapas) {
			const jaAcendeu = etapa.classList.contains('aceso');
			const linhaChegou = percorrido >= etapa.offsetTop + 14; // 14 pixels é o meio do ponto
			if (jaAcendeu || !linhaChegou) continue;                // "continue" pula para a próxima etapa

			etapa.classList.add('aceso');
			digitar(etapa.querySelector('.periodo'), 28);
		}
	}

	// passive: true avisa ao navegador que não vamos impedir a rolagem. Assim, ela continua lisa.
	addEventListener('scroll', atualizar, { passive: true });
	addEventListener('resize', atualizar);
	atualizar(); // uma vez agora, para o caso de a página já abrir na metade
}