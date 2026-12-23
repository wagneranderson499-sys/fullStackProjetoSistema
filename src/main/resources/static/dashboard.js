// ==========================================
// PAINEL DO MÊS
// ==========================================
let periodoSelecionado = inicioDoMes(new Date());
let lancamentoEmEdicao = null;
let saldoADescontar = 0;

const elemento = id => document.getElementById(id);
const escrever = (id, texto) => { elemento(id).textContent = texto; };

// ------------------------------------------
// RESUMO
// ------------------------------------------
function atualizarPainel() {
    const lancamentos = obterLancamentos();
    const mes = resumoDoMes(lancamentos, periodoSelecionado);
    const anterior = resumoDoMes(lancamentos, inicioDoMes(periodoSelecionado, -1));
    const saldo = saldoAteOMes(lancamentos, periodoSelecionado);

    escrever('mesSelecionado', nomeDoMes(periodoSelecionado));
    elemento('mesProximo').disabled = periodoSelecionado >= inicioDoMes(new Date(), 12);

    escrever('valorSaldo', dinheiro(saldo));
    elemento('valorSaldo').classList.toggle('negativo', saldo <= -0.005);
    escrever('notaSaldo', `No fim de ${nomeDoMes(periodoSelecionado, false).toLowerCase()}`);
    escrever('valorReceitas', dinheiro(mes.receitas));
    escrever('notaReceitas', mes.receitas === 0 && obterSaldoInicial() > 0
        ? `O saldo inicial de ${dinheiro(obterSaldoInicial())} não conta como receita`
        : compararComAnterior(mes.receitas, anterior.receitas, anterior.data));
    escrever('valorDespesas', dinheiro(mes.despesas));
    escrever('notaDespesas', compararComAnterior(mes.despesas, anterior.despesas, anterior.data));
    escrever('valorResultado', dinheiro(mes.resultado));
    elemento('valorResultado').classList.toggle('negativo', mes.resultado <= -0.005);
    elemento('valorResultado').classList.toggle('positivo', mes.resultado >= 0.005);
    escrever('notaResultado', mes.resultado <= -0.005 ? 'Você gastou mais do que recebeu'
        : mes.resultado >= 0.005 ? 'Sobrou neste mês' : 'Receitas menos despesas');

    graficoReceitasDespesas('graficoMeses', resumoDosMeses(lancamentos, periodoSelecionado, 6));
    mostrarCategorias(mes);
    mostrarFiltroDeCategorias(mes.itens);
    mostrarLancamentos(mes.itens, lancamentos.length);
    mostrarLimites(mes.itens);
    mostrarFaixaDeExemplo(lancamentos);
}

function compararComAnterior(valor, anterior, data) {
    const nome = nomeDoMes(data, false).toLowerCase();
    if (!(anterior > 0)) return `Nada registrado em ${nome}`;
    const diferenca = valor - anterior;
    if (Math.abs(diferenca) < 0.005) return `Igual a ${nome}`;
    return `${dinheiro(Math.abs(diferenca))} a ${diferenca > 0 ? 'mais' : 'menos'} que em ${nome}`;
}

function mostrarCategorias(mes) {
    const grupos = agruparCategorias(mes.itens);
    elemento('blocoCategorias').hidden = !grupos.length;
    elemento('semCategorias').hidden = grupos.length > 0;
    if (!grupos.length) return;

    graficoCategorias('graficoCategorias', grupos);
    escrever('totalCategorias', dinheiro(mes.despesas));
    const claro = coresDoTema().claro;
    elemento('listaCategorias').replaceChildren(...grupos.map(grupo => criar('li', {},
        criar('i', { class: 'cor', style: `background:${claro ? grupo.claro : grupo.escuro}` }),
        criar('span', { title: grupo.nome }, grupo.nome),
        criar('strong', {}, dinheiro(grupo.valor)))));
}

