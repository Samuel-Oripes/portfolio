// PREPARAR: decide quais animações vão funcionar, antes de a página aparecer.
//
// Este arquivo é chamado no <head>, sem type="module". Por isso ele roda na hora, antes de o navegador desenhar a página.
// Se rodasse depois, os painéis de Projetos apareceriam por um instante no lugar final e só então sumiriam para deslizar.

// Para desligar uma animação, troque true por false e salve. O resto do site continua igual.
const ANIMACOES = {
	texto: true,      // 1. a profissão digitada na apresentação
	mao: true,        // 2. a mão 3D
	carreira: true,   // 3. a linha da carreira que cresce com a rolagem
	bolinhas: true,   // 4. "Vamos conversar?" escrito com bolinhas
	paineis: true,    // 5. os painéis de texto que deslizam em Projetos
	menores: true,    // 6. os cartões de Próximos projetos, que crescem ao aparecer
};

// A pessoa pode pedir menos movimento nas configurações do aparelho. matchMedia faz essa pergunta ao navegador.
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

// document.documentElement é a tag <html>. As classes que ela recebe aqui são lidas pelo CSS e pelo main.js.
if (calmo) {
	document.documentElement.classList.add('calmo');
	// Estas quatro existem só pelo movimento. Sem ele, a página já aparece pronta.
	ANIMACOES.texto = ANIMACOES.carreira = ANIMACOES.paineis = ANIMACOES.menores = false;
}

// Cada animação ligada vira uma classe, por exemplo "anima-mao".
for (const nome in ANIMACOES) {
	if (ANIMACOES[nome]) document.documentElement.classList.add('anima-' + nome);
}