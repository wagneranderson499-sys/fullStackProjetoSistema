// ==========================================
// DOCUMENTO DO MÊS EM WORD (.docx)
// O aplicativo usa o mesmo código em Services/documento.js, então uma mudança aqui
// precisa ir para lá também.
// ==========================================
(function () {
    const { juntarEmZip, escaparXml } = window.arquivoOffice;

    /**
     * Recebe os mesmos dados de criarPlanilha e devolve os bytes de um .docx.
     * Medidas em vigésimos de ponto: a folha A4 com margens tem 9638 de largura.
     */
    function criarDocumento({ mes, receitas, despesas, saldo, categorias, limites, itens }) {
        const LARGURA = 9638;
        const VERDE = '0B7A61';
        const LARANJA = 'C2410C';
        const reais = valor => {
            const [inteiro, centavos] = Math.abs(valor).toFixed(2).split('.');
            return `${valor <= -0.005 ? '-' : ''}R$ ${inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${centavos}`;
        };
        const dois = numero => String(numero).padStart(2, '0');
        const dia = data => `${dois(data.getDate())}/${dois(data.getMonth() + 1)}/${data.getFullYear()}`;

        const paragrafo = (texto, { cor = '111827', tamanho = 21, negrito, lado = 'left', antes = 0, depois = 0, titulo } = {}) =>
            `<w:p><w:pPr>${titulo ? `<w:pStyle w:val="${titulo}"/>` : ''}${titulo === 'Heading1' ? '<w:keepNext/>' : ''}<w:spacing w:before="${antes}" w:after="${depois}"/><w:jc w:val="${lado}"/></w:pPr><w:r><w:rPr>${negrito ? '<w:b/>' : ''}<w:color w:val="${cor}"/><w:sz w:val="${tamanho}"/></w:rPr><w:t xml:space="preserve">${escaparXml(texto)}</w:t></w:r></w:p>`;
        const celula = (conteudo, largura, fundo) =>
            `<w:tc><w:tcPr><w:tcW w:w="${largura}" w:type="dxa"/>${fundo ? `<w:shd w:val="clear" w:color="auto" w:fill="${fundo}"/>` : ''}<w:vAlign w:val="center"/></w:tcPr>${conteudo}</w:tc>`;
        const tabela = (larguras, linhas, borda = true) =>
            `<w:tbl><w:tblPr><w:tblW w:w="${LARGURA}" w:type="dxa"/>${borda ? '<w:tblBorders><w:bottom w:val="single" w:sz="4" w:color="DFE3EA"/><w:insideH w:val="single" w:sz="4" w:color="DFE3EA"/></w:tblBorders>' : ''}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${larguras.map(largura => `<w:gridCol w:w="${largura}"/>`).join('')}</w:tblGrid>${linhas.join('')}</w:tbl>`;
        const linha = (celulas, cabecalho) =>
            `<w:tr><w:trPr><w:cantSplit/>${cabecalho ? '<w:tblHeader/>' : ''}</w:trPr>${celulas.join('')}</w:tr>`;
        // As colunas de valor ficam à direita. "cores" vale por coluna.
        const tabelaDeDados = (larguras, nomes, valores, primeiroNumero) => tabela(larguras, [
            linha(nomes.map((nome, c) => celula(paragrafo(nome, {
                cor: 'FFFFFF', negrito: true, tamanho: 20, lado: c >= primeiroNumero ? 'right' : 'left'
            }), larguras[c], '334A6B')), true),
            ...valores.map(({ textos, cor }) => linha(textos.map((texto, c) => celula(paragrafo(texto, {
                tamanho: 20, lado: c >= primeiroNumero ? 'right' : 'left', cor: c === textos.length - 1 && cor ? cor : '111827'
            }), larguras[c]))))
        ]);
        const secao = texto => paragrafo(texto, { titulo: 'Heading1', cor: '102A4C', tamanho: 27, negrito: true, antes: 340, depois: 120 });

        const quarto = LARGURA / 4;
        const quadros = [['Receitas', receitas, VERDE], ['Despesas', despesas, LARANJA],
            ['Resultado do mês', receitas - despesas], ['Saldo no fim do mês', saldo]];
        const corpo = [
            tabela([LARGURA], [linha([celula(
                paragrafo('FinanceControl', { titulo: 'Title', cor: 'FFFFFF', tamanho: 36, negrito: true, antes: 80 })
                + paragrafo(`Relatório de ${mes}`, { cor: 'CBD5E1', depois: 80 }), LARGURA, '102A4C')])], false),
            paragrafo('', { tamanho: 12 }),
            tabela([quarto, quarto, quarto, quarto].map(Math.floor), [linha(quadros.map(([nome, valor, cor]) => celula(
                paragrafo(nome, { cor: '5B6474', tamanho: 18, depois: 40 }) + paragrafo(reais(valor), { cor, tamanho: 25, negrito: true }),
                Math.floor(quarto), 'E8EEF5')))], false),
            secao('Despesas por categoria'),
            categorias.length
                ? tabelaDeDados([5038, 2500, 2100], ['Categoria', 'Valor', 'Parte do total'], categorias.map(({ nome, valor }) =>
                    ({ textos: [nome, reais(valor), `${Math.round(valor / despesas * 100)}%`] })), 1)
                : paragrafo('Nenhuma despesa neste mês.', { cor: '5B6474' })
        ];
        if (limites.length) {
            corpo.push(secao('Limites do mês'), tabelaDeDados([3338, 2100, 2100, 2100], ['Categoria', 'Limite', 'Gasto', 'Resta'],
                limites.map(({ nome, limite, gasto }) => ({
                    textos: [nome, reais(limite), reais(gasto), reais(limite - gasto)],
                    cor: limite - gasto <= -0.005 ? LARANJA : VERDE
                })), 1));
        }
        corpo.push(secao('Lançamentos'), itens.length
            ? tabelaDeDados([1500, 3938, 2200, 2000], ['Data', 'Descrição', 'Categoria', 'Valor'], itens.map(item => ({
                textos: [dia(item.data), item.descricao || 'Sem descrição', item.categoria || 'Outros', reais(item.receita ? item.valor : -item.valor)],
                cor: item.receita ? VERDE : LARANJA
            })), 3)
            : paragrafo('Nenhum lançamento neste mês.', { cor: '5B6474' }));

        const NS = 'http://schemas.openxmlformats.org';
        const MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
        return juntarEmZip({
            '[Content_Types].xml': `<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${MIME}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${MIME}.styles+xml"/></Types>`,
            '_rels/.rels': `<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
            'word/_rels/document.xml.rels': `<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
            'word/styles.xml': `<w:styles xmlns:w="${NS}/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style></w:styles>`,
            'word/document.xml': `<w:document xmlns:w="${NS}/wordprocessingml/2006/main"><w:body>${corpo.join('')}${paragrafo('', { tamanho: 4 })}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`
        });
    }

    window.criarDocumento = criarDocumento;
}());
