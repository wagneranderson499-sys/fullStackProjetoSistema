// ==========================================
// RELATÓRIOS POR PERÍODO
// ==========================================
function periodoEscolhido() {
    return Number(document.querySelector('input[name="periodo"]:checked').value);
}

function atualizarRelatorios() {
    const lancamentos = obterLancamentos();
    const quantidade = periodoEscolhido();
    const meses = resumoDosMeses(lancamentos, new Date(), quantidade);
    const itens = meses.flatMap(mes => mes.itens);
    const receitas = somar(itens, 'receita');
    const despesas = somar(itens, 'despesa');
    const resultado = receitas - despesas;
    // A média considera só os meses em que houve movimento
    const comMovimento = meses.filter(mes => mes.itens.length).length || 1;
    const escrever = (id, texto) => { document.getElementById(id).textContent = texto; };

    escrever('relReceitas', dinheiro(receitas));
    escrever('relReceitasNota', `Média de ${dinheiro(receitas / comMovimento)} por mês`);
    escrever('relDespesas', dinheiro(despesas));
    escrever('relDespesasNota', `Média de ${dinheiro(despesas / comMovimento)} por mês`);
    escrever('relResultado', dinheiro(resultado));
    document.getElementById('relResultado').classList.toggle('negativo', resultado <= -0.005);
    escrever('relResultadoNota', receitas > 0 && resultado > 0
        ? `Você guardou ${Math.round(resultado / receitas * 100)}% do que recebeu`
        : 'Receitas menos despesas');

    const saldoInicial = obterSaldoInicial();
    const saldo = saldoAteOMes(lancamentos, new Date());
    escrever('relSaldo', dinheiro(saldo));
    document.getElementById('relSaldo').classList.toggle('negativo', saldo <= -0.005);
    escrever('relSaldoNota', saldoInicial ? `Inclui ${dinheiro(saldoInicial)} de saldo inicial` : 'Receitas menos despesas');
    if (!receitas && saldoInicial > 0) escrever('relReceitasNota', 'O saldo inicial não conta como receita');

    const maior = itens.filter(item => item.tipo === 'despesa').sort((a, b) => b.valor - a.valor)[0];
    escrever('relMaior', maior ? `Maior despesa: ${maior.descricao}, ${dinheiro(maior.valor)}` : '');

    graficoReceitasDespesas('relGraficoMeses', meses);
    graficoSaldo('relGraficoSaldo', meses.map(mes => ({ data: mes.data, saldo: saldoAteOMes(lancamentos, mes.data) })));

    const ranking = [...totaisPorCategoria(itens)].filter(([, valor]) => valor > 0).sort((a, b) => b[1] - a[1]);
    const lista = document.getElementById('relRanking');
    lista.replaceChildren(...ranking.map(([nome, valor]) => criar('li', {},
        criar('div', { class: 'linha' },
            criar('strong', {}, nome),
            criar('span', {}, dinheiro(valor), criar('small', {}, `${Math.round(valor / despesas * 100)}%`))),
        criar('div', { class: 'barra' }, criar('i', { style: `width:${valor / ranking[0][1] * 100}%` })))));
    document.getElementById('relSemRanking').hidden = ranking.length > 0;

    document.getElementById('relTabela').replaceChildren(...[...meses].reverse().map(mes => criar('tr', {},
        criar('td', {}, mesCurto(mes.data)),
        criar('td', { class: 'numero' }, dinheiro(mes.receitas)),
        criar('td', { class: 'numero' }, dinheiro(mes.despesas)),
        criar('td', { class: `numero ${mes.resultado <= -0.005 ? 'negativo' : ''}` }, dinheiro(mes.resultado)))));
}

document.addEventListener('DOMContentLoaded', () => {
    if (!iniciarPagina(atualizarRelatorios)) return;
    document.getElementById('periodo').addEventListener('change', atualizarRelatorios);
    atualizarRelatorios();
});
