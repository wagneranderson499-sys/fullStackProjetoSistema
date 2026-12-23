// ==========================================
// DADOS E REGRAS COMPARTILHADOS PELAS PÁGINAS DA CONTA
// Aqui fica a cópia do navegador, separada por usuário. O envio para a conta está
// em sincronizacao.js.
// ==========================================
const CATEGORIAS_PADRAO = [
    'Alimentação', 'Moradia', 'Transporte', 'Lazer', 'Saúde', 'Educação', 'Serviços', 'Outros'
];
const CATEGORIAS_RECEITA = ['Salário', 'Freelance', 'Vendas', 'Rendimentos', 'Outras receitas'];

// Cada categoria tem uma cor fixa. A ordem deixa as cores vizinhas fáceis de diferenciar.
const CORES_CATEGORIAS = [
    { nome: 'Moradia', claro: '#257de0', escuro: '#338ced' },
    { nome: 'Serviços', claro: '#f47230', escuro: '#e76624' },
    { nome: 'Educação', claro: '#00b894', escuro: '#00a888' },
    { nome: 'Alimentação', claro: '#f2a600', escuro: '#d28e05' },
    { nome: 'Lazer', claro: '#ee7fac', escuro: '#e24d8b' },
    { nome: 'Saúde', claro: '#008a17', escuro: '#0aac23' },
    { nome: 'Transporte', claro: '#6a4ce2', escuro: '#9887ef' }
];
const COR_PRIMEIRA_CRIADA = { claro: '#ec4647', escuro: '#eb6263' };
const COR_OUTROS = { claro: '#9aa3b2', escuro: '#7c879b' };

const ID_DEMONSTRACAO = 'demonstracao';

// ---------- Armazenamento ----------
function usuarioAtual() {
    return localStorage.getItem('usuarioId') || 'convidado';
}
function getStorageKey(tipo) {
    return `${tipo}_${usuarioAtual()}`;
}
function lerJSON(tipo, padrao) {
    try {
        return JSON.parse(localStorage.getItem(getStorageKey(tipo))) ?? padrao;
    } catch {
        return padrao;
    }
}
function gravarJSON(tipo, valor) {
    localStorage.setItem(getStorageKey(tipo), JSON.stringify(valor));
}
function obterLancamentos() {
    const lista = lerJSON('transacoes', []);
    if (!Array.isArray(lista)) return [];
    // Lançamentos antigos não tinham tipo: todos eram despesas
    return lista.map(item => ({
        ...item,
        id: String(item.id),
        ...(item.serie ? { serie: String(item.serie) } : {}),
        tipo: item.tipo === 'receita' ? 'receita' : 'despesa',
        valor: Number(item.valor) || 0
    }));
}
function salvarLancamentos(lista) {
    const antes = obterLancamentos();
    gravarJSON('transacoes', lista);
    anotarLancamentos(antes, obterLancamentos());
}
function obterSaldoInicial() {
    return parseFloat(localStorage.getItem(getStorageKey('saldoInicial'))) || 0;
}
function salvarSaldoInicial(valor) {
    localStorage.setItem(getStorageKey('saldoInicial'), String(valor));
    anotarAjuste('saldoInicial');
}
function obterCategorias() {
    const salvas = lerJSON('categorias', null);
    return Array.isArray(salvas) && salvas.length ? salvas : [...CATEGORIAS_PADRAO];
}
function obterLimites() {
    const limites = lerJSON('limites', {});
    return limites && typeof limites === 'object' ? limites : {};
}

function salvarCategorias(categorias) {
    gravarJSON('categorias', categorias);
    anotarAjuste('categorias');
}
function salvarLimitesDaConta(limites) {
    gravarJSON('limites', limites);
    // Limites de exemplo ficam só neste navegador
    if (!lerJSON('limitesDeExemplo', false)) anotarAjuste('limites');
}

