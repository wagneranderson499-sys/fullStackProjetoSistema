// ==========================================
// PLANILHA DO MÊS EM EXCEL (.xlsx)
// Monta o arquivo sem biblioteca externa. O aplicativo usa o mesmo código em
// Services/planilha.js, então uma mudança aqui precisa ir para lá também.
// ==========================================
(function () {
    const ESTILO = {
        titulo: 1, subtitulo: 2, cabecalho: 3, cabecalhoValor: 4, texto: 5, data: 6, valor: 7,
        receita: 8, despesa: 9, secao: 10, total: 11, totalValor: 12, porcentagem: 13
    };
    const FORMATO_REAIS = '&quot;R$&quot;\\ #,##0.00;\\-&quot;R$&quot;\\ #,##0.00';

    const escaparXml = texto => String(texto ?? '')
        // O XML não aceita caracteres de controle
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    // O Excel guarda a data como o número de dias desde 30/12/1899
    const numeroDaData = data =>
        Math.round((Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()) - Date.UTC(1899, 11, 30)) / 86400000);

    function estilosDaPlanilha() {
        const fonte = (cor, tamanho = 11, negrito = false) =>
            `<font>${negrito ? '<b/>' : ''}<sz val="${tamanho}"/><color rgb="FF${cor}"/><name val="Calibri"/><family val="2"/></font>`;
        const fundo = cor => `<fill><patternFill patternType="solid"><fgColor rgb="FF${cor}"/></patternFill></fill>`;
        const celula = (fonteId, fundoId, borda, formato = 0, lado = 'left') =>
            `<xf numFmtId="${formato}" fontId="${fonteId}" fillId="${fundoId}" borderId="${borda}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${lado}" vertical="center" indent="1"/></xf>`;
        const lados = '<left/><right/><top/>';
        return `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
    <numFmts count="2"><numFmt numFmtId="164" formatCode="${FORMATO_REAIS}"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts>
    <fonts count="8">${fonte('111827')}${fonte('FFFFFF', 16, true)}${fonte('CBD5E1')}${fonte('FFFFFF', 11, true)}${fonte('0B7A61')}${fonte('C2410C')}${fonte('102A4C', 13, true)}${fonte('111827', 11, true)}</fonts>
    <fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fundo('102A4C')}${fundo('334A6B')}${fundo('E8EEF5')}</fills>
    <borders count="2"><border>${lados}<bottom/><diagonal/></border><border>${lados}<bottom style="thin"><color rgb="FFDFE3EA"/></bottom><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="14"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${[
            celula(1, 2, 0), celula(2, 2, 0), celula(3, 3, 0), celula(3, 3, 0, 0, 'right'),
            celula(0, 0, 1), celula(0, 0, 1, 165), celula(0, 0, 1, 164, 'right'),
            celula(4, 0, 1, 164, 'right'), celula(5, 0, 1, 164, 'right'), celula(6, 0, 0),
            celula(7, 4, 0), celula(7, 4, 0, 164, 'right'), celula(0, 0, 1, 9, 'right')
        ].join('')}</cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    }

    // Cada linha é uma lista de células: [valor, estilo] ou [valor, estilo, fórmula]
    function folhaDaPlanilha({ linhas, larguras, textos, mesclas, congelar, filtro, barras }) {
        const letra = coluna => String.fromCharCode(65 + coluna);
        const corpo = linhas.map((celulas, l) => {
            const altura = celulas[0]?.[1] === ESTILO.titulo ? 30 : 21;
            return `<row r="${l + 1}" ht="${altura}" customHeight="1">${celulas.map(([valor, estilo, formula], c) => {
                const local = `r="${letra(c)}${l + 1}" s="${estilo}"`;
                if (valor === null) return `<c ${local}/>`;
                if (typeof valor === 'number') return `<c ${local}>${formula ? `<f>${formula}</f>` : ''}<v>${valor}</v></c>`;
                if (!textos.has(valor)) textos.set(valor, textos.size);
                return `<c ${local} t="s"><v>${textos.get(valor)}</v></c>`;
            }).join('')}</row>`;
        }).join('');
        return `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
    <sheetViews><sheetView showGridLines="0" workbookViewId="0">${congelar ? `<pane ySplit="${congelar}" topLeftCell="A${congelar + 1}" activePane="bottomLeft" state="frozen"/>` : ''}</sheetView></sheetViews>
    <sheetFormatPr defaultRowHeight="21"/><cols>${larguras.map((largura, c) => `<col min="${c + 1}" max="${c + 1}" width="${largura}" customWidth="1"/>`).join('')}</cols>
    <sheetData>${corpo}</sheetData>${filtro ? `<autoFilter ref="${filtro}"/>` : ''}
    <mergeCells count="${mesclas.length}">${mesclas.map(area => `<mergeCell ref="${area}"/>`).join('')}</mergeCells>
    ${barras ? `<conditionalFormatting sqref="${barras}"><cfRule type="dataBar" priority="1"><dataBar><cfvo type="num" val="0"/><cfvo type="num" val="1"/><color rgb="FF9DB8D9"/></dataBar></cfRule></conditionalFormatting>` : ''}
    <pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>`;
    }

    // Um .xlsx é um arquivo zip com alguns XML dentro. Aqui eles vão sem compressão.
    function juntarEmZip(arquivos) {
        const tabela = Array.from({ length: 256 }, (_, n) => {
            let c = n;
            for (let i = 0; i < 8; i += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
            return c >>> 0;
        });
        const verificador = bytes => {
            let c = 0xffffffff;
            for (let i = 0; i < bytes.length; i += 1) c = tabela[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
            return (c ^ 0xffffffff) >>> 0;
        };
        // Cada campo é [tamanho em bytes, valor], do byte menor para o maior
        const campos = lista => lista.flatMap(([tamanho, valor]) =>
            Array.from({ length: tamanho }, (_, i) => Math.floor(valor / 256 ** i) % 256));

        const codificar = new TextEncoder();
        const partes = [];
        const indice = [];
        let posicao = 0;
        const DATA_FIXA = 33; // 01/01/1980, a menor data que o zip aceita
        const UTF8 = 0x0800;

        Object.entries(arquivos).forEach(([nome, conteudo]) => {
            const nomeBytes = codificar.encode(nome);
            const dados = codificar.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${conteudo}`);
            const comuns = [[2, 20], [2, UTF8], [2, 0], [2, 0], [2, DATA_FIXA], [4, verificador(dados)],
                [4, dados.length], [4, dados.length], [2, nomeBytes.length], [2, 0]];
            const cabecalho = campos([[4, 0x04034b50], ...comuns]);
            partes.push(cabecalho, nomeBytes, dados);
            indice.push(campos([[4, 0x02014b50], [2, 20], ...comuns, [2, 0], [2, 0], [2, 0], [4, 0], [4, posicao]]), nomeBytes);
            posicao += cabecalho.length + nomeBytes.length + dados.length;
        });
        const tamanhoIndice = indice.reduce((soma, parte) => soma + parte.length, 0);
        const quantidade = Object.keys(arquivos).length;
        const fim = campos([[4, 0x06054b50], [2, 0], [2, 0], [2, quantidade], [2, quantidade],
            [4, tamanhoIndice], [4, posicao], [2, 0]]);

        const tudo = new Uint8Array(posicao + tamanhoIndice + fim.length);
        let cursor = 0;
        [...partes, ...indice, fim].forEach(parte => { tudo.set(parte, cursor); cursor += parte.length; });
        return tudo;
    }

    /**
     * dados: { mes, receitas, despesas, saldo, categorias: [{nome, valor}],
     *          limites: [{nome, limite, gasto}], itens: [{data: Date, receita, descricao, categoria, valor}] }
     * Devolve os bytes do arquivo .xlsx.
     */
    function criarPlanilha({ mes, receitas, despesas, saldo, categorias, limites, itens }) {
        const textos = new Map();
        const E = ESTILO;
        const topo = (colunas, subtitulo) => [
            ['FinanceControl', ...Array(colunas - 1).fill(null)].map(valor => [valor, E.titulo]),
            [subtitulo, ...Array(colunas - 1).fill(null)].map(valor => [valor, E.subtitulo]),
            []
        ];

        // Folha 1: resumo
        const resumo = [
            ...topo(4, `Resumo de ${mes}`),
            [['Receitas', E.texto], [null, E.texto], [null, E.texto], [receitas, E.receita]],
            [['Despesas', E.texto], [null, E.texto], [null, E.texto], [-despesas, E.despesa]],
            [['Resultado do mês', E.total], [null, E.total], [null, E.total], [receitas - despesas, E.totalValor, 'D4+D5']],
            [['Saldo no fim do mês', E.total], [null, E.total], [null, E.total], [saldo, E.totalValor]],
            [],
            [['Despesas por categoria', E.secao]],
            [['Categoria', E.cabecalho], ['Valor', E.cabecalhoValor], ['Parte do total', E.cabecalhoValor], [null, E.cabecalho]]
        ];
        const primeiraCategoria = resumo.length + 1;
        categorias.forEach(({ nome, valor }) => resumo.push([
            [nome, E.texto], [valor, E.valor], [valor / despesas, E.porcentagem], [null, E.texto]]));
        if (!categorias.length) resumo.push([['Nenhuma despesa neste mês', E.texto], [null, E.texto], [null, E.texto], [null, E.texto]]);
        const ultimaCategoria = resumo.length;
        if (limites.length) {
            resumo.push([], [['Limites do mês', E.secao]],
                [['Categoria', E.cabecalho], ['Limite', E.cabecalhoValor], ['Gasto', E.cabecalhoValor], ['Resta', E.cabecalhoValor]]);
            limites.forEach(({ nome, limite, gasto }) => {
                const linha = resumo.length + 1;
                resumo.push([[nome, E.texto], [limite, E.valor], [gasto, E.valor],
                    [limite - gasto, limite - gasto <= -0.005 ? E.despesa : E.receita, `B${linha}-C${linha}`]]);
            });
        }

        // Folha 2: lançamentos, do mais antigo para o mais recente
        const lista = [
            ...topo(5, `Lançamentos de ${mes}`),
            [['Data', E.cabecalho], ['Tipo', E.cabecalho], ['Descrição', E.cabecalho], ['Categoria', E.cabecalho], ['Valor', E.cabecalhoValor]],
            ...itens.map(item => [
                [numeroDaData(item.data), E.data], [item.receita ? 'Receita' : 'Despesa', E.texto],
                [item.descricao || 'Sem descrição', E.texto], [item.categoria || 'Outros', E.texto],
                [item.receita ? item.valor : -item.valor, item.receita ? E.receita : E.despesa]])
        ];
        const ultimoItem = lista.length;
        // SUBTOTAL acompanha o filtro: ao filtrar uma categoria, o total mostra só ela
        if (itens.length) {
            lista.push([['Total', E.total], [null, E.total], [null, E.total], [null, E.total],
                [Math.round((receitas - despesas) * 100) / 100, E.totalValor, `SUBTOTAL(9,E5:E${ultimoItem})`]]);
        }

        const TIPOS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
        const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
        const folhas = [
            folhaDaPlanilha({
                linhas: resumo, larguras: [30, 18, 18, 18], textos, mesclas: ['A1:D1', 'A2:D2'],
                barras: categorias.length ? `C${primeiraCategoria}:C${ultimaCategoria}` : ''
            }),
            folhaDaPlanilha({
                linhas: lista, larguras: [13, 12, 36, 20, 18], textos, mesclas: ['A1:E1', 'A2:E2'],
                congelar: 4, filtro: itens.length ? `A4:E${ultimoItem}` : ''
            })
        ];
        const filtroSalvo = itens.length
            ? `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="1" hidden="1">'Lançamentos'!$A$4:$E$${ultimoItem}</definedName></definedNames>` : '';

        return juntarEmZip({
            '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${MIME}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${MIME}.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${MIME}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${MIME}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${MIME}.sharedStrings+xml"/></Types>`,
            '_rels/.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${TIPOS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
            'xl/workbook.xml': `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${TIPOS}"><sheets><sheet name="Resumo" sheetId="1" r:id="rId1"/><sheet name="Lançamentos" sheetId="2" r:id="rId2"/></sheets>${filtroSalvo}</workbook>`,
            'xl/_rels/workbook.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${TIPOS}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${TIPOS}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${TIPOS}/styles" Target="styles.xml"/><Relationship Id="rId4" Type="${TIPOS}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
            'xl/worksheets/sheet1.xml': folhas[0],
            'xl/worksheets/sheet2.xml': folhas[1],
            'xl/styles.xml': estilosDaPlanilha(),
            'xl/sharedStrings.xml': `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" uniqueCount="${textos.size}">${[...textos.keys()].map(texto => `<si><t xml:space="preserve">${escaparXml(texto)}</t></si>`).join('')}</sst>`
        });
    }

    window.criarPlanilha = criarPlanilha;
    // Usado também por documento.js
    window.arquivoOffice = { juntarEmZip, escaparXml };
}());
