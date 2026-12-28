// PINTOR: pinta a pele da mão com WebGL. É a parte mais difícil do site, então vale ler com calma.
//
// O que é diferente aqui: o WebGL conversa com a placa de vídeo (GPU), que faz milhares de contas simples ao mesmo tempo.
// A placa não entende JavaScript. Ela roda pequenos programas chamados shaders, escritos em GLSL, uma linguagem parecida com C.
// Eles aparecem abaixo como textos, entre crases, e a placa os compila quando a página abre.
//
// Cada programa tem duas partes:
//   1. shader de vértice:   roda uma vez para cada CANTO e responde: "em que lugar da tela ele fica?"
//   2. shader de fragmento: roda uma vez para cada PIXEL dentro dos triângulos e responde: "de que cor ele é?"
//
// Os dados chegam aos shaders de três formas:
//   attribute  um valor diferente para cada canto (lugar, lado da pele). Vem de uma memória da placa, o buffer
//   uniform    um valor igual para todos (tamanho da tela, quanto a pele já se formou). Vem do JavaScript, a cada quadro
//   varying    sai do shader de vértice e chega ao de fragmento. No caminho, a placa mistura os valores dos três cantos,
//              e cada pixel recebe a mistura certa para o lugar dele. É por isso que a luz fica suave
//
// Tipos do GLSL: float é um número, vec2, vec3 e vec4 são grupos de 2, 3 e 4 números. Uma cor é um vec4: vermelho, verde,
// azul e opacidade, todos de 0 a 1.
import { CANTOS, TRIANGULOS } from './modelo.js';
import { POR_CANTO } from './esqueleto.js';
import { TRIANGULOS_MENORES, superficie } from './superficie.js';

// ============================================================
// PARTE 1: os shaders
// ============================================================

// Trecho usado nos três programas: leva um lugar do espaço 3D para a tela, com perspectiva.
// É a mesma conta da função naTela do mao.js, mas o WebGL usa outra medida: a tela vai de -1 a 1, com o zero no centro.
const NA_TELA = `
uniform vec2 metade;  // metade da largura e da altura da tela, em pixels
uniform float escala; // tamanho da mão, em pixels
vec4 naTela(vec3 p) {
	float zoom = 3.0 / (6.0 - p.z) * escala; // mais perto, maior
	return vec4(
		p.x * zoom / metade.x,
		(p.y * zoom - metade.y * 0.2) / metade.y,
		-p.z / 4.0, // a profundidade, anotada na folha das profundidades (z-buffer)
		1.0
	);
}`;

// Trecho usado em dois programas: a cor da pele, conforme o lado para o qual ela olha.
const COR_DA_PELE = `
vec3 corDaPele(vec3 lado) {
	// dot compara duas direções: 1 quando são iguais e 0 quando formam 90 graus. A luz vem do alto, à esquerda.
	float claro = max(dot(lado, normalize(vec3(-0.6, 0.55, 0.62))), 0.0);

	// lado.z é 1 quando a pele olha para nós e 0 quando está de perfil. Isso acende a borda da mão.
	float contorno = pow(1.0 - max(lado.z, 0.0), 2.6);

	// O brilho: a potência alta (26) deixa só o centro da luz, como em uma superfície polida.
	float reflexo = pow(max(dot(lado, normalize(vec3(-0.34, 0.36, 0.87))), 0.0), 26.0);

	// mix mistura duas cores: a da sombra e a da luz.
	vec3 cor = mix(vec3(0.07, 0.04, 0.15), vec3(0.50, 0.38, 0.84), pow(claro, 1.8));
	return cor + vec3(0.55, 0.36, 1.0) * contorno * 0.75 + vec3(0.9, 0.85, 1.0) * reflexo * 0.2;
}`;

// ---------- Programa 1: a mão pronta ----------
// Usado quando a pele já se formou por inteiro. É o mais simples e o mais leve.
const PRONTA_VERTICE = `${NA_TELA}
attribute vec3 canto;  // o lugar
attribute vec3 lado;   // o lado da pele (a normal)
attribute float opaco; // 0 no fim do antebraço, 1 na mão
varying vec3 ladoDoPixel;
varying float aparece;
void main() {
	gl_Position = naTela(canto); // gl_Position é a resposta que a placa espera: o lugar na tela
	ladoDoPixel = lado;
	aparece = opaco * smoothstep(-0.98, -0.55, gl_Position.y); // some também perto da borda de baixo da tela
}`;

