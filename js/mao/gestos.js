// GESTOS: a lista de poses da mão e as contas que levam de uma pose à outra.
//
// Uma pose é um objeto com alguns números. Ela não guarda desenho nenhum, só diz quanto cada junta dobra.
// Os ângulos estão em radianos: 3,14 é meia volta, e 0,1 é perto de 6 graus.

// Mantém v entre o menor e o maior valor permitido.
export const limitar = (v, menor, maior) => Math.min(Math.max(v, menor), maior);

// Um valor entre a e b. Com t = 0 dá a, com t = 1 dá b e com t = 0.5 dá o meio do caminho.
const mistura = (a, b, t) => a + (b - a) * t;

// A pose de descanso. Todo gesto parte dela e volta para ela.
// Quando um gesto não cita um destes nomes, vale o número que está aqui.
export const PARADA = {
	dedos: [.05, .04, .07, .1], // indicador, médio, anelar e mínimo: 0 é esticado, 1 é fechado
	polegar: [0, .04, .1],      // abre para o lado, dobra a base, dobra a ponta
	frente: 0,                  // traz o polegar para a frente dos outros dedos
	junta: 0,                   // 1 encosta os dedos uns nos outros, 0 deixa abertos
	leque: [0, 0, 0, 0],        // leva cada dedo para o lado: positivo é na direção do polegar, negativo, na do mínimo
	inclina: 0,                 // tomba a mão para os lados, como em um aceno
	vira: 0,                    // mostra mais a palma ou mais a lateral
	aponta: 0,                  // leva a ponta dos dedos para perto ou para longe de quem olha
	braco: 0,                   // dobra o pulso
	x: 0, y: 0,                 // desloca a mão inteira
};

// Cada gesto tem um nome, a duração em segundos e a função "pose".
// Ela recebe t, os segundos desde o clique, e responde como a mão deve estar naquele instante.
// O primeiro da lista é feito sozinho, quando a mão termina de se construir. Os cliques seguem a ordem.
export const GESTOS = [
	{
		nome: 'acenar', dura: 2.9,
		pose(t) {
			const parte = Math.min(t / 2.9, 1); // quanto do gesto já passou, de 0 a 1
			// O primeiro seno faz 4 balanços, dois para cada lado.
			// O segundo vai de 0 a 1 e volta a 0, para o aceno começar e terminar devagar.
			const giro = .3 * Math.sin(parte * Math.PI * 4) * Math.sin(parte * Math.PI) ** .5;
			return {
				dedos: [.02, .02, .04, .06],
				inclina: giro,
				braco: giro * .45,
				// Estas duas contas fazem a mão girar em torno do antebraço, e não do próprio centro.
				x: -Math.sin(giro) * 1.1,
				y: (Math.cos(giro) - 1) * 1.1,
			};
		},
	},
	{
		nome: 'joia', dura: 2.8,
		pose() { // não usa t, porque a pose é a mesma do começo ao fim
			return {
				dedos: [.98, 1, 1, .98], polegar: [.42, -.3, -.12], junta: 1,
				inclina: -.98, vira: -.3, aponta: -.12, braco: -.34, x: -.12, y: .2,
			};
		},
	},
	{
		nome: 'dedilhado', dura: 1.7,
		pose(t) {
			// Uma onda que começa no mínimo e chega ao polegar. Cada dedo dobra uma vez.
			// O i atrasa a onda: quanto maior, mais tarde aquele dedo começa.
			const onda = i => .05 + .4 * Math.max(0, Math.sin(limitar(t * 4 - i * .75, 0, Math.PI))) ** 1.5;
			return { dedos: [onda(3), onda(2), onda(1), onda(0)], polegar: [0, onda(4) * .6, onda(4)], vira: -.25, aponta: .05 };
		},
	},
	{
		nome: 'paz e amor', dura: 2.8,
		pose(t) {
			// "leque" abre o indicador para um lado e o médio para o outro, formando o V.
			// Os três pontos copiam para esta pose o que a função polegarPorCima devolve.
			return { dedos: [.02, .02, 1, 1], leque: [.13, -.13, 0, 0], ...polegarPorCima(t, 2.8), inclina: .06, vira: -.12 };
		},
	},
	{
		nome: 'rock', dura: 2.8,
		pose(t) {
			return { dedos: [.02, 1, 1, .02], leque: [.04, 0, 0, -.06], ...polegarPorCima(t, 2.8), inclina: -.06, vira: -.12 };
		},
	},
];

// O polegar segura os dedos fechados. Ele chega depois deles e sai antes, para não atravessá-los.
function polegarPorCima(t, dura) {
	const segurando = t > .22 && t < dura - .2;
	return segurando ? { polegar: [.2, 1.3, .4], frente: .6 } : { polegar: [.1, .2, .2], frente: .6 };
}

// Movimento suave: leva a pose atual um pouco para perto da pose pedida.
// "quanto" é a parte do caminho andada neste quadro, como nas bolinhas.
export function aproximar(atual, pedida, quanto) {
	for (const nome in PARADA) {
		const alvo = pedida[nome] ?? PARADA[nome]; // o gesto não citou este nome? Usa o da pose parada
		if (Array.isArray(alvo)) atual[nome] = atual[nome].map((valor, i) => mistura(valor, alvo[i], quanto));
		else atual[nome] = mistura(atual[nome], alvo, quanto);
	}
}

// A maior diferença entre duas poses. Perto de zero, a mão já chegou e pode descansar.
export function distancia(a, b) {
	let maior = 0;
	for (const nome in PARADA) {
		// Alguns valores são listas e outros são números soltos. O flat deixa todos como lista.
		const valoresA = [a[nome]].flat();
		const valoresB = [b[nome]].flat();
		valoresA.forEach((valor, i) => { maior = Math.max(maior, Math.abs(valor - valoresB[i])); });
	}
	return maior;
}