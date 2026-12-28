// ESQUELETO: transforma uma pose em posições. Dobra cada junta e leva a pele junto.
//
// Cada junta gira em torno do seu próprio lugar e leva com ela todas as juntas seguintes do dedo.
// Os cantos da pele acompanham as juntas às quais estão presos, conforme os seus pesos.
import { JUNTAS } from './modelo.js';

// As juntas têm números, de 0 a 24. O pulso é a 0, e o polegar usa da 1 à 4.
// Aqui estão os outros dedos, da palma até a ponta: indicador, médio, anelar e mínimo.
const DEDOS = [[5, 6, 7, 8, 9], [10, 11, 12, 13, 14], [15, 16, 17, 18, 19], [20, 21, 22, 23, 24]];
const FECHAR = [0, 1.5, 1.75, 1.1];    // quanto cada junta dobra, em radianos, com o dedo todo fechado
const JUNTAR = [-.05, -.02, .09, .16]; // giro para o lado que encosta cada dedo no médio
const PULSO = -.5;                     // altura do pulso, em relação ao centro do desenho

// ---------- Contas com matrizes ----------
// Uma matriz 3x3 é uma tabela de 9 números que guarda um giro. Aqui ela é um array, linha por linha.
// Multiplicar uma posição pela matriz é aplicar o giro. Multiplicar duas matrizes é juntar dois giros em um só.

// Cria o giro em torno de um eixo. É a conta de seno e cosseno da dobra em 2D, só que para um eixo em qualquer direção.
function giro([x, y, z], angulo) {
	const c = Math.cos(angulo), s = Math.sin(angulo), d = 1 - c;
	return [
		x * x * d + c,     x * y * d - z * s, x * z * d + y * s,
		x * y * d + z * s, y * y * d + c,     y * z * d - x * s,
		x * z * d - y * s, y * z * d + x * s, z * z * d + c,
	];
}

// Junta dois giros em um.
function vezes(a, b) {
	return Array.from({ length: 9 }, (_, i) => {
		const coluna = i % 3, linha = i - coluna; // linha vale 0, 3 ou 6: o lugar em que ela começa no array
		return a[linha] * b[coluna] + a[linha + 1] * b[coluna + 3] + a[linha + 2] * b[coluna + 6];
	});
}

// Aplica o giro m em uma posição.
const aplicar = (m, [x, y, z]) => [
	m[0] * x + m[1] * y + m[2] * z,
	m[3] * x + m[4] * y + m[5] * z,
	m[6] * x + m[7] * y + m[8] * z,
];

const SEM_GIRO = [1, 0, 0, 0, 1, 0, 0, 0, 1]; // a matriz que deixa tudo como está

// ---------- A dobra das juntas ----------
// Devolve, para cada junta, o giro m e o deslocamento d. Um lugar p da mão parada vai para m * p + d.
function dobrarJuntas(pose) {
	const lista = JUNTAS.map(() => ({ m: SEM_GIRO, d: [0, 0, 0] })); // no começo, nenhuma se mexe

	// Percorre um dedo, da palma até a ponta. m e d vão se acumulando:
	// por isso, dobrar a primeira junta leva as outras, mesmo que elas não dobrem.
	function percorrer(dedo, giros) {
		let m = SEM_GIRO, d = [0, 0, 0];
		dedo.forEach((junta, i) => {
			if (giros[i]) {
				const [centro] = JUNTAS[junta];
				const novo = vezes(m, giros[i]);
				// O giro sozinho tiraria a junta do lugar. Medimos quanto ela sairia e devolvemos essa diferença,
				// para que ela dobre em torno de si mesma.
				const antes = aplicar(m, centro), depois = aplicar(novo, centro);
				d = d.map((valor, k) => valor + antes[k] - depois[k]);
				m = novo;
			}
			lista[junta] = { m, d };
		});
	}

	const eixo = junta => JUNTAS[junta][1]; // a direção da "dobradiça" de cada junta

	// Polegar: a base mexe em três direções, e as outras juntas só dobram.
	const [abre, base, ponta] = pose.polegar;
	const giroDaBase = [giro([0, 1, 0], -pose.frente), giro([0, 0, 1], -abre), giro(eixo(1), base * .5)].reduce(vezes);
	percorrer([1, 2, 3, 4], [giroDaBase, giro(eixo(2), base), giro(eixo(3), ponta)]);

	// Os outros quatro dedos.
	DEDOS.forEach((dedo, n) => {
		const giros = dedo.map((junta, i) => {
			if (i === 0 || i === 4) return null; // a que fica dentro da palma e a ponta não dobram
			const dobra = giro(eixo(junta), pose.dedos[n] * FECHAR[i]);
			if (i !== 1) return dobra;
			// Só a junta da base do dedo também vai para os lados.
			return vezes(giro([0, 0, 1], JUNTAR[n] * pose.junta + pose.leque[n]), dobra);
		});
		percorrer(dedo, giros);
	});
	return lista;
}