// ---------- Datas ----------
function chaveMes(data) {
    const d = new Date(data);
    return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function inicioDoMes(data, deslocamento = 0) {
    return new Date(data.getFullYear(), data.getMonth() + deslocamento, 1);
}
function nomeDoMes(data, comAno = true) {
    const nome = data.toLocaleDateString('pt-BR', comAno ? { month: 'long', year: 'numeric' } : { month: 'long' });
    return nome.charAt(0).toUpperCase() + nome.slice(1);
}
function mesCurto(data) {
    const nome = data.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    return `${nome.charAt(0).toUpperCase()}${nome.slice(1)}/${String(data.getFullYear()).slice(2)}`;
}
function dataParaCampo(data) {
    const d = new Date(data);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// Meio-dia evita que o fuso horário jogue o lançamento para o dia anterior
function campoParaData(texto) {
    const [ano, mes, dia] = texto.split('-').map(Number);
    return new Date(ano, mes - 1, dia, 12);
}
// Dia 31 repetido em um mês mais curto cai no último dia desse mês
function somarMeses(data, quantidade) {
    const ultimoDia = new Date(data.getFullYear(), data.getMonth() + quantidade + 1, 0).getDate();
    return new Date(data.getFullYear(), data.getMonth() + quantidade, Math.min(data.getDate(), ultimoDia), 12);
}

// ---------- Valores ----------
function dinheiro(valor) {
    const texto = Math.abs(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${valor <= -0.005 ? '-' : ''}R$ ${texto}`;
}
function valorCompacto(valor) {
    if (valor >= 1e6) return `${(valor / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
    if (valor >= 1e4) return `${(valor / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
    return Math.round(valor).toLocaleString('pt-BR');
}
// Aceita 1234,56, 1.234,56 e 1234.56. Devolve NaN quando não é um número.
function lerValor(texto) {
    let limpo = String(texto).replace(/[R$\s]/g, '');
    if (limpo.includes(',')) limpo = limpo.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(limpo)) limpo = limpo.replace(/\./g, '');
    return /^-?\d+(\.\d+)?$/.test(limpo) ? Math.round(parseFloat(limpo) * 100) / 100 : NaN;
}
function valorParaCampo(valor) {
    return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
}

// ---------- Cálculos ----------
function somar(itens, tipo) {
    return itens.reduce((total, item) => (!tipo || item.tipo === tipo ? total + item.valor : total), 0);
}
function resumoDoMes(lancamentos, data) {
    const chave = chaveMes(data);
    const itens = lancamentos.filter(item => chaveMes(item.data) === chave);
    const receitas = somar(itens, 'receita');
    const despesas = somar(itens, 'despesa');
    return { data, itens, receitas, despesas, resultado: receitas - despesas };
}
function resumoDosMeses(lancamentos, ultimo, quantidade) {
    return Array.from({ length: quantidade }, (_, i) =>
        resumoDoMes(lancamentos, inicioDoMes(ultimo, i - quantidade + 1)));
}
// Saldo inicial mais tudo o que entrou e saiu até o fim do mês
function saldoAteOMes(lancamentos, data) {
    const limite = inicioDoMes(data, 1);
    return lancamentos.reduce((saldo, item) => {
        if (!(new Date(item.data) < limite)) return saldo;
        return saldo + (item.tipo === 'receita' ? item.valor : -item.valor);
    }, obterSaldoInicial());
}
function totaisPorCategoria(itens) {
    const totais = new Map();
    itens.filter(item => item.tipo === 'despesa').forEach(item => {
        const nome = String(item.categoria || 'Outros');
        totais.set(nome, (totais.get(nome) || 0) + item.valor);
    });
    return totais;
}
// Prepara as fatias do gráfico: a primeira categoria criada pela pessoa tem cor
// própria e as demais entram em "Outros".
function agruparCategorias(itens) {
    const totais = totaisPorCategoria(itens);
    const fixas = CORES_CATEGORIAS.map(cor => cor.nome);
    const grupos = CORES_CATEGORIAS
        .filter(cor => totais.get(cor.nome) > 0)
        .map(cor => ({ ...cor, valor: totais.get(cor.nome) }));

    const ehCriada = nome => !fixas.includes(nome) && nome !== 'Outros';
    const primeira = obterCategorias().find(ehCriada);
    let outros = totais.get('Outros') || 0;
    let reunidas = 0;
    [...totais.keys()].filter(ehCriada).forEach(nome => {
        if (nome === primeira) grupos.push({ nome, ...COR_PRIMEIRA_CRIADA, valor: totais.get(nome) });
        else { outros += totais.get(nome); reunidas += 1; }
    });
    if (outros > 0) {
        grupos.push({ nome: reunidas ? 'Outros e demais' : 'Outros', ...COR_OUTROS, valor: outros });
    }
    return grupos;
}

// ---------- Dados de exemplo ----------
function criarExemplos() {
    const hoje = new Date();
    const modelo = [
        [5, 'receita', 'Salário', 'Salário', 2850, 0],
        [18, 'receita', 'Site para cliente', 'Freelance', 600, 220],
        [6, 'despesa', 'Aluguel', 'Moradia', 780, 0],
        [8, 'despesa', 'Mercado do mês', 'Alimentação', 465, 90],
        [9, 'despesa', 'Internet', 'Serviços', 99.9, 0],
        [10, 'despesa', 'Conta de luz', 'Moradia', 142, 45],
        [11, 'despesa', 'Curso de inglês', 'Educação', 160, 0],
        [12, 'despesa', 'Passagens de ônibus', 'Transporte', 118, 30],
        [14, 'despesa', 'Farmácia', 'Saúde', 64, 50],
        [15, 'despesa', 'Lanche com os amigos', 'Lazer', 72, 60],
        [20, 'despesa', 'Feira', 'Alimentação', 95, 35]
    ];
    const lista = [];
    for (let atras = 5; atras >= 0; atras -= 1) {
        const mes = inicioDoMes(hoje, -atras);
        const ultimoDia = atras === 0 ? hoje.getDate() : 31;
        modelo.forEach(([dia, tipo, descricao, categoria, base, variacao], i) => {
            if (tipo === 'receita' && variacao && (atras === 4 || atras === 2)) return;
            const oscilacao = Math.sin((mes.getMonth() + 1) * (i + 2)) * variacao;
            lista.push({
                id: `exemplo-${atras}-${i}`, tipo, descricao, categoria, exemplo: true,
                valor: Math.round((base + oscilacao) * 100) / 100,
                data: new Date(mes.getFullYear(), mes.getMonth(), Math.min(dia, ultimoDia), 12).toISOString()
            });
        });
    }
    return lista;
}
function carregarExemplos() {
    salvarLancamentos([...criarExemplos(), ...obterLancamentos()]);
    if (!Object.keys(obterLimites()).length) {
        gravarJSON('limites', { 'Alimentação': 600, 'Lazer': 150, 'Transporte': 120 });
        gravarJSON('limitesDeExemplo', true);
    }
}
function apagarExemplos() {
    salvarLancamentos(obterLancamentos().filter(item => !item.exemplo));
    if (lerJSON('limitesDeExemplo', false)) gravarJSON('limites', {});
    localStorage.removeItem(getStorageKey('limitesDeExemplo'));
}

// ---------- Sessão e menu ----------
function emDemonstracao() {
    return usuarioAtual() === ID_DEMONSTRACAO;
}
function prepararSessao() {
    const pediuDemonstracao = new URLSearchParams(location.search).has('demo');
    if (pediuDemonstracao && !localStorage.getItem('token')) {
        localStorage.setItem('usuarioId', ID_DEMONSTRACAO);
        localStorage.setItem('usuarioNome', 'Visitante');
        localStorage.setItem('usuarioEmail', 'Conta de demonstração');
        if (!obterLancamentos().length) {
            carregarExemplos();
            if (!obterSaldoInicial()) salvarSaldoInicial(500);
        }
    }
    if (!localStorage.getItem('usuarioId')) {
        location.replace('telaLogin.html');
        return false;
    }
    return true;
}
function mostrarUsuario() {
    const nome = localStorage.getItem('usuarioNome') || 'Usuário';
    const avatar = document.getElementById('avatarUsuario');
    const foto = localStorage.getItem(getStorageKey('fotoPerfil'));
    document.getElementById('nomeUsuarioSidebar').textContent = nome;
    if (foto && foto.startsWith('data:image/')) {
        const imagem = new Image();
        imagem.src = foto;
        imagem.alt = '';
        avatar.replaceChildren(imagem);
    } else {
        const partes = nome.trim().split(/\s+/);
        avatar.textContent = (partes.length > 1 ? partes[0][0] + partes[1][0] : nome.slice(0, 2)).toUpperCase();
    }
}
async function conferirSessao() {
    if (emDemonstracao()) return;
    try {
        const resposta = await fetch('/api/usuarios/me', {
            headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
        });
        if (resposta.status === 401 || resposta.status === 403) {
            encerrarSessao();
            return;
        }
        if (!resposta.ok) return;
        const usuario = await resposta.json();
        if (usuario.nome) {
            localStorage.setItem('usuarioNome', usuario.nome);
            mostrarUsuario();
        }
    } catch (erro) {
        console.error('Não foi possível conferir a sessão:', erro);
    }
}
// Devolve false quando a pessoa não está logada e foi levada para o login
function iniciarPagina(aoMudarTema, aoMudarDados = aoMudarTema) {
    if (!prepararSessao()) return false;
    mostrarUsuario();
    conferirSessao();
    iniciarSincronizacao(aoMudarDados);
    document.getElementById('btnLogout').addEventListener('click', encerrarSessao);
    document.getElementById('btnTema').addEventListener('click', () => {
        alternarTema();
        aoMudarTema();
    });
    return true;
}

// ---------- Interface ----------
// Cria elementos sem montar HTML com texto digitado pela pessoa
function criar(tag, propriedades = {}, ...filhos) {
    const elemento = document.createElement(tag);
    Object.entries(propriedades).forEach(([nome, valor]) => {
        if (nome === 'class') elemento.className = valor;
        else if (nome === 'style') elemento.style.cssText = valor;
        else if (nome.startsWith('on')) elemento.addEventListener(nome.slice(2), valor);
        else if (valor !== undefined && valor !== false) elemento.setAttribute(nome, valor === true ? '' : valor);
    });
    elemento.append(...filhos.filter(filho => filho !== null && filho !== undefined));
    return elemento;
}
function icone(nome) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icone');
    svg.setAttribute('aria-hidden', 'true');
    const uso = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    uso.setAttribute('href', `icones.svg#${nome}`);
    svg.append(uso);
    return svg;
}
function mostrarAviso(mensagem, acao) {
    document.querySelector('.aviso')?.remove();
    const aviso = criar('div', { class: 'aviso', role: 'status' }, criar('span', {}, mensagem));
    if (acao) {
        aviso.append(criar('button', { type: 'button', onclick: () => { aviso.remove(); acao.executar(); } }, acao.rotulo));
    }
    document.body.append(aviso);
    setTimeout(() => aviso.remove(), acao ? 7000 : 3500);
}
