// MÃO: o maestro. Controla o relógio, o clique e a rolagem, e manda os outros arquivos calcularem e pintarem.
//
// São dois canvas, um sobre o outro: atrás, a pele, pintada com WebGL (pintor.js); na frente, os pontos de rastreio,
// desenhados com o lápis 2D (no fim deste arquivo).
//
// A mão só calcula enquanto há movimento. Quando tudo termina, descansa, até um clique ou a rolagem a acordar.
import { GESTOS, PARADA, aproximar, distancia, limitar } from './gestos.js';
import { prepararPose, pontosDeRastreio } from './esqueleto.js';
import { criarPintor } from './pintor.js';
import { imagemParada } from './carregar.js';

// A mão se constrói em três camadas, do pulso à ponta dos dedos.
// Cada camada tem o segundo em que começa e o segundo em que termina. Mude estes números para mudar o ritmo.
const OSSO = [0, 1.5];   // juntas e linhas do rastreio
const CARNE = [.9, 2.6]; // cantos e linhas dos triângulos
const PELE = [1.9, 3.8]; // preenchimento dos triângulos

export function mao(botao, calmo) {
	const tela = botao.querySelector('canvas'); // o canvas da frente, que já está no HTML
	const lapis = tela.getContext('2d');
	const pintor = criarPintor();
	if (!pintor) return imagemParada(botao); // o aparelho não tem WebGL
	tela.before(pintor.tela);                // o canvas da pele entra antes, e por isso fica atrás

	// Poses. São duas para o movimento ficar suave: "meta" persegue o gesto, e "pose" persegue a meta.
	const meta = structuredClone(PARADA); // structuredClone faz uma cópia, para não alterar a PARADA original
	const pose = structuredClone(PARADA);
	const lado = { x: .12, y: 0 }; // a mão fica um pouco virada, para mostrar volume

	// Gesto atual
	let gesto = null; // null: nenhum, a mão está parada
	let inicio = 0;   // o instante em que ele começou
	let proximo = 0;  // posição do próximo gesto na lista
	let espera = 0;   // o número do setTimeout, para poder cancelá-lo

	// Construção e rolagem
	let nasceu = calmo ? -1e6 : 0; // quando começou a se construir. No modo calmo, "há muito tempo": já aparece pronta
	let desfeita = 0;              // quanto a rolagem já a desfez: 0 é inteira, 1 é desfeita

	// Tela e quadros
	let largura, altura;
	let visivel = false;
	let quadro = 0; // número do quadro pedido, ou 0 se não há pedido
	let antes = 0;  // o instante do quadro anterior, ou 0 se a mão estava descansando

	// Plano B, para aparelhos lentos
	let leve = false;     // true: pinta com menos nitidez
	let desistiu = false; // true: virou imagem
	let somaDosQuadros = 0, quadros = 0, lentos = 0;

	// Pede ao navegador para chamar "desenhar" no próximo quadro. O ||= impede dois pedidos ao mesmo tempo.
	const pedir = () => { quadro ||= requestAnimationFrame(desenhar); };

	// ---------- O que acorda a mão ----------
	botao.addEventListener('click', gesticular);
	addEventListener('scroll', () => { if (visivel) pedir(); }, { passive: true });
	new ResizeObserver(medir).observe(botao); // roda no início e quando o tamanho muda
	new IntersectionObserver(([entrada]) => {
		visivel = entrada.isIntersecting;
		if (!visivel) return;
		if (!nasceu) nascer(); // a primeira vez em que aparece na tela
		pedir();
	}, { threshold: .1 }).observe(botao);
	pintor.tela.addEventListener('webglcontextlost', desistir); // a placa de vídeo pode falhar no meio do caminho

	function nascer() {
		nasceu = performance.now(); // o relógio do navegador, em milésimos de segundo
		espera = setTimeout(gesticular, PELE[1] * 1000 + 100); // acena assim que a pele termina
	}

	function gesticular() {
		clearTimeout(espera); // se a pessoa clicar antes do aceno automático, ele é cancelado
		gesto = GESTOS[proximo % GESTOS.length]; // o resto da divisão faz a lista recomeçar depois do último
		proximo++;
		inicio = performance.now();
		pedir();
		// No modo calmo não há animação: a pose aparece pronta, e um segundo desenho a desfaz no fim.
		if (calmo) espera = setTimeout(pedir, gesto.dura * 1000 + 50);
	}

	// Ajusta o canvas da frente ao tamanho do botão, com nitidez para telas de celular.
	function medir() {
		const nitidez = Math.min(devicePixelRatio || 1, 2);
		largura = botao.clientWidth;
		altura = botao.clientHeight;
		tela.width = largura * nitidez;
		tela.height = altura * nitidez;
		lapis.setTransform(nitidez, 0, 0, nitidez, 0, 0);
		pedir();
	}

	// O tamanho da mão, em pixels: o que couber na altura e na largura.
	const tamanho = () => Math.min(altura * .62, largura * .8);

	// ---------- Um quadro ----------
	function desenhar(agora) {
		quadro = 0;
		if (!largura || desistiu) return;
		if (antes) medirRitmo(agora - antes);

		// Segundos desde o quadro anterior. Com ele, a velocidade é a mesma em telas de 60 ou de 120 quadros por segundo.
		const tempo = antes ? Math.min(.05, (agora - antes) / 1000) : .016;
		antes = agora;

		// 1. A pose deste instante. São duas aproximações seguidas: uma só pararia devagar, mas arrancaria de repente.
		const t = Math.max(0, (agora - inicio) / 1000); // segundos desde o clique
		if (gesto && t > gesto.dura) gesto = null;      // acabou: volta para a pose parada
		const suave = calmo ? 1 : 1 - Math.exp(-tempo * 9); // a parte do caminho que ela anda neste quadro
		aproximar(meta, gesto ? gesto.pose(calmo ? .8 : t) : PARADA, suave);
		aproximar(pose, meta, suave);

		// 2. Quanto a rolagem pede para desfazer, de 0 a 1. "top" fica negativo quando a mão sobe além da tela.
		const { top } = botao.getBoundingClientRect();
		const pedida = calmo ? 0 : limitar((-top / altura - .05) / .75, 0, 1);
		desfeita += (pedida - desfeita) * (1 - Math.exp(-tempo * 7)); // também chega aos poucos

		// 3. O relógio da construção. Ele avança sozinho até o fim da pele, e a rolagem o faz voltar.
		// Voltando, some primeiro a pele, depois a carne e por fim o osso: a ordem inversa.
		const formada = nasceu ? (agora - nasceu) / 1000 : 0; // segundos desde que ela nasceu
		const relogio = Math.min(formada, PELE[1]) * (1 - limitar((desfeita - .04) / .8, 0, 1));

		// Quanto de cada camada já está pronto, de 0 a 1, conforme o relógio.
		const pronto = ([comeca, termina]) => limitar((relogio - comeca) / (termina - comeca), 0, 1);
		const osso = pronto(OSSO), carne = pronto(CARNE), pele = pronto(PELE);

		// 4. Pintura
		const pronta = prepararPose(pose, lado);
		const nitidez = Math.min(devicePixelRatio || 1, leve ? 1.25 : 2);
		pintor.pintar({ pose: pronta, largura, altura, nitidez, escala: tamanho(), carne, pele });
		lapis.clearRect(0, 0, largura, altura);
		rastreio(pontosDeRastreio(pronta), osso);

		// 5. Ainda falta caminho? Então pede o próximo quadro. Se não, descansa.
		const aindaFalta = gesto                         // está no meio de um gesto
			|| formada < PELE[1]                         // ainda está se construindo
			|| Math.abs(pedida - desfeita) > .001        // ainda não alcançou a rolagem
			|| distancia(pose, PARADA) > .001;           // ainda não voltou à pose parada
		if (visivel && !calmo && aindaFalta) pedir();
		else antes = 0; // o tempo de descanso não conta como lentidão
	}

	// ---------- Plano B ----------
	// A cada 0,6 segundo de movimento, calcula o tempo médio entre os quadros. Em uma tela comum, o ideal é perto de 16 ms.
	// Acima de 28 ms, a mão perde um pouco de nitidez, para ficar mais leve.
	// Se ainda assim passar de 50 ms duas vezes seguidas, vira uma imagem.
	function medirRitmo(ms) {
		if (ms > 1000 || calmo) return; // uma pausa tão longa é a pessoa em outra aba, e não lentidão
		somaDosQuadros += ms;
		quadros++;
		if (somaDosQuadros < 600) return;
		const media = somaDosQuadros / quadros;
		somaDosQuadros = quadros = 0;
		lentos = leve && media > 50 ? lentos + 1 : 0;
		if (lentos === 2) desistir();
		else if (media > 28) leve = true;
	}

	function desistir() {
		if (desistiu) return;
		desistiu = true;
		clearTimeout(espera);
		imagemParada(botao);
	}

	// ---------- Os pontos de rastreio ----------
	// Do espaço 3D para a tela (perspectiva). O z diz a distância: quanto mais perto, menor é (6 - z) e maior fica o desenho.
	// O y é subtraído porque, na tela, ele cresce para baixo.
	function naTela([x, y, z]) {
		const zoom = 3 / (6 - z) * tamanho();
		return [largura * .5 + x * zoom, altura * .6 - y * zoom];
	}

	// Desenha as 21 juntas e as linhas entre elas. Com "osso" indo de 0 a 1, elas crescem do pulso para as pontas.
	function rastreio(pontos, osso) {
		if (!osso) return;
		const [pulso, ...resto] = pontos.map(naTela);                      // o primeiro é o pulso
		const dedos = [0, 4, 8, 12, 16].map(i => resto.slice(i, i + 4));   // os outros 20, de 4 em 4
		const grossura = limitar(tamanho() / 400, .7, 1.2);

		// A construção tem 5,5 etapas. Esta função diz quanto de uma etapa já passou: 0 é nada, 1 é completa.
		const cresceu = etapa => limitar(osso * 5.5 - etapa, 0, 1);

		// Uma linha de a até b, desenhada só até a parte "quanto" do caminho.
		function linha([ax, ay], [bx, by], quanto) {
			if (!quanto) return;
			lapis.beginPath();
			lapis.moveTo(ax, ay);
			lapis.lineTo(ax + (bx - ax) * quanto, ay + (by - ay) * quanto);
			lapis.stroke();
		}

		// Um ponto. As pontas dos dedos são brancas e maiores.
		function junta([x, y], quanto, ponta) {
			if (!quanto) return;
			lapis.fillStyle = ponta ? '#ffffff' : '#0e0719';
			lapis.strokeStyle = ponta ? '#7336f0' : '#ffffff';
			lapis.beginPath();
			lapis.arc(x, y, (ponta ? 5 : 3.6) * grossura * quanto, 0, 6.3);
			lapis.fill();
			lapis.stroke();
		}

		// Primeiro as linhas, para os pontos ficarem por cima.
		lapis.lineCap = 'round';
		lapis.lineWidth = 1.5 * grossura;
		lapis.strokeStyle = '#d9c6ff';
		lapis.globalAlpha = .6;
		for (const n of [0, 1, 4]) linha(pulso, dedos[n][0], cresceu(.5));                            // do pulso à palma
		for (const n of [1, 2, 3]) linha(dedos[n][0], dedos[n + 1][0], cresceu(1.1 + n * .15));       // de um dedo ao outro
		for (const dedo of dedos) {
			for (const n of [1, 2, 3]) linha(dedo[n - 1], dedo[n], cresceu(n + 1));                   // ao longo do dedo
		}

		lapis.globalAlpha = 1;
		junta(pulso, cresceu(0));
		for (const dedo of dedos) {
			dedo.forEach((ponto, n) => junta(ponto, cresceu(n + 1.4), n === 3)); // n === 3 é a ponta do dedo
		}
	}
}