const PRONTA_FRAGMENTO = `
precision mediump float; // precisão média nas contas: suficiente aqui e mais rápida no celular
${COR_DA_PELE}
varying vec3 ladoDoPixel;
varying float aparece;
void main() {
	// gl_FragColor é a resposta deste shader: a cor do pixel.
	// normalize deixa a direção com tamanho 1 de novo, porque a mistura entre os cantos a encurta.
	gl_FragColor = vec4(corDaPele(normalize(ladoDoPixel)), 1.0) * aparece;
}`;

// ---------- Programa 2: os triângulos separados ----------
// Usado durante a construção. Cada triângulo tem a sua "vez": 0 no pulso, 1 na ponta dos dedos.
// A onda das linhas (carne) e a do preenchimento (pele) sobem pela mão, e cada triângulo reage quando a onda chega à sua vez.
const PECAS_VERTICE = `${NA_TELA}
attribute vec3 canto, lado;
attribute vec3 borda; // diz em que parte do triângulo estamos: ver "fio", abaixo
attribute float opaco, vez;
uniform float carne, pele; // quanto de cada camada já passou, de 0 a 1
varying vec3 ladoDoPixel, bordaDoPixel;
varying float aparece, linha, cheio;
void main() {
	// clamp é o "limitar" do GLSL. O 0.15 e o 0.3 são o tempo que um triângulo leva para completar cada etapa.
	linha = clamp((carne * 1.15 - vez) / 0.15, 0.0, 1.0);
	cheio = clamp((pele * 1.3 - vez) / 0.3, 0.0, 1.0);
	gl_Position = naTela(canto);
	ladoDoPixel = lado;
	bordaDoPixel = borda;
	aparece = opaco * smoothstep(-0.98, -0.55, gl_Position.y);
}`;

const PECAS_FRAGMENTO = `#extension GL_OES_standard_derivatives : enable
precision mediump float; // a linha de cima liga o fwidth, usado logo abaixo
${COR_DA_PELE}
varying vec3 ladoDoPixel, bordaDoPixel;
varying float aparece, linha, cheio;
uniform float soLinhas; // 1: pinta só as linhas. 0: pinta o preenchimento
uniform float grossura;
void main() {
	// "borda" tem três números, um para cada aresta. Cada um chega a 0 em cima da sua aresta.
	// fwidth diz quanto o valor muda de um pixel para o vizinho. Dividir por ele transforma a distância em pixels,
	// e a linha fica com a mesma grossura em triângulos grandes e pequenos.
	vec3 d = bordaDoPixel / (fwidth(bordaDoPixel) * grossura);
	float fio = 1.0 - smoothstep(0.5, 1.3, min(min(d.x, d.y), d.z)); // 1 em cima da linha, 0 longe dela

	if (soLinhas > 0.5) {
		if (!gl_FrontFacing) discard; // o triângulo está de costas para nós: não pinta este pixel
		gl_FragColor = vec4(0.70, 0.54, 1.0, 1.0) * fio * linha * 0.5 * (1.0 - cheio) * aparece;
		return;
	}

	if (cheio <= 0.0) discard; // a vez deste triângulo ainda não chegou

	// O triângulo entra aceso e com o contorno à mostra, e aos poucos ganha a cor da mão.
	// Pelas aberturas vemos o lado de dentro da pele, que é mais escuro. gl_FrontFacing diz qual dos lados está à vista.
	float novo = 1.0 - smoothstep(0.0, 1.0, cheio); // 1 quando acaba de entrar, 0 quando se acomoda
	vec3 cor = gl_FrontFacing ? corDaPele(normalize(ladoDoPixel)) : vec3(0.10, 0.06, 0.21);
	cor = mix(cor, vec3(0.45, 0.25, 0.95), novo * (gl_FrontFacing ? 0.6 : 0.15));
	cor += vec3(0.42, 0.38, 0.62) * fio * novo * (gl_FrontFacing ? 0.9 : 0.25);
	gl_FragColor = vec4(cor, 1.0) * aparece;
}`;

