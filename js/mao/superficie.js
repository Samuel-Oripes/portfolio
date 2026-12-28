// SUPERFÍCIE: deixa a pele mais lisa, dividindo cada triângulo em quatro.
//
// O modelo tem poucos triângulos, para o arquivo ser pequeno. Aqui, no meio de cada aresta nasce um canto novo:
//
//          a                 a
//         / \               / \
//        /   \     vira    ab--ca
//       /     \           / \ / \
//      b-------c         b---bc--c
//
import { CANTOS, TRIANGULOS } from './modelo.js';
import { POR_CANTO, posicionar } from './esqueleto.js';

const totalDeCantos = CANTOS.length / POR_CANTO; // quantos cantos vieram do modelo

// ---------- A divisão, feita uma vez só ----------
const meios = [];     // cada item é um par [a, b]: entre estes dois cantos nasceu um novo
const jaCriados = {}; // dois triângulos vizinhos dividem a mesma aresta, e o canto novo também deve ser um só

// Devolve o número do canto que fica no meio de a e b, e o cria se ele ainda não existir.
function meio(a, b) {
	const nome = a < b ? `${a}-${b}` : `${b}-${a}`; // a ordem não importa: 3-7 e 7-3 são a mesma aresta
	return jaCriados[nome] ??= totalDeCantos + meios.push([a, b]) - 1; // push devolve o novo tamanho da lista
}

const menores = [];
for (let i = 0; i < TRIANGULOS.length; i += 3) {
	const [a, b, c] = TRIANGULOS.slice(i, i + 3); // três números seguidos formam um triângulo
	const ab = meio(a, b), bc = meio(b, c), ca = meio(c, a);
	menores.push(
		a, ab, ca,
		ab, b, bc,
		ca, bc, c,
		ab, bc, ca, // o do centro
	);
}
export const TRIANGULOS_MENORES = new Uint16Array(menores); // array só de inteiros, o formato que a placa de vídeo recebe

// ---------- Opacidade ----------
// O antebraço some aos poucos: 0 embaixo, transparente, e 1 na mão. Depende só da altura do canto.
const opacoDoModelo = i => Math.min(Math.max((CANTOS[i * POR_CANTO + 1] / 1000 + 1.34) / .55, 0), 1);
const opaco = [];
for (let i = 0; i < totalDeCantos; i++) opaco.push(opacoDoModelo(i));
for (const [a, b] of meios) opaco.push((opacoDoModelo(a) + opacoDoModelo(b)) / 2); // os novos ficam com a média

// ---------- O que os outros arquivos usam ----------
const saida = new Float32Array(opaco.length * 6); // lugar e lado de cada canto. É sempre o mesmo array, para não gastar memória

export const superficie = {
	total: opaco.length,
	opaco: i => opaco[i],
	altura: i => CANTOS[i * POR_CANTO + 1],

	// Calcula todos os cantos na pose pedida. Roda a cada quadro.
	mover(pose) {
		posicionar(CANTOS, totalDeCantos, pose, saida); // primeiro, os do modelo
		meios.forEach(([a, b], n) => {                  // depois, os novos
			const de = a * 6, ate = b * 6, novo = (totalDeCantos + n) * 6;

			// Começa exatamente no meio dos dois vizinhos.
			for (let q = 0; q < 6; q++) saida[novo + q] = (saida[de + q] + saida[ate + q]) / 2;

			// Só isso deixaria a pele com as mesmas faces retas. Então empurramos o canto novo um pouco para fora,
			// conforme o lado da pele nos vizinhos. É o que transforma a face reta em curva.
			let desvioA = 0, desvioB = 0;
			for (let q = 0; q < 3; q++) {
				const metade = (saida[ate + q] - saida[de + q]) / 2;
				desvioA += metade * saida[de + q + 3];
				desvioB -= metade * saida[ate + q + 3];
			}
			for (let q = 0; q < 3; q++) {
				saida[novo + q] -= .375 * (desvioA * saida[de + q + 3] + desvioB * saida[ate + q + 3]);
			}
		});
		return saida;
	},
};