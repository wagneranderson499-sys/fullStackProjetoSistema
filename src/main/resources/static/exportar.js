// ==========================================
// EXPORTAR O MÊS: PDF, EXCEL, WORD E IMAGEM
// ==========================================
(function () {
    const $ = id => document.getElementById(id);
    let imagemPronta = null;

    function dadosDoMes() {
        const lancamentos = obterLancamentos();
        const { itens, receitas, despesas } = resumoDoMes(lancamentos, periodoSelecionado);
        const totais = totaisPorCategoria(itens);
        return {
            mes: nomeDoMes(periodoSelecionado).toLowerCase(),
            receitas,
            despesas,
            saldo: saldoAteOMes(lancamentos, periodoSelecionado),
            categorias: [...totais].filter(([, valor]) => valor > 0).sort((a, b) => b[1] - a[1])
                .map(([nome, valor]) => ({ nome, valor })),
            grupos: agruparCategorias(itens).sort((a, b) => b.valor - a.valor)
                .map(grupo => ({ nome: grupo.nome, valor: grupo.valor, cor: grupo.claro })),
            limites: Object.entries(obterLimites()).filter(([, limite]) => limite > 0)
                .map(([nome, limite]) => ({ nome, limite, gasto: totais.get(nome) || 0 })),
            itens: [...itens].sort((a, b) => new Date(a.data) - new Date(b.data)).map(item => ({
                data: new Date(item.data), receita: item.tipo === 'receita',
                descricao: item.descricao, categoria: item.categoria, valor: item.valor
            }))
        };
    }
    const nomeDoArquivo = extensao => `financecontrol-${chaveMes(periodoSelecionado)}.${extensao}`;

    function baixar(conteudo, nome) {
        const url = URL.createObjectURL(conteudo);
        const link = criar('a', { href: url, download: nome });
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    function exportarOffice(montar, extensao, tipo) {
        $('janelaExportar').close();
        try {
            baixar(new Blob([montar(dadosDoMes())], {
                type: `application/vnd.openxmlformats-officedocument.${tipo}`
            }), nomeDoArquivo(extensao));
        } catch (erro) {
            console.error('Erro ao exportar:', erro);
            mostrarAviso('Não foi possível gerar o arquivo. Tente novamente.');
        }
    }

    // ---------- Imagem ----------
    function desenhar(tela, formas) {
        tela.width = TAMANHO_IMAGEM.largura;
        tela.height = TAMANHO_IMAGEM.altura;
        const c = tela.getContext('2d');
        formas.forEach(forma => {
            c.fillStyle = c.strokeStyle = forma.cor;
            if (forma.tipo === 'caixa') {
                c.beginPath();
                const raio = Math.min(forma.raio, forma.largura / 2, forma.altura / 2);
                c.moveTo(forma.x + raio, forma.y);
                c.arcTo(forma.x + forma.largura, forma.y, forma.x + forma.largura, forma.y + forma.altura, raio);
                c.arcTo(forma.x + forma.largura, forma.y + forma.altura, forma.x, forma.y + forma.altura, raio);
                c.arcTo(forma.x, forma.y + forma.altura, forma.x, forma.y, raio);
                c.arcTo(forma.x, forma.y, forma.x + forma.largura, forma.y, raio);
                c.fill();
            } else if (forma.tipo === 'arco') {
                c.beginPath();
                c.lineWidth = forma.espessura;
                c.arc(forma.x, forma.y, forma.raio, (forma.inicio - 0.25) * 2 * Math.PI, (forma.fim - 0.25) * 2 * Math.PI);
                c.stroke();
            } else {
                c.font = `${forma.negrito ? 700 : 500} ${forma.tamanho}px Inter, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
                c.textAlign = { inicio: 'left', meio: 'center', fim: 'right' }[forma.lado];
                c.fillText(forma.conteudo, forma.x, forma.y);
            }
        });
    }
    async function atualizarImagem() {
        const tela = $('telaImagem');
        imagemPronta = null;
        await document.fonts?.ready;
        desenhar(tela, descreverImagem({ ...dadosDoMes(), esconderValores: $('esconderValores').checked }));
        // Fica pronta antes do toque: o iPhone só abre o compartilhamento logo depois dele
        imagemPronta = await new Promise(resolver => tela.toBlob(resolver, 'image/png'));
    }
    async function enviarImagem() {
        if (!imagemPronta) return;
        const arquivo = new File([imagemPronta], nomeDoArquivo('png'), { type: 'image/png' });
        const celular = matchMedia('(pointer: coarse)').matches;
        if (celular && navigator.canShare?.({ files: [arquivo] })) {
            try {
                await navigator.share({ files: [arquivo] });
                $('janelaImagem').close();
                return;
            } catch (erro) {
                // Fechou o compartilhamento sem escolher nada
                if (erro.name === 'AbortError') return;
                console.error('Erro ao compartilhar:', erro);
            }
        }
        baixar(imagemPronta, arquivo.name);
        $('janelaImagem').close();
    }

    document.addEventListener('DOMContentLoaded', () => {
        $('btnExportar').addEventListener('click', () => $('janelaExportar').showModal());
        $('exportarPDF').addEventListener('click', () => { $('janelaExportar').close(); $('btnExportarPDF').click(); });
        $('exportarExcel').addEventListener('click', () => exportarOffice(criarPlanilha, 'xlsx', 'spreadsheetml.sheet'));
        $('exportarWord').addEventListener('click', () => exportarOffice(criarDocumento, 'docx', 'wordprocessingml.document'));
        $('exportarImagem').addEventListener('click', () => {
            $('janelaExportar').close();
            $('janelaImagem').showModal();
            atualizarImagem();
        });
        $('esconderValores').addEventListener('change', atualizarImagem);
        $('btnEnviarImagem').addEventListener('click', enviarImagem);
        if (matchMedia('(pointer: coarse)').matches && navigator.canShare) $('btnEnviarImagem').textContent = 'Compartilhar';
    });
}());