// ---------- Programa 3: os pontos nos cantos dos triângulos ----------
const PONTOS_VERTICE = `${NA_TELA}
attribute vec3 canto, lado;
attribute float opaco, vez;
uniform float carne, pele, tamanho;
varying float forca;
void main() {
	gl_Position = naTela(canto);
	float chegou = clamp((carne * 1.15 - vez) / 0.15, 0.0, 1.0);
	float coberto = clamp((pele * 1.3 - vez) / 0.15, 0.0, 1.0); // a pele chegou e tapou o ponto
	// step(0.0, lado.z) vale 0 para os cantos que estão de costas, e o ponto deles não aparece.
	forca = chegou * (1.0 - coberto) * opaco * smoothstep(-0.98, -0.55, gl_Position.y) * step(0.0, lado.z);
	gl_PointSize = tamanho * (1.0 + 1.2 * (1.0 - chegou)); // nasce maior e depois se acomoda
}`;

const PONTOS_FRAGMENTO = `
precision mediump float;
varying float forca;
void main() {
	// Um ponto do WebGL é um quadrado. gl_PointCoord diz onde o pixel está dentro dele, de 0 a 1.
	// Apagando os pixels longe do centro (0.5, 0.5), o quadrado vira um círculo.
	float cobre = 0.85 * forca * (1.0 - smoothstep(0.3, 0.5, length(gl_PointCoord - 0.5)));
	if (cobre < 0.01) discard;
	gl_FragColor = vec4(0.86, 0.76, 1.0, 1.0) * cobre;
}`;

// ============================================================
// PARTE 2: a preparação, feita uma vez só
// ============================================================

// Compila as duas partes de um programa e as junta, como o compilador do C faz com os arquivos de um projeto.
function criarPrograma(gl, vertice, fragmento) {
	const programa = gl.createProgram();
	for (const [tipo, codigo] of [[gl.VERTEX_SHADER, vertice], [gl.FRAGMENT_SHADER, fragmento]]) {
		const shader = gl.createShader(tipo);
		gl.shaderSource(shader, codigo);
		gl.compileShader(shader);
		gl.attachShader(programa, shader);
	}
	gl.linkProgram(programa);

	// Para enviar um uniform, é preciso saber o endereço dele. Guardamos cada endereço, para perguntar uma vez só.
	const enderecos = {};
	const endereco = nome => enderecos[nome] ??= gl.getUniformLocation(programa, nome);
	return { programa, endereco };
}

// As três arestas de cada triângulo do modelo, para as linhas. Cada peça é formada por quatro triângulos menores,
// e estes são os valores de "borda" nos 12 cantos deles, na ordem em que o superficie.js os cria.
const CANTOS_POR_PECA = 12;
const BORDAS = [
	[1, 0, 0], [.5, .5, 0], [.5, 0, .5],
	[.5, .5, 0], [0, 1, 0], [0, .5, .5],
	[.5, 0, .5], [0, .5, .5], [0, 0, 1],
	[.5, .5, 0], [0, .5, .5], [.5, 0, .5],
];

