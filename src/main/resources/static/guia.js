// ==========================================
// GUIA DOS PRIMEIROS PASSOS
// Aparece uma vez, só para quem ainda não tem nada na conta.
// O endereço index.html?guia abre de novo a pedido da pessoa.
// ==========================================
(function () {
    const PASSOS = [
        {
            titulo: 'Quanto você tem hoje?',
            texto: 'Some o que está na conta e na carteira. É o ponto de partida do seu saldo e não conta como receita.',
            alvo: () => document.getElementById('btnSaldo').closest('.cartao'),
            campo: true
        },
        {
            titulo: 'Lance sua primeira receita ou despesa',
            texto: 'Use o botão Novo lançamento. Pode ser algo simples, como o mercado de hoje.',
            alvo: () => document.getElementById('btnNovo')
        },
        {
            titulo: 'Veja para onde vai seu dinheiro',
            texto: 'Em Relatórios você compara os meses e vê onde gasta mais. O relatório em PDF fica aqui no painel.',
            alvo: () => document.querySelector('nav a[href="grafico.html"]')
        }
    ];
    let atual = -1;

    function limpar() {
        document.querySelector('.guia')?.remove();
        document.querySelector('.guia-alvo')?.classList.remove('guia-alvo');
    }
    function terminar() {
        limpar();
        atual = -1;
        gravarJSON('guiaVisto', true);
        if (new URLSearchParams(location.search).has('guia')) history.replaceState(null, '', 'index.html');
    }
    function guardarSaldo(evento) {
        evento.preventDefault();
        const valor = lerValor(document.getElementById('campoGuia').value || '0');
        const erro = document.getElementById('erroGuia');
        if (Number.isNaN(valor)) {
            erro.textContent = 'Informe um valor como 1.500,00.';
            erro.hidden = false;
            return;
        }
        if (valor !== obterSaldoInicial()) salvarSaldoInicial(valor);
        atualizarPainel();
        mostrar(1);
    }

    function mostrar(numero) {
        limpar();
        atual = numero;
        const passo = PASSOS[numero];
        const alvo = passo.alvo();
        const botao = (texto, executar, principal) =>
            criar('button', { type: 'button', class: principal ? 'botao principal' : 'botao', onclick: executar }, texto);

        const cartao = criar('section', { class: 'guia', 'aria-labelledby': 'tituloGuia' },
            criar('small', {}, `Passo ${numero + 1} de ${PASSOS.length}`),
            criar('h2', { id: 'tituloGuia', tabindex: '-1' }, passo.titulo),
            criar('p', {}, passo.texto));

        if (passo.campo) {
            const saldo = obterSaldoInicial();
            cartao.append(criar('form', { onsubmit: guardarSaldo, novalidate: true },
                criar('label', { class: 'rotulado' }, 'Valor (R$)', criar('input', {
                    class: 'campo', id: 'campoGuia', inputmode: 'decimal', autocomplete: 'off',
                    placeholder: '0,00', value: saldo ? valorParaCampo(saldo) : ''
                })),
                criar('p', { class: 'erro', id: 'erroGuia', role: 'alert', hidden: true }),
                criar('div', { class: 'rodape' }, botao('Pular o guia', terminar),
                    criar('button', { type: 'submit', class: 'botao principal' }, 'Continuar'))));
        } else if (numero === 1) {
            cartao.append(criar('div', { class: 'rodape' },
                botao('Pular o guia', terminar), botao('Fazer depois', () => mostrar(2))));
        } else {
            cartao.append(criar('div', { class: 'rodape' }, botao('Concluir', terminar),
                botao('Abrir Relatórios', () => { terminar(); location.href = 'grafico.html'; }, true)));
        }
        document.body.append(cartao);
        alvo.classList.add('guia-alvo');
        alvo.scrollIntoView({ block: 'center' });
        document.getElementById('tituloGuia').focus({ preventScroll: true });
    }

    function talvezComecar() {
        if (atual >= 0 || emDemonstracao()) return;
        const pediu = new URLSearchParams(location.search).has('guia');
        const contaVazia = jaSincronizou() && !lerJSON('guiaVisto', false)
            && !obterLancamentos().length && !obterSaldoInicial();
        if (pediu || contaVazia) mostrar(0);
    }

    document.addEventListener('lancamento-salvo', () => { if (atual === 1) mostrar(2); });
    // Espera os dados da conta chegarem, para não aparecer a quem já usa em outro aparelho
    document.addEventListener('conta-sincronizada', talvezComecar);
    document.addEventListener('DOMContentLoaded', () => {
        if (localStorage.getItem('usuarioId')) talvezComecar();
    });
}());
