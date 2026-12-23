// ==========================================
// IMAGEM DO MÊS PARA COMPARTILHAR
// O aplicativo usa o mesmo código em Services/imagem.js, então uma mudança aqui
// precisa ir para lá também.
// ==========================================
(function () {
    const TAMANHO_IMAGEM = { largura: 1080, altura: 1350 };

    /**
     * Descreve a imagem do mês como uma lista de formas simples. O site desenha em
     * canvas e o aplicativo em SVG, então as duas saem iguais.
     * grupos: [{nome, valor, cor}], do maior para o menor.
     */
    function descreverImagem({ mes, receitas, despesas, saldo, grupos, esconderValores }) {
        const formas = [];
        const caixa = (x, y, largura, altura, raio, cor) => formas.push({ tipo: 'caixa', x, y, largura, altura, raio, cor });
        const texto = (conteudo, x, y, tamanho, cor, { negrito = false, lado = 'inicio' } = {}) =>
            formas.push({ tipo: 'texto', conteudo, x, y, tamanho, cor, negrito, lado });
        const reais = valor => {
            const [inteiro, centavos] = Math.abs(valor).toFixed(2).split('.');
            return `${valor <= -0.005 ? '-' : ''}R$ ${inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${centavos}`;
        };
        // Diminui a letra quando o texto é comprido demais para o espaço
        const caber = (conteudo, tamanho, espaco) => Math.min(tamanho, Math.floor(espaco / (conteudo.length * 0.58)));
        const cortar = (conteudo, limite) => (conteudo.length > limite ? `${conteudo.slice(0, limite - 1).trim()}…` : conteudo);

        const TINTA = '#102A4C';
        const SUAVE = '#5B6474';
        const uso = receitas > 0 ? despesas / receitas : null;
        const parte = valor => `${Math.round(valor * 100)}%`;

        caixa(0, 0, TAMANHO_IMAGEM.largura, TAMANHO_IMAGEM.altura, 0, TINTA);
        texto('FinanceControl', 60, 104, 44, '#FFFFFF', { negrito: true });
        texto(mes.charAt(0).toUpperCase() + mes.slice(1), 1020, 102, 32, '#CBD5E1', { lado: 'fim' });

        // Quadro de cima: valores do mês ou só a proporção
        caixa(60, 150, 960, 330, 36, '#FFFFFF');
        if (esconderValores) {
            texto('Quanto do que entrou foi gasto', 108, 226, 30, SUAVE);
            texto(uso === null ? 'Sem receitas' : parte(uso), 108, 340, uso === null ? 64 : 96, TINTA, { negrito: true });
        } else {
            [['Receitas', receitas, '#0B7A61'], ['Despesas', despesas, '#C2410C'], ['Saldo no fim do mês', saldo, TINTA]]
                .forEach(([nome, valor, cor], i) => {
                    texto(nome, 108 + i * 296, 226, 28, SUAVE);
                    texto(reais(valor), 108 + i * 296, 284, caber(reais(valor), 42, 276), cor, { negrito: true });
                });
            const resultado = receitas - despesas;
            texto(resultado <= -0.005 ? `Gastei ${reais(-resultado)} a mais do que recebi` : `Sobrou ${reais(resultado)} neste mês`,
                108, 364, 32, TINTA, { negrito: true });
        }
        if (uso !== null) {
            caixa(108, 400, 864, 22, 11, '#E2E8F0');
            if (uso > 0) caixa(108, 400, Math.max(864 * Math.min(uso, 1), 22), 22, 11, uso > 1 ? '#DC2626' : '#0F9F7F');
            if (!esconderValores) texto(`${parte(uso)} do que entrou foi gasto`, 108, 456, 24, SUAVE);
        }

        // Quadro de baixo: despesas por categoria
        caixa(60, 510, 960, 730, 36, '#FFFFFF');
        texto('Para onde foi o dinheiro', 108, 592, 38, TINTA, { negrito: true });
        if (!grupos.length) {
            texto('Nenhuma despesa neste mês', 540, 890, 34, SUAVE, { lado: 'meio' });
        } else {
            const total = grupos.reduce((soma, grupo) => soma + grupo.valor, 0);
            const LINHAS = 7;
            const mostrados = grupos.length > LINHAS
                ? [...grupos.slice(0, LINHAS - 1), {
                    nome: 'Outras', cor: '#9AA3B2',
                    valor: grupos.slice(LINHAS - 1).reduce((soma, grupo) => soma + grupo.valor, 0)
                }] : grupos;
            let inicio = 0;
            mostrados.forEach(grupo => {
                const fim = inicio + grupo.valor / total;
                formas.push({ tipo: 'arco', x: 290, y: 910, raio: 150, espessura: 66, inicio, fim, cor: grupo.cor });
                inicio = fim;
            });
            texto('Despesas', 290, esconderValores ? 920 : 892, 26, SUAVE, { lado: 'meio' });
            if (!esconderValores) texto(reais(total), 290, 936, caber(reais(total), 34, 210), TINTA, { negrito: true, lado: 'meio' });

            const PASSO = 82;
            const topo = 910 - (mostrados.length * PASSO) / 2;
            mostrados.forEach((grupo, i) => {
                const y = topo + i * PASSO;
                caixa(540, y + 22, 26, 26, 7, grupo.cor);
                texto(cortar(grupo.nome, 18), 584, y + (esconderValores ? 46 : 34), 30, TINTA, { negrito: true });
                if (!esconderValores) texto(reais(grupo.valor), 584, y + 66, 25, SUAVE);
                texto(parte(grupo.valor / total), 972, y + 46, 34, TINTA, { negrito: true, lado: 'fim' });
            });
        }
        texto('Feito com o FinanceControl', 540, 1302, 26, '#CBD5E1', { lado: 'meio' });
        return formas;
    }

    window.TAMANHO_IMAGEM = TAMANHO_IMAGEM;
    window.descreverImagem = descreverImagem;
}());
