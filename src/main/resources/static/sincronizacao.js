// ==========================================
// SINCRONIZAÇÃO COM A CONTA
// O servidor guarda os dados oficiais. O navegador guarda uma cópia, para abrir
// rápido e funcionar sem internet, e uma lista do que ainda falta enviar.
// ==========================================
const ITENS_POR_ENVIO = 500;
const INTERVALO_DE_BUSCA = 30000;

let sincronizando = false;
let sincronizarDeNovo = false;
let ultimaBusca = 0;
let novaTentativa = null;

// Cada mudança recebe um número. Se o item mudar de novo durante o envio,
// o número fica diferente e ele continua na lista.
function lerPendentes() {
    const salvos = lerJSON('pendentes', null) || {};
    return {
        numero: salvos.numero || 0,
        salvar: salvos.salvar || {},
        excluir: salvos.excluir || {},
        ajustes: salvos.ajustes || {}
    };
}
function temPendentes(pendentes = lerPendentes()) {
    return [pendentes.salvar, pendentes.excluir, pendentes.ajustes].some(grupo => Object.keys(grupo).length > 0);
}
function jaSincronizou() {
    return lerJSON('sincronizado', false) === true;
}

function anotarLancamentos(antes, depois) {
    if (emDemonstracao()) return;
    const pendentes = lerPendentes();
    const anteriores = new Map(antes.map(item => [item.id, item]));
    const atuais = new Set(depois.map(item => String(item.id)));
    const numero = pendentes.numero += 1;

    depois.forEach(item => {
        const id = String(item.id);
        if (item.exemplo || item.recusado) return;
        if (JSON.stringify(paraServidor(item)) === JSON.stringify(paraServidor(anteriores.get(id)))) return;
        pendentes.salvar[id] = numero;
        delete pendentes.excluir[id];
    });
    antes.forEach(item => {
        if (item.exemplo || item.recusado || atuais.has(item.id)) return;
        pendentes.excluir[item.id] = numero;
        delete pendentes.salvar[item.id];
    });
    gravarJSON('pendentes', pendentes);
    sincronizar();
}
function anotarAjuste(nome) {
    if (emDemonstracao()) return;
    const pendentes = lerPendentes();
    pendentes.ajustes[nome] = pendentes.numero += 1;
    gravarJSON('pendentes', pendentes);
    sincronizar();
}

function paraServidor(item) {
    if (!item) return null;
    return {
        id: String(item.id), tipo: item.tipo, descricao: item.descricao, valor: item.valor,
        categoria: item.categoria, data: dataParaCampo(item.data),
        serie: item.serie ? String(item.serie) : null,
        parcela: item.parcela ?? null, parcelas: item.parcelas ?? null
    };
}
function paraNavegador(item) {
    const { serie, parcela, parcelas, ...dados } = item;
    return {
        ...dados, data: campoParaData(item.data).toISOString(),
        ...(serie ? { serie, parcela, parcelas } : {})
    };
}
function valorDoAjuste(nome) {
    if (nome === 'saldoInicial') return obterSaldoInicial();
    return nome === 'categorias' ? obterCategorias() : obterLimites();
}

// O que este navegador já tinha antes da sincronização existir
function prepararPrimeiroEnvio() {
    const pendentes = lerPendentes();
    const numero = pendentes.numero += 1;
    obterLancamentos().filter(item => !item.exemplo)
        .forEach(item => { pendentes.salvar[item.id] ??= numero; });
    gravarJSON('pendentes', pendentes);
}
function ajustesDoPrimeiroEnvio() {
    const limites = lerJSON('limitesDeExemplo', false) ? {} : obterLimites();
    return {
        ...(obterSaldoInicial() ? { saldoInicial: obterSaldoInicial() } : {}),
        ...(lerJSON('categorias', null) ? { categorias: obterCategorias() } : {}),
        ...(Object.keys(limites).length ? { limites } : {})
    };
}

function montarPedido(pendentes) {
    const enviados = { salvar: {}, excluir: {}, ajustes: { ...pendentes.ajustes } };
    const itens = new Map(obterLancamentos().map(item => [item.id, item]));
    Object.entries(pendentes.salvar).slice(0, ITENS_POR_ENVIO)
        .forEach(([id, numero]) => { enviados.salvar[id] = numero; });
    Object.entries(pendentes.excluir).slice(0, ITENS_POR_ENVIO)
        .forEach(([id, numero]) => { enviados.excluir[id] = numero; });

    const pedido = {
        salvar: Object.keys(enviados.salvar).filter(id => itens.has(id)).map(id => paraServidor(itens.get(id))),
        excluir: Object.keys(enviados.excluir)
    };
    const nomes = Object.keys(enviados.ajustes);
    if (nomes.length) pedido.ajustes = Object.fromEntries(nomes.map(nome => [nome, valorDoAjuste(nome)]));
    if (!jaSincronizou()) pedido.primeiroEnvio = ajustesDoPrimeiroEnvio();
    return { pedido, enviados };
}

