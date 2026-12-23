// ==========================================
// GRÁFICOS (Chart.js) USADOS NO PAINEL E NOS RELATÓRIOS
// ==========================================
const graficosAtivos = {};

function coresDoTema() {
    const estilo = getComputedStyle(document.documentElement);
    const ler = nome => estilo.getPropertyValue(nome).trim();
    return {
        claro: document.documentElement.classList.contains('light-mode'),
        fundo: ler('--cartao'), texto: ler('--texto'), suave: ler('--texto-suave'), linha: ler('--linha'),
        receita: ler('--receita'), despesa: ler('--despesa'), marca: ler('--marca')
    };
}
function desenhar(id, configuracao) {
    graficosAtivos[id]?.destroy();
    graficosAtivos[id] = new Chart(document.getElementById(id), configuracao);
}
function opcoesBase(cores) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 350 },
        font: { family: 'Inter, sans-serif' },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: cores.claro ? '#0f172a' : '#1e293b',
                titleColor: '#ffffff', bodyColor: '#e2e8f0',
                padding: 10, cornerRadius: 8, boxPadding: 5, usePointStyle: true
            }
        }
    };
}
function eixos(cores, formato = valorCompacto) {
    const fonte = { family: 'Inter, sans-serif', size: 11 };
    return {
        x: { grid: { display: false }, border: { color: cores.linha }, ticks: { color: cores.suave, font: fonte } },
        y: {
            beginAtZero: true, grid: { color: cores.linha }, border: { display: false },
            ticks: { color: cores.suave, font: fonte, maxTicksLimit: 5, callback: valor => (valor < 0 ? `-${formato(-valor)}` : formato(valor)) }
        }
    };
}

function graficoReceitasDespesas(id, meses) {
    const cores = coresDoTema();
    const base = opcoesBase(cores);
    const serie = (label, campo, cor) => ({
        label, data: meses.map(mes => mes[campo]), backgroundColor: cor,
        borderRadius: { topLeft: 4, topRight: 4 }, maxBarThickness: 26, categoryPercentage: 0.45, barPercentage: 0.94
    });
    base.interaction = { mode: 'index', intersect: false };
    base.plugins.tooltip.callbacks = {
        label: item => ` ${item.dataset.label}: ${dinheiro(item.raw)}`,
        footer: itens => `Resultado: ${dinheiro(meses[itens[0].dataIndex].resultado)}`
    };
    const escalas = eixos(cores);
    // Sem movimento, a escala precisa de um valor de referência
    if (!meses.some(mes => mes.receitas || mes.despesas)) escalas.y.max = 1000;
    desenhar(id, {
        type: 'bar',
        data: {
            labels: meses.map(mes => mesCurto(mes.data)),
            datasets: [serie('Receitas', 'receitas', cores.receita), serie('Despesas', 'despesas', cores.despesa)]
        },
        options: { ...base, scales: escalas }
    });
}

function graficoCategorias(id, grupos) {
    const cores = coresDoTema();
    const base = opcoesBase(cores);
    const total = grupos.reduce((soma, grupo) => soma + grupo.valor, 0);
    base.plugins.tooltip.callbacks = {
        label: item => ` ${dinheiro(item.raw)} (${(item.raw / total * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)`
    };
    desenhar(id, {
        type: 'doughnut',
        data: {
            labels: grupos.map(grupo => grupo.nome),
            datasets: [{
                data: grupos.map(grupo => grupo.valor),
                backgroundColor: grupos.map(grupo => (cores.claro ? grupo.claro : grupo.escuro)),
                borderColor: cores.fundo, borderWidth: grupos.length > 1 ? 2 : 0, hoverOffset: 4
            }]
        },
        options: { ...base, cutout: '68%' }
    });
}

function graficoSaldo(id, pontos) {
    const cores = coresDoTema();
    const base = opcoesBase(cores);
    base.interaction = { mode: 'index', intersect: false };
    base.plugins.tooltip.callbacks = { label: item => ` Saldo: ${dinheiro(item.raw)}` };
    desenhar(id, {
        type: 'line',
        data: {
            labels: pontos.map(ponto => mesCurto(ponto.data)),
            datasets: [{
                data: pontos.map(ponto => ponto.saldo), borderColor: cores.marca, borderWidth: 2,
                backgroundColor: `${cores.marca}1a`, fill: 'origin', tension: 0,
                pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: cores.marca,
                pointBorderColor: cores.fundo, pointBorderWidth: 2
            }]
        },
        options: { ...base, scales: eixos(cores) }
    });
}
