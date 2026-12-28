// DESLIZAR: avisa quando um cartão de projeto aparece na tela, colocando nele a classe "chegou".
//
// O movimento está no animacoes.css: em Destaque, o painel de texto entra pelo lado; em Próximos projetos, o cartão cresce.

export function deslizar(cartoes) {
	// O IntersectionObserver é um vigia: ele chama a função quando um elemento entra ou sai da tela.
	// É mais leve do que perguntar a posição de cada cartão a cada movimento da rolagem.
	const observador = new IntersectionObserver(entradas => {
		let ordem = 0; // a posição entre os cartões que apareceram juntos: 0, 1, 2...
		for (const entrada of entradas) {
			if (!entrada.isIntersecting) continue; // este saiu ou ainda não entrou
			// Cada um espera 100 milésimos de segundo a mais que o anterior. O CSS de Próximos projetos usa este tempo na cascata.
			entrada.target.style.setProperty('--espera', ordem * 100 + 'ms');
			ordem++;
			entrada.target.classList.add('chegou');
			observador.unobserve(entrada.target);  // cada cartão se move uma vez só, então o vigia pode esquecê-lo
		}
	}, { threshold: 0.35 }); // avisa quando 35% do cartão está visível

	cartoes.forEach(cartao => observador.observe(cartao));
}