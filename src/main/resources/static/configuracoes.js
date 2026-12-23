// ==========================================
// CONFIGURAÇÕES DA CONTA
// ==========================================
const elemento = id => document.getElementById(id);

function mostrarErro(id, mensagem, campo) {
    elemento(id).textContent = mensagem;
    elemento(id).hidden = false;
    campo?.focus();
}

async function enviarParaConta(caminho, dados) {
    const resposta = await fetch(`/api/usuarios/${caminho}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token') || ''}`
        },
        body: JSON.stringify(dados)
    });
    const corpo = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(corpo.message || 'Não foi possível salvar. Tente novamente.');
    return corpo;
}
// O navegador usa TypeError quando não consegue falar com o servidor
function mensagemDoErro(erro) {
    return erro instanceof TypeError ? 'Sem conexão com o servidor. Tente novamente.' : erro.message;
}
async function comBotaoOcupado(formulario, tarefa) {
    const botao = formulario.querySelector('[type="submit"]');
    botao.disabled = true;
    try { await tarefa(); } finally { botao.disabled = false; }
}

// ------------------------------------------
// PERFIL
// ------------------------------------------
function mostrarPerfil() {
    mostrarUsuario();
    elemento('nomePerfil').textContent = localStorage.getItem('usuarioNome') || 'Usuário';
    elemento('emailPerfil').textContent = localStorage.getItem('usuarioEmail') || '';
    elemento('avatarPerfil').replaceChildren(...[...elemento('avatarUsuario').childNodes].map(no => no.cloneNode(true)));
    elemento('btnRemoverFoto').hidden = !localStorage.getItem(getStorageKey('fotoPerfil'));
}

// Guarda uma cópia pequena e quadrada: fotos de celular não cabem no navegador
async function trocarFoto(evento) {
    const arquivo = evento.target.files[0];
    evento.target.value = '';
    if (!arquivo) return;
    const endereco = URL.createObjectURL(arquivo);
    try {
        const imagem = new Image();
        imagem.src = endereco;
        await imagem.decode();
        const lado = Math.min(imagem.naturalWidth, imagem.naturalHeight);
        const tela = document.createElement('canvas');
        tela.width = tela.height = 256;
        tela.getContext('2d').drawImage(imagem,
            (imagem.naturalWidth - lado) / 2, (imagem.naturalHeight - lado) / 2, lado, lado, 0, 0, 256, 256);
        localStorage.setItem(getStorageKey('fotoPerfil'), tela.toDataURL('image/jpeg', 0.85));
        mostrarPerfil();
        mostrarAviso('Foto atualizada.');
    } catch (erro) {
        console.error('Erro ao ler a foto:', erro);
        mostrarAviso('Não foi possível usar essa imagem. Tente outra.');
    } finally {
        URL.revokeObjectURL(endereco);
    }
}

function removerFoto() {
    const foto = localStorage.getItem(getStorageKey('fotoPerfil'));
    localStorage.removeItem(getStorageKey('fotoPerfil'));
    mostrarPerfil();
    mostrarAviso('Foto removida.', {
        rotulo: 'Desfazer',
        executar: () => { localStorage.setItem(getStorageKey('fotoPerfil'), foto); mostrarPerfil(); }
    });
}

function abrirNome() {
    elemento('campoNome').value = localStorage.getItem('usuarioNome') || '';
    elemento('erroNome').hidden = true;
    elemento('janelaNome').showModal();
}

async function salvarNome(evento) {
    evento.preventDefault();
    const nome = elemento('campoNome').value.trim();
    if (!nome) return mostrarErro('erroNome', 'Escreva seu nome.', elemento('campoNome'));
    await comBotaoOcupado(evento.target, async () => {
        try {
            await enviarParaConta(`${usuarioAtual()}/nome`, { nome });
            localStorage.setItem('usuarioNome', nome);
            elemento('janelaNome').close();
            mostrarPerfil();
            mostrarAviso('Nome atualizado.');
        } catch (erro) {
            mostrarErro('erroNome', mensagemDoErro(erro));
        }
    });
}

// ------------------------------------------
// CATEGORIAS
// ------------------------------------------
function mostrarCategorias() {
    const categorias = obterCategorias();
    elemento('listaCategorias').replaceChildren(...categorias.map(nome => criar('li', {},
        criar('span', {}, nome),
        criar('button', {
            type: 'button', class: 'so-icone', 'aria-label': `Excluir ${nome}`, title: 'Excluir',
            disabled: categorias.length === 1, onclick: () => excluirCategoria(nome)
        }, icone('excluir')))));
}