// Junta a resposta do servidor com o que mudou aqui enquanto ela não chegava
function aplicarResposta(resposta, enviados) {
    const pendentes = lerPendentes();
    ['salvar', 'excluir', 'ajustes'].forEach(grupo => {
        Object.entries(enviados[grupo]).forEach(([id, numero]) => {
            if (pendentes[grupo][id] === numero) delete pendentes[grupo][id];
        });
    });

    const recusados = new Set(resposta.recusados || []);
    const ficam = obterLancamentos()
        .map(item => (recusados.has(item.id) ? { ...item, recusado: true } : item))
        .filter(item => item.exemplo || item.recusado || pendentes.salvar[item.id]);
    const locais = new Set(ficam.map(item => item.id));
    const daConta = resposta.lancamentos
        .filter(item => !locais.has(item.id) && !pendentes.excluir[item.id])
        .map(paraNavegador);
    gravarJSON('transacoes', [...ficam, ...daConta]);

    const { saldoInicial, categorias, limites } = resposta.ajustes;
    if (saldoInicial !== null && !pendentes.ajustes.saldoInicial) {
        localStorage.setItem(getStorageKey('saldoInicial'), String(saldoInicial));
    }
    if (categorias && !pendentes.ajustes.categorias) gravarJSON('categorias', categorias);
    if (limites && !pendentes.ajustes.limites
            && (Object.keys(limites).length || !lerJSON('limitesDeExemplo', false))) {
        gravarJSON('limites', limites);
        localStorage.removeItem(getStorageKey('limitesDeExemplo'));
    }
    gravarJSON('pendentes', pendentes);
    gravarJSON('sincronizado', true);
}

function retrato() {
    return ['transacoes', 'saldoInicial', 'categorias', 'limites']
        .map(tipo => localStorage.getItem(getStorageKey(tipo))).join('|');
}

async function enviarEBuscar() {
    const conta = usuarioAtual();
    if (!jaSincronizou()) prepararPrimeiroEnvio();
    do {
        const { pedido, enviados } = montarPedido(lerPendentes());
        const resposta = await fetch('/api/dados/sincronizar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${localStorage.getItem('token') || ''}`
            },
            body: JSON.stringify(pedido)
        });
        // A pessoa pode ter saído da conta enquanto a resposta não chegava
        if (usuarioAtual() !== conta) return;
        if (resposta.status === 401 || resposta.status === 403) {
            encerrarSessao();
            return;
        }
        if (!resposta.ok) throw new Error(`O servidor respondeu ${resposta.status}`);
        const dados = await resposta.json();
        if (usuarioAtual() !== conta) return;

        const antes = retrato();
        aplicarResposta(dados, enviados);
        if (retrato() !== antes) document.dispatchEvent(new Event('dados-atualizados'));
    } while (temPendentes());
}

async function sincronizar() {
    if (emDemonstracao() || !localStorage.getItem('token')) return;
    if (sincronizando) {
        sincronizarDeNovo = true;
        return;
    }
    sincronizando = true;
    clearTimeout(novaTentativa);
    if (!jaSincronizou()) mostrarSituacao('Buscando os lançamentos da sua conta...');
    try {
        // Só uma aba por vez, para uma resposta antiga não apagar o que outra aba salvou
        if (navigator.locks) await navigator.locks.request('financecontrol-sincronizacao', enviarEBuscar);
        else await enviarEBuscar();
        ultimaBusca = Date.now();
        mostrarSituacao('');
        document.dispatchEvent(new Event('conta-sincronizada'));
    } catch (erro) {
        console.error('Não foi possível sincronizar:', erro);
        mostrarSituacao(temPendentes()
            ? 'Sem conexão com o servidor. Suas mudanças estão guardadas neste aparelho e serão enviadas assim que a conexão voltar.'
            : 'Sem conexão com o servidor. O que aparece aqui é a última cópia guardada neste aparelho.');
        novaTentativa = setTimeout(sincronizar, INTERVALO_DE_BUSCA);
        sincronizarDeNovo = false;
    } finally {
        sincronizando = false;
    }
    if (sincronizarDeNovo) {
        sincronizarDeNovo = false;
        if (temPendentes()) sincronizar();
    }
}

function mostrarSituacao(mensagem) {
    let faixa = document.getElementById('situacaoSincronia');
    if (!faixa) {
        if (!mensagem) return;
        faixa = criar('p', { class: 'faixa', id: 'situacaoSincronia', role: 'status' });
        document.querySelector('.topo').after(faixa);
    }
    faixa.textContent = mensagem;
    faixa.hidden = !mensagem;
}

function iniciarSincronizacao(aoMudarDados) {
    if (emDemonstracao()) return;
    document.addEventListener('dados-atualizados', aoMudarDados);
    window.addEventListener('online', sincronizar);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible'
            && (temPendentes() || Date.now() - ultimaBusca > INTERVALO_DE_BUSCA)) sincronizar();
    });
    sincronizar();
}