// ------------------------------------------
// LISTA E FILTROS
// ------------------------------------------
const semAcento = texto => String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function mostrarFiltroDeCategorias(itens) {
    const filtro = elemento('filtroCategoria');
    const escolhida = filtro.value;
    const nomes = [...new Set(itens.map(item => item.categoria))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    filtro.replaceChildren(new Option('Todas as categorias', ''), ...nomes.map(nome => new Option(nome, nome)));
    filtro.value = nomes.includes(escolhida) ? escolhida : '';
}

function mostrarLancamentos(itens, totalGeral) {
    const busca = semAcento(elemento('filtroBusca').value.trim());
    const tipo = elemento('filtroTipo').value;
    const categoria = elemento('filtroCategoria').value;
    const visiveis = itens
        .filter(item => (!busca || semAcento(item.descricao).includes(busca))
            && (!tipo || item.tipo === tipo)
            && (!categoria || item.categoria === categoria))
        .sort((a, b) => new Date(b.data) - new Date(a.data));

    elemento('listaLancamentos').replaceChildren(...visiveis.map(linhaDoLancamento));
    elemento('filtros').hidden = !itens.length;
    elemento('btnExportarPlanilha').hidden = !itens.length;
    elemento('tabelaLancamentos').hidden = !visiveis.length;

    const vazio = elemento('semLancamentos');
    vazio.hidden = visiveis.length > 0;
    if (visiveis.length) return;
    if (itens.length) {
        vazio.replaceChildren(
            criar('p', {}, 'Nenhum lançamento encontrado com esses filtros.'),
            criar('button', { type: 'button', class: 'botao', onclick: limparFiltros }, 'Limpar filtros'));
    } else if (totalGeral) {
        vazio.replaceChildren(criar('p', {}, `Nenhum lançamento em ${nomeDoMes(periodoSelecionado).toLowerCase()}.`));
    } else {
        vazio.replaceChildren(
            criar('p', {}, 'Registre sua primeira receita ou despesa, ou carregue alguns exemplos para conhecer o painel.'),
            criar('div', { class: 'acoes' },
                criar('button', { type: 'button', class: 'botao principal', onclick: () => abrirLancamento() }, 'Registrar o primeiro'),
                criar('button', { type: 'button', class: 'botao', onclick: () => { carregarExemplos(); atualizarPainel(); } }, 'Ver com exemplos')));
    }
}

function linhaDoLancamento(item) {
    const descricao = criar('td', { class: 'descricao' }, item.descricao);
    if (item.serie) {
        const repetido = criar('span', { title: `Repetido: ${item.parcela} de ${item.parcelas}` }, icone('repetir'));
        descricao.append(repetido);
    }
    const receita = item.tipo === 'receita';
    return criar('tr', {},
        criar('td', { class: 'data' }, new Date(item.data).toLocaleDateString('pt-BR')),
        descricao,
        criar('td', { class: 'categoria' }, item.categoria),
        criar('td', { class: `numero ${receita ? 'positivo' : ''}` }, `${receita ? '+' : '-'} ${dinheiro(item.valor)}`),
        criar('td', { class: 'botoes' },
            criar('button', { type: 'button', class: 'so-icone', 'aria-label': `Editar ${item.descricao}`, title: 'Editar', onclick: () => abrirLancamento(item) }, icone('editar')),
            criar('button', { type: 'button', class: 'so-icone', 'aria-label': `Excluir ${item.descricao}`, title: 'Excluir', onclick: () => pedirExclusao(item) }, icone('excluir'))));
}

function limparFiltros() {
    ['filtroBusca', 'filtroTipo', 'filtroCategoria'].forEach(id => { elemento(id).value = ''; });
    atualizarPainel();
}

// ------------------------------------------
// NOVO LANÇAMENTO E EDIÇÃO
// ------------------------------------------
function tipoEscolhido() {
    return elemento('formLancamento').elements.tipo.value;
}

function preencherCategorias(escolhida) {
    const nomes = tipoEscolhido() === 'receita' ? [...CATEGORIAS_RECEITA] : obterCategorias();
    // Mantém a categoria de um lançamento antigo mesmo que ela tenha sido removida
    if (escolhida && !nomes.includes(escolhida)) nomes.push(escolhida);
    const campo = elemento('campoCategoria');
    campo.replaceChildren(new Option('Selecione', ''), ...nomes.map(nome => new Option(nome, nome)));
    campo.value = escolhida || '';
}

function abrirLancamento(item = null) {
    lancamentoEmEdicao = item;
    saldoADescontar = 0;
    const formulario = elemento('formLancamento');
    formulario.elements.tipo.value = item?.tipo || 'despesa';
    escrever('tituloLancamento', item ? 'Editar lançamento' : 'Novo lançamento');
    elemento('campoDescricao').value = item?.descricao || '';
    elemento('campoValor').value = item ? valorParaCampo(item.valor) : '';
    const hoje = new Date();
    const dataPadrao = chaveMes(hoje) === chaveMes(periodoSelecionado) ? hoje : periodoSelecionado;
    elemento('campoData').value = dataParaCampo(item?.data || dataPadrao);
    elemento('campoRepetir').value = '1';
    elemento('rotuloRepetir').hidden = Boolean(item);
    elemento('erroLancamento').hidden = true;
    preencherCategorias(item?.categoria);
    elemento('janelaLancamento').showModal();
    elemento('campoDescricao').focus();
}

function mostrarErro(id, mensagem, campo) {
    escrever(id, mensagem);
    elemento(id).hidden = false;
    campo?.focus();
}

function salvarLancamento(evento) {
    evento.preventDefault();
    const descricao = elemento('campoDescricao').value.trim();
    const valor = lerValor(elemento('campoValor').value);
    const data = elemento('campoData').value;
    const categoria = elemento('campoCategoria').value;

    if (!descricao) return mostrarErro('erroLancamento', 'Escreva uma descrição.', elemento('campoDescricao'));
    if (!(valor > 0)) return mostrarErro('erroLancamento', 'Informe um valor maior que zero, como 25,90.', elemento('campoValor'));
    if (!data) return mostrarErro('erroLancamento', 'Escolha a data.', elemento('campoData'));
    if (!categoria) return mostrarErro('erroLancamento', 'Escolha uma categoria.', elemento('campoCategoria'));

    const dados = { tipo: tipoEscolhido(), descricao, valor, categoria };
    const inicio = campoParaData(data);
    const lista = obterLancamentos();

    if (lancamentoEmEdicao) {
        const indice = lista.findIndex(item => String(item.id) === String(lancamentoEmEdicao.id));
        const { exemplo, recusado, ...original } = lancamentoEmEdicao;
        const editado = { ...original, ...dados, data: inicio.toISOString() };
        // Um exemplo editado passa a ser um lançamento de verdade
        if (exemplo) editado.id = String(Date.now());
        // Se foi excluído em outro aparelho durante a edição, volta para a lista
        if (indice >= 0) lista[indice] = editado;
        else lista.unshift(editado);
    } else {
        const vezes = Number(elemento('campoRepetir').value);
        const base = Date.now();
        for (let i = 0; i < vezes; i += 1) {
            lista.unshift({
                id: String(base + i), ...dados, data: somarMeses(inicio, i).toISOString(),
                ...(vezes > 1 ? { serie: String(base), parcela: i + 1, parcelas: vezes } : {})
            });
        }
    }
    salvarLancamentos(lista);
    // Só desconta o que já estava guardado como saldo inicial
    if (saldoADescontar && dados.tipo === 'receita') {
        salvarSaldoInicial(Math.max(obterSaldoInicial() - saldoADescontar, 0));
    }
    elemento('janelaLancamento').close();
    periodoSelecionado = inicioDoMes(inicio);
    atualizarPainel();
    mostrarAviso(lancamentoEmEdicao ? 'Lançamento atualizado.' : 'Lançamento salvo.');
    document.dispatchEvent(new Event('lancamento-salvo'));
}

// ------------------------------------------
// EXCLUSÃO
// ------------------------------------------
function pedirExclusao(item) {
    const daqui = outro => outro.serie === item.serie && outro.parcela >= item.parcela;
    const proximos = item.serie ? obterLancamentos().filter(daqui).length : 1;
    if (proximos <= 1) {
        excluir(outro => String(outro.id) === String(item.id));
        return;
    }
    escrever('textoExcluir', `"${item.descricao}" se repete por mais ${proximos - 1} ${proximos === 2 ? 'mês' : 'meses'}. O que você quer excluir?`);
    const janela = elemento('janelaExcluir');
    elemento('btnExcluirUm').onclick = () => { janela.close(); excluir(outro => String(outro.id) === String(item.id)); };
    elemento('btnExcluirSerie').onclick = () => { janela.close(); excluir(daqui); };
    janela.showModal();
}

function excluir(condicao) {
    const lista = obterLancamentos();
    const removidos = lista.filter(condicao);
    salvarLancamentos(lista.filter(item => !condicao(item)));
    atualizarPainel();
    mostrarAviso(removidos.length > 1 ? `${removidos.length} lançamentos excluídos.` : 'Lançamento excluído.', {
        rotulo: 'Desfazer',
        executar: () => {
            salvarLancamentos([...removidos, ...obterLancamentos()]);
            atualizarPainel();
        }
    });
}

// ------------------------------------------
// SALDO INICIAL
// ------------------------------------------
function abrirSaldo() {
    elemento('campoSaldo').value = valorParaCampo(obterSaldoInicial());
    elemento('erroSaldo').hidden = true;
    elemento('janelaSaldo').showModal();
    elemento('campoSaldo').select();
}

// O valor deixa de ser saldo inicial e vira uma receita, sem contar duas vezes
function saldoViraReceita() {
    const valor = lerValor(elemento('campoSaldo').value || '0');
    if (!(valor > 0)) return mostrarErro('erroSaldo', 'Informe um valor maior que zero.', elemento('campoSaldo'));
    elemento('janelaSaldo').close();
    abrirLancamento();
    elemento('formLancamento').elements.tipo.value = 'receita';
    preencherCategorias();
    elemento('campoValor').value = valorParaCampo(valor);
    saldoADescontar = valor;
}

function salvarSaldo(evento) {
    evento.preventDefault();
    const valor = lerValor(elemento('campoSaldo').value || '0');
    if (Number.isNaN(valor)) return mostrarErro('erroSaldo', 'Informe um valor como 1.500,00.', elemento('campoSaldo'));
    salvarSaldoInicial(valor);
    elemento('janelaSaldo').close();
    atualizarPainel();
}

// ------------------------------------------
// LIMITES POR CATEGORIA
// ------------------------------------------
function mostrarLimites(itens) {
    const gastos = totaisPorCategoria(itens);
    const limites = Object.entries(obterLimites()).filter(([, limite]) => limite > 0)
        .map(([nome, limite]) => ({ nome, limite, gasto: gastos.get(nome) || 0 }))
        .sort((a, b) => b.gasto / b.limite - a.gasto / a.limite);

    elemento('semLimites').hidden = limites.length > 0;
    elemento('listaLimites').replaceChildren(...limites.map(({ nome, limite, gasto }) => {
        const uso = gasto / limite;
        const resta = limite - gasto;
        const passou = resta <= -0.005;
        const estado = passou ? 'passou' : uso >= 0.8 ? 'perto' : '';
        return criar('li', {},
            criar('div', { class: 'linha' },
                criar('strong', {}, nome),
                criar('span', {}, `${dinheiro(gasto)} de ${dinheiro(limite)}`)),
            criar('div', { class: `barra ${estado}` }, criar('i', { style: `width:${Math.min(uso, 1) * 100}%` })),
            criar('small', { class: passou ? 'negativo' : '' },
                passou ? `Passou ${dinheiro(-resta)} do limite` : `Restam ${dinheiro(Math.max(resta, 0))}`));
    }));
}

function abrirLimites() {
    const limites = obterLimites();
    const nomes = [...new Set([...obterCategorias(), ...Object.keys(limites)])];
    elemento('camposLimite').replaceChildren(...nomes.map(nome => {
        const campo = criar('input', { class: 'campo', inputmode: 'decimal', autocomplete: 'off', placeholder: 'Sem limite' });
        campo.dataset.categoria = nome;
        campo.value = limites[nome] ? valorParaCampo(limites[nome]) : '';
        return criar('label', {}, nome, campo);
    }));
    elemento('erroLimites').hidden = true;
    elemento('janelaLimites').showModal();
}

function salvarLimites(evento) {
    evento.preventDefault();
    const limites = {};
    for (const campo of elemento('camposLimite').querySelectorAll('input')) {
        if (!campo.value.trim()) continue;
        const valor = lerValor(campo.value);
        if (!(valor >= 0)) return mostrarErro('erroLimites', `Confira o valor de ${campo.dataset.categoria}.`, campo);
        if (valor > 0) limites[campo.dataset.categoria] = valor;
    }
    localStorage.removeItem(getStorageKey('limitesDeExemplo'));
    salvarLimitesDaConta(limites);
    elemento('janelaLimites').close();
    atualizarPainel();
}

// ------------------------------------------
// EXEMPLOS E PLANILHA
// ------------------------------------------
function mostrarFaixaDeExemplo(lancamentos) {
    const temExemplos = lancamentos.some(item => item.exemplo);
    const demonstracao = emDemonstracao();
    elemento('faixaExemplo').hidden = !temExemplos && !demonstracao;
    escrever('textoExemplo', demonstracao
        ? 'Esta é uma demonstração com dados fictícios. Fique à vontade para testar.'
        : 'O painel está mostrando dados de exemplo.');
    elemento('btnApagarExemplos').hidden = demonstracao || !temExemplos;
    elemento('linkCriarConta').hidden = !demonstracao;
}

function exportarPlanilha() {
    const lancamentos = obterLancamentos();
    const { itens, receitas, despesas } = resumoDoMes(lancamentos, periodoSelecionado);
    const totais = totaisPorCategoria(itens);
    const bytes = criarPlanilha({
        mes: nomeDoMes(periodoSelecionado).toLowerCase(),
        receitas,
        despesas,
        saldo: saldoAteOMes(lancamentos, periodoSelecionado),
        categorias: [...totais].filter(([, valor]) => valor > 0).sort((a, b) => b[1] - a[1])
            .map(([nome, valor]) => ({ nome, valor })),
        limites: Object.entries(obterLimites()).filter(([, limite]) => limite > 0)
            .map(([nome, limite]) => ({ nome, limite, gasto: totais.get(nome) || 0 })),
        itens: [...itens].sort((a, b) => new Date(a.data) - new Date(b.data)).map(item => ({
            data: new Date(item.data), receita: item.tipo === 'receita',
            descricao: item.descricao, categoria: item.categoria, valor: item.valor
        }))
    });
    const url = URL.createObjectURL(new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    }));
    const link = criar('a', { href: url, download: `financecontrol-${chaveMes(periodoSelecionado)}.xlsx` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ------------------------------------------
// INÍCIO
// ------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    if (!iniciarPagina(atualizarPainel)) return;

    const mudarMes = passo => { periodoSelecionado = inicioDoMes(periodoSelecionado, passo); atualizarPainel(); };
    elemento('mesAnterior').addEventListener('click', () => mudarMes(-1));
    elemento('mesProximo').addEventListener('click', () => mudarMes(1));
    elemento('btnNovo').addEventListener('click', () => abrirLancamento());
    elemento('formLancamento').addEventListener('submit', salvarLancamento);
    elemento('formLancamento').elements.tipo.forEach(opcao => opcao.addEventListener('change', () => preencherCategorias()));
    elemento('btnSaldo').addEventListener('click', abrirSaldo);
    elemento('formSaldo').addEventListener('submit', salvarSaldo);
    elemento('btnSaldoReceita').addEventListener('click', saldoViraReceita);
    elemento('btnLimites').addEventListener('click', abrirLimites);
    elemento('formLimites').addEventListener('submit', salvarLimites);
    elemento('btnExportarPlanilha').addEventListener('click', exportarPlanilha);
    elemento('btnApagarExemplos').addEventListener('click', () => { apagarExemplos(); atualizarPainel(); });
    elemento('filtroBusca').addEventListener('input', atualizarPainel);
    elemento('filtroTipo').addEventListener('change', atualizarPainel);
    elemento('filtroCategoria').addEventListener('change', atualizarPainel);
    document.querySelectorAll('[data-fechar]').forEach(botao =>
        botao.addEventListener('click', () => botao.closest('dialog').close()));

    atualizarPainel();
});