function adicionarCategoria(evento) {
    evento.preventDefault();
    const campo = elemento('campoNovaCategoria');
    const nome = campo.value.trim().replace(/\s+/g, ' ');
    const categorias = obterCategorias();
    if (!nome) return mostrarErro('erroCategoria', 'Escreva o nome da categoria.', campo);
    if (categorias.some(outra => outra.toLowerCase() === nome.toLowerCase())) {
        return mostrarErro('erroCategoria', 'Essa categoria já existe.', campo);
    }
    salvarCategorias([...categorias, nome]);
    elemento('erroCategoria').hidden = true;
    campo.value = '';
    mostrarCategorias();
    mostrarAviso(`Categoria ${nome} adicionada.`);
}

function excluirCategoria(nome) {
    const categorias = obterCategorias();
    const limites = obterLimites();
    salvarCategorias(categorias.filter(outra => outra !== nome));
    const { [nome]: removido, ...demais } = limites;
    if (removido) salvarLimitesDaConta(demais);
    mostrarCategorias();
    mostrarAviso(`Categoria ${nome} excluída. Os lançamentos dela continuam.`, {
        rotulo: 'Desfazer',
        executar: () => {
            salvarCategorias(categorias);
            if (removido) salvarLimitesDaConta(limites);
            mostrarCategorias();
        }
    });
}

// ------------------------------------------
// SENHA
// ------------------------------------------
function abrirSenha() {
    elemento('formSenha').reset();
    elemento('erroSenha').hidden = true;
    elemento('janelaSenha').showModal();
}

async function salvarSenha(evento) {
    evento.preventDefault();
    const atual = elemento('senhaAtual').value;
    const nova = elemento('senhaNova').value;
    if (!atual) return mostrarErro('erroSenha', 'Digite a senha atual.', elemento('senhaAtual'));
    if (nova.length < 8 || !/\d/.test(nova) || !/[^\p{L}\d\s]/u.test(nova)) {
        return mostrarErro('erroSenha', 'A nova senha precisa de 8 caracteres, um número e um símbolo.', elemento('senhaNova'));
    }
    if (nova !== elemento('senhaRepetida').value) {
        return mostrarErro('erroSenha', 'As duas senhas novas estão diferentes.', elemento('senhaRepetida'));
    }
    await comBotaoOcupado(evento.target, async () => {
        try {
            const dados = await enviarParaConta('alterar-senha', {
                email: localStorage.getItem('usuarioEmail'), senhaAtual: atual, novaSenha: nova
            });
            if (dados.token) localStorage.setItem('token', dados.token);
            elemento('janelaSenha').close();
            mostrarAviso('Senha alterada.');
        } catch (erro) {
            mostrarErro('erroSenha', mensagemDoErro(erro));
        }
    });
}

// ------------------------------------------
// INÍCIO
// ------------------------------------------
function marcarTema() {
    const claro = document.documentElement.classList.contains('light-mode');
    document.querySelector(`input[name="tema"][value="${claro ? 'light' : 'dark'}"]`).checked = true;
}

document.addEventListener('DOMContentLoaded', () => {
    if (!iniciarPagina(marcarTema, mostrarCategorias)) return;

    mostrarPerfil();
    mostrarCategorias();
    marcarTema();
    // A demonstração não tem conta no servidor
    ['btnNome', 'btnSenha', 'linkGuia'].forEach(id => { elemento(id).hidden = emDemonstracao(); });

    elemento('campoFoto').addEventListener('change', trocarFoto);
    elemento('btnRemoverFoto').addEventListener('click', removerFoto);
    elemento('btnNome').addEventListener('click', abrirNome);
    elemento('formNome').addEventListener('submit', salvarNome);
    elemento('formCategoria').addEventListener('submit', adicionarCategoria);
    elemento('btnSenha').addEventListener('click', abrirSenha);
    elemento('formSenha').addEventListener('submit', salvarSenha);
    elemento('btnSairConta').addEventListener('click', encerrarSessao);
    elemento('tema').addEventListener('change', alternarTema);
    document.querySelectorAll('[data-fechar]').forEach(botao =>
        botao.addEventListener('click', () => botao.closest('dialog').close()));
});