// Cria o canvas da pele e devolve a função que o pinta. Devolve null se o aparelho não tiver o que é preciso.
export function criarPintor() {
	const tela = document.createElement('canvas');
	// antialias suaviza as bordas. Em telas com muitos pixels ele não faz falta, e desligado pesa menos.
	const gl = tela.getContext('webgl', { antialias: devicePixelRatio < 2 });
	if (!gl || !gl.getExtension('OES_standard_derivatives')) return null; // a extensão é a do fwidth

	const pronta = criarPrograma(gl, PRONTA_VERTICE, PRONTA_FRAGMENTO);
	const pecas = criarPrograma(gl, PECAS_VERTICE, PECAS_FRAGMENTO);
	const pontos = criarPrograma(gl, PONTOS_VERTICE, PONTOS_FRAGMENTO);

	// ---------- Buffers: pedaços da memória da placa de vídeo ----------
	const memoriaDosCantos = gl.createBuffer();     // lugar e lado de cada canto. Muda a cada quadro
	const memoriaDasPecas = gl.createBuffer();      // o mesmo, com os triângulos separados. Muda a cada quadro
	const memoriaFixaDosCantos = gl.createBuffer(); // opacidade e vez de cada canto. Nunca muda
	const memoriaFixaDasPecas = gl.createBuffer();  // borda, opacidade e vez. Nunca muda

	// Copia números do JavaScript para um buffer. bindBuffer escolhe com qual vamos trabalhar.
	function guardar(memoria, numeros, uso) {
		gl.bindBuffer(gl.ARRAY_BUFFER, memoria);
		gl.bufferData(gl.ARRAY_BUFFER, numeros, uso); // STATIC_DRAW: não muda. DYNAMIC_DRAW: muda sempre
	}

	// Explica à placa como ler um buffer. Para ela, ele é só uma fila de números.
	// Cada campo diz: o nome do attribute, quantos números ele tem e em que posição começa.
	// "passo" é quantos números há por canto. O * 4 é porque cada número ocupa 4 bytes, como o float do C.
	function ligar({ programa }, memoria, passo, campos) {
		gl.bindBuffer(gl.ARRAY_BUFFER, memoria);
		for (const [nome, quantos, comeco] of campos) {
			const lugar = gl.getAttribLocation(programa, nome);
			gl.enableVertexAttribArray(lugar);
			gl.vertexAttribPointer(lugar, quantos, gl.FLOAT, false, passo * 4, comeco * 4);
		}
	}

	// ---------- A vez de cada triângulo ----------
	const totalDoModelo = CANTOS.length / POR_CANTO; // cantos que vieram do modelo
	const total = TRIANGULOS_MENORES.length;         // cantos de todos os triângulos menores

	// A altura de um triângulo é a média da altura dos seus três cantos.
	const alturas = [];
	for (let i = 0; i < TRIANGULOS.length; i += 3) {
		const soma = superficie.altura(TRIANGULOS[i]) + superficie.altura(TRIANGULOS[i + 1]) + superficie.altura(TRIANGULOS[i + 2]);
		alturas.push(soma / 3);
	}

	// Quanto mais alto, mais tarde é a vez. O pequeno sorteio (7%) evita que a onda suba como uma régua.
	const pulso = -1000; // abaixo desta altura, o antebraço já está quase transparente
	const topo = Math.max(...alturas);
	const vezDe = altura => Math.max(altura - pulso, 0) / (topo - pulso) * .93 + Math.random() * .07;

	// ---------- Os números que nunca mudam ----------
	// Para as peças: borda (3), opacidade (1) e vez (1). São 5 números por canto.
	const fixosDasPecas = new Float32Array(total * 5);
	alturas.forEach((altura, i) => {
		const vez = vezDe(altura); // a mesma para os 12 cantos, para a peça entrar inteira
		for (let k = 0; k < CANTOS_POR_PECA; k++) {
			const n = i * CANTOS_POR_PECA + k;
			fixosDasPecas.set([...BORDAS[k], superficie.opaco(TRIANGULOS_MENORES[n]), vez], n * 5);
		}
	});
	guardar(memoriaFixaDasPecas, fixosDasPecas, gl.STATIC_DRAW);

	// Para os cantos: opacidade (1) e vez (1). São 2 números por canto.
	const fixosDosCantos = new Float32Array(superficie.total * 2);
	for (let i = 0; i < superficie.total; i++) {
		fixosDosCantos[i * 2] = superficie.opaco(i);
		fixosDosCantos[i * 2 + 1] = i < totalDoModelo ? vezDe(superficie.altura(i)) : 1; // só os do modelo ganham ponto
	}
	guardar(memoriaFixaDosCantos, fixosDosCantos, gl.STATIC_DRAW);

	// A lista que diz quais três cantos formam cada triângulo.
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, TRIANGULOS_MENORES, gl.STATIC_DRAW);

	// Na mão pronta, triângulos vizinhos dividem os mesmos cantos. Na construção, cada um tem a sua vez,
	// e por isso precisa da sua própria cópia dos cantos. Esta função faz as cópias.
	const separados = new Float32Array(total * 6);
	function separar(cantos) {
		for (let k = 0; k < total; k++) {
			const de = TRIANGULOS_MENORES[k] * 6;
			for (let q = 0; q < 6; q++) separados[k * 6 + q] = cantos[de + q];
		}
		return separados;
	}

	// ---------- Regras da pintura ----------
	gl.enable(gl.DEPTH_TEST); // liga a folha das profundidades: um pixel só é pintado se estiver na frente do que já está lá
	gl.depthFunc(gl.LEQUAL);  // "na frente" ou na mesma distância, para as linhas aparecerem sobre o próprio triângulo
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // como misturar uma cor transparente com a que está atrás

	// Escolhe o programa e envia os uniforms dele.
	function usar({ programa, endereco }, largura, altura, numeros) {
		gl.useProgram(programa);
		gl.uniform2f(endereco('metade'), largura / 2, altura / 2);             // 2f: dois números
		for (const nome in numeros) gl.uniform1f(endereco(nome), numeros[nome]); // 1f: um número
	}

	// ============================================================
	// PARTE 3: a pintura, feita a cada quadro
	// ============================================================
	function pintar({ pose, largura, altura, nitidez, escala, carne, pele }) {
		// Ajusta o tamanho do canvas, se mudou.
		const larguraReal = Math.floor(largura * nitidez), alturaReal = Math.floor(altura * nitidez);
		if (tela.width !== larguraReal || tela.height !== alturaReal) {
			tela.width = larguraReal;
			tela.height = alturaReal;
		}
		gl.viewport(0, 0, tela.width, tela.height);

		// Apaga o quadro anterior: as cores e a folha das profundidades.
		gl.depthMask(true); // permite escrever na folha
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
		if (carne <= 0) return; // só há osso por enquanto, e quem o desenha é o mao.js

		const cantos = superficie.mover(pose); // dobra a pele. Esta conta é feita em JavaScript
		guardar(memoriaDosCantos, cantos, gl.DYNAMIC_DRAW);
		gl.disable(gl.BLEND); // a pele não é misturada com o que está atrás

		// Caso 1: a pele está completa. Pinta tudo de uma vez.
		if (pele >= 1) {
			usar(pronta, largura, altura, { escala });
			ligar(pronta, memoriaDosCantos, 6, [['canto', 3, 0], ['lado', 3, 3]]);
			ligar(pronta, memoriaFixaDosCantos, 2, [['opaco', 1, 0]]);
			gl.drawElements(gl.TRIANGLES, total, gl.UNSIGNED_SHORT, 0);
			return;
		}

		// Caso 2: a mão está se construindo ou se desfazendo. São três pinturas.
		guardar(memoriaDasPecas, separar(cantos), gl.DYNAMIC_DRAW);
		usar(pecas, largura, altura, { escala, carne, pele, grossura: nitidez, soLinhas: 0 });
		ligar(pecas, memoriaDasPecas, 6, [['canto', 3, 0], ['lado', 3, 3]]);
		ligar(pecas, memoriaFixaDasPecas, 5, [['borda', 3, 0], ['opaco', 1, 3], ['vez', 1, 4]]);

		// Primeira: os triângulos que já foram preenchidos.
		if (pele > 0) gl.drawArrays(gl.TRIANGLES, 0, total);

		// Segunda: as linhas. São transparentes, então agora há mistura.
		// Elas consultam a folha das profundidades, mas não escrevem nela: ficam atrás da pele, sem esconder umas às outras.
		gl.enable(gl.BLEND);
		gl.depthMask(false);
		gl.uniform1f(pecas.endereco('soLinhas'), 1);
		gl.drawArrays(gl.TRIANGLES, 0, total);

		// Terceira: os pontos nos cantos.
		const tamanho = Math.min(Math.max(escala / 400, .7), 1.2) * 3.8 * nitidez;
		usar(pontos, largura, altura, { escala, carne, pele, tamanho });
		ligar(pontos, memoriaDosCantos, 6, [['canto', 3, 0], ['lado', 3, 3]]);
		ligar(pontos, memoriaFixaDosCantos, 2, [['opaco', 1, 0], ['vez', 1, 1]]);
		gl.drawArrays(gl.POINTS, 0, totalDoModelo);
	}

	return { tela, pintar };
}