// Prepara tudo o que "posicionar" precisa: as juntas dobradas e o giro da mão inteira.
export function prepararPose(pose, lado) {
	const corpo = [
		giro([0, 1, 0], lado.x), giro([1, 0, 0], lado.y), // de que lado vemos a mão
		giro([1, 0, 0], pose.aponta),
		giro([0, 0, 1], pose.inclina),
		giro([0, 1, 0], pose.vira),
	].reduce(vezes); // reduce multiplica todos, um por um, até sobrar um giro só
	return { juntas: dobrarJuntas(pose), corpo, desvio: [pose.x, pose.y + PULSO, 0], braco: pose.braco };
}

// ---------- A pele acompanha ----------
// Cada canto do modelo ocupa 11 números:
//   0, 1, 2    lugar (x, y, z)
//   3, 4, 5    lado da pele (a "normal"): a direção para a qual a pele olha naquele canto, usada na luz
//   6, 7       primeira junta e o peso dela
//   8, 9       segunda junta e o peso dela
//   10         terceira junta, que fica com o que falta para 100%
export const POR_CANTO = 11;

// Calcula onde cada canto fica nesta pose. Em "saida", cada um ganha 6 números: o lugar e o lado da pele.
export function posicionar(numeros, quantos, { juntas, corpo: c, desvio, braco }, saida) {
	const [cx, cy, cz] = JUNTAS[0][0]; // o pulso, que será o centro dos giros da mão inteira
	for (let i = 0; i < quantos; i++) {
		// 1. Lê os 11 números. Eles foram guardados como inteiros, para o arquivo ficar menor, e aqui voltam ao valor real.
		const k = i * POR_CANTO;
		const x = numeros[k] / 1000, y = numeros[k + 1] / 1000, z = numeros[k + 2] / 1000;
		const u = numeros[k + 3] / 100, v = numeros[k + 4] / 100, w = numeros[k + 5] / 100;
		const peso1 = numeros[k + 7] / 100, peso2 = numeros[k + 9] / 100;
		const pesos = [peso1, peso2, 1 - peso1 - peso2];

		// 2. Pergunta a cada junta para onde ela levaria o canto e tira a média conforme os pesos.
		// É isso que faz a pele dobrar em curva, sem quebrar, perto das juntas.
		let px = 0, py = 0, pz = 0; // lugar novo
		let nx = 0, ny = 0, nz = 0; // lado novo
		for (let parte = 0; parte < 3; parte++) {
			const peso = pesos[parte];
			if (peso < .001) continue;
			const { m, d } = juntas[numeros[k + 6 + parte * 2]];
			px += peso * (m[0] * x + m[1] * y + m[2] * z + d[0]);
			py += peso * (m[3] * x + m[4] * y + m[5] * z + d[1]);
			pz += peso * (m[6] * x + m[7] * y + m[8] * z + d[2]);
			// O lado da pele é só uma direção: ele gira, mas não se desloca, e por isso não soma d.
			nx += peso * (m[0] * u + m[1] * v + m[2] * w);
			ny += peso * (m[3] * u + m[4] * v + m[5] * w);
			nz += peso * (m[6] * u + m[7] * v + m[8] * w);
		}
		px -= cx; py -= cy; pz -= cz; // o pulso passa a ser o ponto zero

		// 3. Dobra o pulso aos poucos: t é 0 na mão e chega a 1 no antebraço.
		const t = Math.min(Math.max((-.42 - y) / .3, 0), 1);
		if (t && braco) {
			const angulo = -braco * t * t * (3 - 2 * t); // esta conta deixa o começo e o fim da curva suaves
			const cos = Math.cos(angulo), sen = Math.sin(angulo);
			[px, py] = [px * cos - py * sen, px * sen + py * cos];
			[nx, ny] = [nx * cos - ny * sen, nx * sen + ny * cos];
		}

		// 4. Gira a mão inteira e guarda o resultado.
		const j = i * 6;
		saida[j] = c[0] * px + c[1] * py + c[2] * pz + desvio[0];
		saida[j + 1] = c[3] * px + c[4] * py + c[5] * pz + desvio[1];
		saida[j + 2] = c[6] * px + c[7] * py + c[8] * pz + desvio[2];
		saida[j + 3] = c[0] * nx + c[1] * ny + c[2] * nz;
		saida[j + 4] = c[3] * nx + c[4] * ny + c[5] * nz;
		saida[j + 5] = c[6] * nx + c[7] * ny + c[8] * nz;
	}
	return saida;
}

// ---------- Os pontos de rastreio ----------
// São 21: o pulso e quatro juntas em cada dedo, como nos programas que reconhecem mãos pela câmera.
const RASTREIO = [0, 1, 2, 3, 4, ...DEDOS.flatMap(dedo => dedo.slice(1))];

// Cada ponto é tratado como um canto preso 100% à sua junta. Assim, a mesma função "posicionar" serve para ele.
const NUMEROS_DO_RASTREIO = RASTREIO.flatMap(junta => {
	const [x, y, z] = JUNTAS[junta][0];
	return [x * 1000, y * 1000, z * 1000, 0, 0, 0, junta, 100, junta, 0, junta];
});

export function pontosDeRastreio(pronta) {
	const saida = posicionar(NUMEROS_DO_RASTREIO, 21, pronta, []);
	return RASTREIO.map((_, i) => saida.slice(i * 6, i * 6 + 3)); // só o lugar de cada um: [x, y, z]
}