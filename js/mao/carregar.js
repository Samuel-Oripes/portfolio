// CARREGAR: decide quando baixar a mão e o que fazer se ela não puder funcionar.
//
// Ordem para ler os arquivos da mão:
//   carregar.js    quando baixar, e a imagem do plano B
//   gestos.js      as poses e o movimento suave entre elas
//   esqueleto.js   a dobra das juntas, que leva a pele junto
//   mao.js         o maestro: relógio, clique, rolagem e pontos de rastreio
//   superficie.js  deixa a pele mais lisa
//   pintor.js      a pintura com WebGL, a parte mais difícil
//   modelo.js      só números: as juntas, os cantos e os triângulos

export function carregarMao(botao, calmo) {
	// Quem ligou a economia de dados no celular recebe só a imagem.
	// O ?. evita erro nos navegadores que não têm "connection".
	if (navigator.connection?.saveData) return imagemParada(botao);

	// Os arquivos da mão são os mais pesados do site. Eles só são baixados quando ela está a menos de 300 pixels da tela.
	new IntersectionObserver(([entrada], observador) => {
		if (!entrada.isIntersecting) return;
		observador.disconnect(); // o vigia já fez o seu trabalho

		// Este import, com parênteses, baixa o arquivo só agora. "then" roda quando ele chega, e "catch", se algo falhar.
		import('./mao.js')
			.then(({ mao }) => mao(botao, calmo))
			.catch(() => imagemParada(botao));
	}, { rootMargin: '300px' }).observe(botao);
}

// Plano B: põe uma imagem no lugar da animação.
export function imagemParada(botao) {
	const imagem = new Image();
	imagem.src = '../img/mao.webp'; // o caminho parte da página HTML, e não deste arquivo
	imagem.alt = 'Mão com pontos de rastreio nas articulações';
	botao.replaceChildren(imagem);
	botao.removeAttribute('aria-label'); // agora quem descreve é o alt da imagem
	botao.disabled = true;               // sem gestos, não há o que clicar
}