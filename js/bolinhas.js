// BOLINHAS: escreve uma frase com bolinhas, que se juntam quando a seção aparece e fogem do cursor.
//
// A ideia, em quatro passos:
//   1. escrever a frase em um canvas escondido;
//   2. olhar pixel por pixel e anotar quais foram pintados;
//   3. dar a cada bolinha um desses pixels como destino;
//   4. a cada quadro, mover cada bolinha um pouco em direção ao seu destino.

export function bolinhas(tela, calmo) {
	const lapis = tela.getContext('2d'); // o "lápis" que desenha no canvas
	const cursor = { x: -999, y: -999 }; // longe da tela: é como se não houvesse cursor
	let largura, altura;
	let pontos = [];      // as bolinhas
	let formado = false;  // false: espalhadas. true: formando a frase
	let visivel = false;  // o canvas está na tela?
	let quadro = 0;       // número do próximo quadro pedido, ou 0 se não há nenhum

	// Passos 1 e 2: escreve a frase no canvas escondido e devolve a lista dos pixels pintados.
	function pixelsDoTexto() {
		const rascunho = document.createElement('canvas'); // nunca entra na página, por isso ninguém o vê
		rascunho.width = largura;
		rascunho.height = altura;
		const r = rascunho.getContext('2d', { willReadFrequently: true }); // avisa que vamos ler os pixels

		// Em tela estreita, cada palavra fica em uma linha.
		const palavras = tela.dataset.texto.split(' '); // vem do atributo data-texto, no HTML
		const linhas = largura < 560 ? palavras : [palavras.join(' ')];

		// Descobre o maior tamanho de letra que cabe: mede com 100 e depois faz uma regra de três.
		const usarFonte = tamanho => r.font = `600 ${tamanho}px ${getComputedStyle(tela).fontFamily}`;
		usarFonte(100);
		const maiorLinha = Math.max(...linhas.map(linha => r.measureText(linha).width));
		const tamanho = Math.min(100 * largura * 0.94 / maiorLinha, altura / linhas.length * 0.86);
		usarFonte(tamanho);

		// Escreve as linhas centralizadas.
		r.textAlign = 'center';
		r.textBaseline = 'middle';
		linhas.forEach((linha, i) => {
			const distanciaDoMeio = (i - (linhas.length - 1) / 2) * tamanho * 1.02;
			r.fillText(linha, largura / 2, altura / 2 + distanciaDoMeio);
		});

		// getImageData devolve uma lista só, com 4 números por pixel: vermelho, verde, azul e opacidade.
		// A posição do pixel (x, y) nessa lista é (y * largura + x) * 4, e o + 3 pega a opacidade.
		// Opacidade acima de 128, a metade de 255, quer dizer que há letra ali. Olhamos de 2 em 2 pixels para economizar.
		const { data } = r.getImageData(0, 0, largura, altura);
		const pixels = [];
		for (let y = 0; y < altura; y += 2) {
			for (let x = 0; x < largura; x += 2) {
				if (data[(y * largura + x) * 4 + 3] > 128) pixels.push([x, y]);
			}
		}
		return pixels;
	}

	// Passo 3: ajusta o tamanho do canvas e cria as bolinhas. Roda de novo se a tela mudar de tamanho.
	function preparar() {
		// Telas de celular têm 2 ou 3 pixels reais para cada pixel do CSS. Sem esta conta, o desenho fica borrado.
		// O limite de 2 evita trabalho que o olho não percebe.
		const nitidez = Math.min(devicePixelRatio || 1, 2);
		largura = tela.clientWidth;
		altura = tela.clientHeight;
		if (!largura) return;
		tela.width = largura * nitidez;
		tela.height = altura * nitidez;
		lapis.setTransform(nitidez, 0, 0, nitidez, 0, 0); // assim continuamos desenhando nas medidas do CSS

		const pixels = pixelsDoTexto();
		const quantidade = Math.min(Math.round(pixels.length / 2.6), 3400); // no máximo 3.400, para não pesar

		pontos = Array.from({ length: quantidade }, (_, i) => {
			// Espalha os destinos por toda a frase, mesmo havendo menos bolinhas do que pixels.
			const [alvoX, alvoY] = pixels[Math.floor(i * pixels.length / quantidade)];
			return {
				alvoX, alvoY,                      // destino fixo, dentro da letra
				x: Math.random() * largura,        // posição atual, sorteada no começo
				y: Math.random() * altura,
				soltoX: Math.random() * largura,   // lugar em que ela flutua antes de a frase se formar
				soltoY: Math.random() * altura,
				pressa: 0.025 + Math.random() * 0.06, // parte do caminho que ela anda por quadro: de 2,5% a 8,5%
				brilho: Math.random() * 6.3,          // faz cada uma piscar em um momento diferente
				cor: i % 7 ? '#f5f1ff' : '#9d68ff',   // uma em cada sete é violeta
			};
		});
		pedir();
	}

	// Passo 4: desenha um quadro. "agora" é o relógio, em milésimos de segundo, que o navegador entrega.
	function desenhar(agora) {
		quadro = 0;
		lapis.clearRect(0, 0, largura, altura); // apaga o quadro anterior

		for (const p of pontos) {
			// Anda uma parte da distância que falta. Longe, anda muito; perto, anda pouco, e por isso chega devagar.
			const passo = calmo ? 1 : p.pressa;
			const balanco = formado ? 0 : Math.sin(agora / 900 + p.brilho) * 14; // sobe e desce enquanto espera
			const destinoX = formado ? p.alvoX : p.soltoX;
			const destinoY = formado ? p.alvoY : p.soltoY + balanco;
			p.x += (destinoX - p.x) * passo;
			p.y += (destinoY - p.y) * passo;

			// Se o cursor está a menos de 60 pixels, empurra a bolinha para longe dele.
			// dx / distancia dá só a direção. Quanto mais perto, maior é (60 - distancia) e mais forte é o empurrão.
			const dx = p.x - cursor.x;
			const dy = p.y - cursor.y;
			const distancia = Math.hypot(dx, dy); // Pitágoras: raiz de dx² + dy²
			if (distancia < 60 && distancia > 0) {
				p.x += dx / distancia * (60 - distancia) * 0.3;
				p.y += dy / distancia * (60 - distancia) * 0.3;
			}

			// Pinta. O seno vai e volta entre -1 e 1, e faz a opacidade oscilar.
			lapis.globalAlpha = (formado ? 0.72 : 0.3) + 0.28 * Math.sin(agora / 700 + p.brilho);
			lapis.fillStyle = p.cor;
			lapis.beginPath();
			lapis.arc(p.x, p.y, 1.25, 0, 6.3); // círculo de raio 1,25. O 6,3 é uma volta completa (2 vezes pi)
			lapis.fill();
		}

		if (visivel && !calmo) pedir(); // fora da tela, para de desenhar e poupa bateria
	}

	// Pede ao navegador para chamar "desenhar" no próximo quadro da tela.
	// O ||= só faz o pedido se quadro for 0, para nunca haver dois pedidos ao mesmo tempo.
	const pedir = () => { quadro ||= requestAnimationFrame(desenhar); };

	// offsetX e offsetY são a posição do cursor dentro do canvas. "pointer" vale para mouse, dedo e caneta.
	tela.addEventListener('pointermove', evento => {
		cursor.x = evento.offsetX;
		cursor.y = evento.offsetY;
	});
	for (const saiu of ['pointerleave', 'pointerup', 'pointercancel']) {
		tela.addEventListener(saiu, () => { cursor.x = -999; });
	}

	// Vigia o canvas. Ele avisa quando começa a aparecer (0) e quando 85% está visível.
	new IntersectionObserver(([entrada]) => {
		visivel = entrada.isIntersecting;
		if (entrada.intersectionRatio > 0.8) formado = true; // quase tudo à vista: hora de formar a frase
		pedir();
	}, { threshold: [0, 0.85] }).observe(tela);

	// Chama "preparar" no início e sempre que o canvas mudar de tamanho, por exemplo ao girar o celular.
	new ResizeObserver(preparar).observe(tela);

	if (calmo) formado = true; // com menos movimento, a frase já aparece pronta
}