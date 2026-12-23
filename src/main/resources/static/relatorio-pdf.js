// ==========================================
// RELATÓRIO MENSAL EM PDF
// Usa as funções de finance.js e o mês escolhido em dashboard.js para ler os lançamentos deste navegador.
// ==========================================
(function () {
    const TINTA = '#111827';
    const TINTA_SUAVE = '#5b6474';
    const LINHA = '#dfe3ea';
    const FUNDO_SUAVE = '#f5f7fa';
    const RECEITA = '#0f9f7f';
    const DESPESA = '#e4572e';
    const CABECALHO = '#0f172a';

    const LARGURA = 210;
    const ALTURA = 297;
    const MARGEM = 16;
    const UTIL = LARGURA - MARGEM * 2;
    const LIMITE_INFERIOR = ALTURA - 20;

    // As fontes padrão do PDF só têm caracteres latinos; emojis são retirados.
    const limpar = texto => String(texto ?? '')
        .replace(/[\u2013\u2014]/g, '-')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/[^\u0020-\u007e\u00a1-\u00ff]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    function carregarBiblioteca() {
        if (window.jspdf) return Promise.resolve();
        return new Promise((resolver, rejeitar) => {
            const script = document.createElement('script');
            script.src = 'vendor/jspdf.umd.min.js';
            script.onload = resolver;
            script.onerror = () => {
                script.remove();
                rejeitar(new Error('Não foi possível carregar o gerador de PDF.'));
            };
            document.head.appendChild(script);
        });
    }

    function carregarLogo() {
        return new Promise(resolver => {
            const imagem = new Image();
            imagem.onload = () => {
                const tela = document.createElement('canvas');
                tela.width = tela.height = 160;
                tela.getContext('2d').drawImage(imagem, 0, 0, 160, 160);
                resolver(tela.toDataURL('image/png'));
            };
            imagem.onerror = () => resolver(null);
            imagem.src = 'logo.png';
        });
    }

    function criarRelatorio({ lancamentos, periodo, nome, logo }) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
        const mes = resumoDoMes(lancamentos, periodo);
        const anterior = resumoDoMes(lancamentos, inicioDoMes(periodo, -1));
        const itens = [...mes.itens].sort((a, b) => new Date(b.data) - new Date(a.data));
        const saldo = saldoAteOMes(lancamentos, periodo);
        const grupos = agruparCategorias(itens);
        const mesExtenso = nomeDoMes(periodo);

        const texto = (conteudo, x, y, { tamanho = 9, cor = TINTA, negrito = false, alinhar = 'left' } = {}) => {
            doc.setFont('helvetica', negrito ? 'bold' : 'normal');
            doc.setFontSize(tamanho);
            doc.setTextColor(cor);
            doc.text(conteudo, x, y, { align: alinhar });
        };
        const caber = (conteudo, largura, tamanho, negrito = false) => {
            doc.setFont('helvetica', negrito ? 'bold' : 'normal');
            doc.setFontSize(tamanho);
            if (doc.getTextWidth(conteudo) <= largura) return conteudo;
            let curto = conteudo;
            while (curto.length > 1 && doc.getTextWidth(`${curto}...`) > largura) curto = curto.slice(0, -1);
            return `${curto.trim()}...`;
        };

        doc.setProperties({ title: `Relatório financeiro - ${mesExtenso}`, creator: 'FinanceControl' });

        // ---------- Cabeçalho ----------
        doc.setFillColor(CABECALHO);
        doc.rect(0, 0, LARGURA, 42, 'F');
        let inicioMarca = MARGEM;
        if (logo) {
            doc.addImage(logo, 'PNG', MARGEM, 11, 9, 9);
            inicioMarca += 12;
        }
        texto('FinanceControl', inicioMarca, 17.5, { tamanho: 12, cor: '#ffffff', negrito: true });
        texto(`Relatório de ${mesExtenso.toLowerCase()}`, MARGEM, 32, { tamanho: 17, cor: '#ffffff', negrito: true });
        texto(caber(nome, 70, 9), LARGURA - MARGEM, 15, { cor: '#cbd5e1', alinhar: 'right' });
        texto(`Gerado em ${new Date().toLocaleDateString('pt-BR')}`, LARGURA - MARGEM, 20, { tamanho: 8, cor: '#94a3b8', alinhar: 'right' });

        // ---------- Resumo ----------
        let y = 52;
        const espaco = 4;
        const larguraCartao = (UTIL - espaco * 3) / 4;
        [
            ['Receitas', dinheiro(mes.receitas)],
            ['Despesas', dinheiro(mes.despesas)],
            ['Resultado do mês', dinheiro(mes.resultado), mes.resultado < 0 ? '#c02626' : TINTA],
            ['Saldo no fim do mês', dinheiro(saldo), saldo < 0 ? '#c02626' : TINTA]
        ].forEach(([rotulo, valor, cor = TINTA], indice) => {
            const x = MARGEM + indice * (larguraCartao + espaco);
            doc.setFillColor(FUNDO_SUAVE);
            doc.roundedRect(x, y, larguraCartao, 21, 2, 2, 'F');
            texto(rotulo, x + 4, y + 7.5, { tamanho: 8, cor: TINTA_SUAVE });
            let tamanho = 12.5;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(tamanho);
            while (tamanho > 8 && doc.getTextWidth(valor) > larguraCartao - 8) doc.setFontSize(tamanho -= 0.5);
            texto(caber(valor, larguraCartao - 8, tamanho, true), x + 4, y + 15.5, { tamanho, cor, negrito: true });
        });

        y += 29;
        let comparacao = `${itens.length} ${itens.length === 1 ? 'lançamento' : 'lançamentos'} no mês.`;
        if (anterior.despesas > 0) {
            const diferenca = mes.despesas - anterior.despesas;
            const nomeAnterior = nomeDoMes(anterior.data, false).toLowerCase();
            comparacao += Math.abs(diferenca) < 0.005
                ? ` As despesas foram iguais às de ${nomeAnterior}.`
                : ` Você gastou ${dinheiro(Math.abs(diferenca))} a ${diferenca > 0 ? 'mais' : 'menos'} do que em ${nomeAnterior}.`;
        }
        texto(comparacao, MARGEM, y, { tamanho: 9.5, cor: TINTA_SUAVE });

        // ---------- Gráfico por categoria ----------
        y += 11;
        texto('Despesas por categoria', MARGEM, y, { tamanho: 12, negrito: true });
        if (grupos.length) {
            blocoCategorias();
            y += 76;
        } else {
            texto('Nenhuma despesa neste mês.', MARGEM, y + 8, { tamanho: 9.5, cor: TINTA_SUAVE });
            y += 20;
        }

        function blocoCategorias() {
            const total = mes.despesas;
            const centroX = MARGEM + 27;
            const centroY = y + 34;
            desenharRosca(doc, grupos, total, centroX, centroY, 25, 16);
            texto('Total', centroX, centroY - 2, { tamanho: 8, cor: TINTA_SUAVE, alinhar: 'center' });
            let tamanhoTotal = 10.5;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(tamanhoTotal);
            while (tamanhoTotal > 6 && doc.getTextWidth(dinheiro(total)) > 27) doc.setFontSize(tamanhoTotal -= 0.5);
            texto(dinheiro(total), centroX, centroY + 3.5, { tamanho: tamanhoTotal, negrito: true, alinhar: 'center' });

            const legendaX = MARGEM + 66;
            const alturaLinha = 6.6;
            let legendaY = centroY - (grupos.length * alturaLinha) / 2 + 4.4;
            grupos.forEach((grupo, indice) => {
                doc.setFillColor(grupo.claro);
                doc.roundedRect(legendaX, legendaY - 2.6, 3, 3, 0.7, 0.7, 'F');
                texto(caber(limpar(grupo.nome) || 'Outros', 50, 9.5), legendaX + 6, legendaY, { tamanho: 9.5 });
                texto(dinheiro(grupo.valor), LARGURA - MARGEM - 18, legendaY, { tamanho: 9.5, negrito: true, alinhar: 'right' });
                texto(`${(grupo.valor / total * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`,
                    LARGURA - MARGEM, legendaY, { tamanho: 9.5, cor: TINTA_SUAVE, alinhar: 'right' });
                if (indice < grupos.length - 1) {
                    doc.setDrawColor(LINHA);
                    doc.setLineWidth(0.15);
                    doc.line(legendaX, legendaY + 2.3, LARGURA - MARGEM, legendaY + 2.3);
                }
                legendaY += alturaLinha;
            });
        }

        // ---------- Últimos seis meses ----------
        texto('Receitas e despesas em seis meses', MARGEM, y, { tamanho: 12, negrito: true });
        [['Receitas', RECEITA, 42], ['Despesas', DESPESA, 18]].forEach(([rotulo, cor, recuo]) => {
            doc.setFillColor(cor);
            doc.roundedRect(LARGURA - MARGEM - recuo - 4, y - 2.8, 3, 3, 0.7, 0.7, 'F');
            texto(rotulo, LARGURA - MARGEM - recuo + 1, y, { tamanho: 8.5, cor: TINTA_SUAVE });
        });
        const meses = resumoDosMeses(lancamentos, periodo, 6);
        const base = y + 43;
        const alturaMaxima = 31;
        const maximo = Math.max(...meses.flatMap(m => [m.receitas, m.despesas]));
        const faixa = UTIL / 6;
        meses.forEach((m, indice) => {
            const centro = MARGEM + faixa * (indice + 0.5);
            const atual = indice === 5;
            [[m.receitas, RECEITA, -10.5], [m.despesas, DESPESA, 0.5]].forEach(([valor, cor, recuo]) => {
                if (!(valor > 0)) return;
                const altura = Math.max(valor / maximo * alturaMaxima, 0.4);
                desenharColuna(doc, centro + recuo, base, 10, altura, cor);
                texto(valorCompacto(valor), centro + recuo + 5, base - altura - 1.6,
                    { tamanho: 7.5, negrito: atual, cor: atual ? TINTA : TINTA_SUAVE, alinhar: 'center' });
            });
            texto(mesCurto(m.data), centro, base + 5,
                { tamanho: 8.5, negrito: atual, cor: atual ? TINTA : TINTA_SUAVE, alinhar: 'center' });
        });
        doc.setDrawColor('#b8c0cc');
        doc.setLineWidth(0.25);
        doc.line(MARGEM, base, LARGURA - MARGEM, base);

        // ---------- Lançamentos ----------
        const colunas = { data: MARGEM + 3, descricao: MARGEM + 27, categoria: MARGEM + 108, valor: LARGURA - MARGEM - 3 };
        const cabecalhoTabela = () => {
            doc.setFillColor(CABECALHO);
            doc.roundedRect(MARGEM, y, UTIL, 8, 1.2, 1.2, 'F');
            const estilo = { tamanho: 8.5, cor: '#ffffff', negrito: true };
            texto('Data', colunas.data, y + 5.3, estilo);
            texto('Descrição', colunas.descricao, y + 5.3, estilo);
            texto('Categoria', colunas.categoria, y + 5.3, estilo);
            texto('Valor', colunas.valor, y + 5.3, { ...estilo, alinhar: 'right' });
            y += 8;
        };
        const novaPagina = () => { doc.addPage(); y = MARGEM; };

        y = base + 18;
        if (y + 30 > LIMITE_INFERIOR) { novaPagina(); y += 4; }
        texto('Lançamentos do mês', MARGEM, y, { tamanho: 12, negrito: true });
        y += 4;
        cabecalhoTabela();

        itens.forEach((item, indice) => {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            const linhas = doc.splitTextToSize(limpar(item.descricao) || 'Sem descrição', 76).slice(0, 3);
            const altura = 3.6 + linhas.length * 4;
            if (y + altura > LIMITE_INFERIOR) { novaPagina(); cabecalhoTabela(); }
            if (indice % 2 === 1) {
                doc.setFillColor(FUNDO_SUAVE);
                doc.rect(MARGEM, y, UTIL, altura, 'F');
            }
            const linhaTexto = y + 5;
            texto(new Date(item.data).toLocaleDateString('pt-BR'), colunas.data, linhaTexto, { cor: TINTA_SUAVE });
            texto(linhas, colunas.descricao, linhaTexto);
            texto(caber(limpar(item.categoria) || 'Outros', 36, 9), colunas.categoria, linhaTexto, { cor: TINTA_SUAVE });
            texto(`${item.tipo === 'receita' ? '+' : '-'} ${dinheiro(item.valor)}`, colunas.valor, linhaTexto, { alinhar: 'right', cor: item.tipo === 'receita' ? '#047857' : TINTA });
            y += altura;
        });

        if (y + 10 > LIMITE_INFERIOR) { novaPagina(); cabecalhoTabela(); }
        doc.setDrawColor(TINTA);
        doc.setLineWidth(0.4);
        doc.line(MARGEM, y, LARGURA - MARGEM, y);
        texto('Resultado do mês', colunas.data, y + 6.2, { tamanho: 10, negrito: true });
        texto(dinheiro(mes.resultado), colunas.valor, y + 6.2, { tamanho: 10, negrito: true, alinhar: 'right' });

        // ---------- Rodapé ----------
        const paginas = doc.getNumberOfPages();
        for (let pagina = 1; pagina <= paginas; pagina += 1) {
            doc.setPage(pagina);
            texto(`FinanceControl, ${mesExtenso.toLowerCase()}`, MARGEM, ALTURA - 10, { tamanho: 8, cor: TINTA_SUAVE });
            texto(`Página ${pagina} de ${paginas}`, LARGURA - MARGEM, ALTURA - 10, { tamanho: 8, cor: TINTA_SUAVE, alinhar: 'right' });
        }
        return doc;
    }

    function desenharRosca(doc, grupos, total, cx, cy, externo, interno) {
        let inicio = -Math.PI / 2;
        const ponto = (raio, angulo) => [cx + raio * Math.cos(angulo), cy + raio * Math.sin(angulo)];
        const arco = (raio, de, ate) => {
            const passos = Math.max(1, Math.ceil(Math.abs(ate - de) / (Math.PI / 4)));
            const passo = (ate - de) / passos;
            const k = 4 / 3 * Math.tan(passo / 4) * raio;
            for (let i = 0; i < passos; i += 1) {
                const a = de + passo * i;
                const b = a + passo;
                const [x1, y1] = ponto(raio, a);
                const [x2, y2] = ponto(raio, b);
                doc.curveTo(x1 - k * Math.sin(a), y1 + k * Math.cos(a), x2 + k * Math.sin(b), y2 - k * Math.cos(b), x2, y2);
            }
        };
        const cortes = [];
        grupos.forEach(grupo => {
            const fim = inicio + grupo.valor / total * Math.PI * 2;
            doc.setFillColor(grupo.claro);
            doc.moveTo(...ponto(externo, inicio));
            arco(externo, inicio, fim);
            doc.lineTo(...ponto(interno, fim));
            arco(interno, fim, inicio);
            doc.close();
            doc.fill();
            cortes.push(inicio);
            inicio = fim;
        });
        // Separação branca entre as fatias
        if (grupos.length > 1) {
            doc.setDrawColor('#ffffff');
            doc.setLineWidth(0.6);
            cortes.forEach(angulo => doc.line(...ponto(interno - 0.3, angulo), ...ponto(externo + 0.3, angulo)));
        }
    }

    // Coluna com o topo arredondado e a base reta
    function desenharColuna(doc, x, base, largura, altura, cor) {
        const raio = Math.min(1.4, altura);
        const topo = base - altura;
        const k = raio * 0.4477;
        doc.setFillColor(cor);
        doc.moveTo(x, base);
        doc.lineTo(x, topo + raio);
        doc.curveTo(x, topo + k, x + k, topo, x + raio, topo);
        doc.lineTo(x + largura - raio, topo);
        doc.curveTo(x + largura - k, topo, x + largura, topo + k, x + largura, topo + raio);
        doc.lineTo(x + largura, base);
        doc.close();
        doc.fill();
    }

    async function exportarPDF() {
        const botao = document.getElementById('btnExportarPDF');
        const periodo = new Date(periodoSelecionado);
        const lancamentos = obterLancamentos();
        if (somar(resumoDoMes(lancamentos, periodo).itens) <= 0) {
            mostrarAviso('Não há lançamentos neste mês para gerar o relatório.');
            return;
        }

        const legenda = botao.querySelector('span');
        const rotulo = legenda.textContent;
        botao.disabled = true;
        legenda.textContent = 'Gerando PDF...';
        try {
            await carregarBiblioteca();
            const doc = criarRelatorio({
                lancamentos,
                periodo,
                nome: limpar(localStorage.getItem('usuarioNome')),
                logo: await carregarLogo()
            });
            doc.save(`relatorio-financecontrol-${chaveMes(periodo)}.pdf`);
        } catch (erro) {
            console.error('Erro ao gerar o PDF:', erro);
            mostrarAviso('Não foi possível gerar o PDF. Tente novamente.');
        } finally {
            botao.disabled = false;
            legenda.textContent = rotulo;
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('btnExportarPDF')?.addEventListener('click', exportarPDF);
    });
})();
