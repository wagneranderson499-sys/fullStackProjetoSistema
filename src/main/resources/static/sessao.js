// Sai da conta mantendo a cópia dos dados neste navegador, inclusive o que
// ainda não foi enviado para o servidor.
function encerrarSessao() {
    ['token', 'usuarioId', 'usuarioNome', 'usuarioEmail', 'usuarioSaldo',
        'usuarioLogado', 'userEmail', 'tempEmailVerification']
        .forEach(chave => localStorage.removeItem(chave));
    sessionStorage.clear();
    window.location.href = 'telaLogin.html';
}
