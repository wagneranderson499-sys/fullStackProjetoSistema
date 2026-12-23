// Sai da conta mantendo os lançamentos, o saldo e as categorias, que ficam
// guardados neste navegador e voltam quando a mesma pessoa entra de novo.
function encerrarSessao() {
    ['token', 'usuarioId', 'usuarioNome', 'usuarioEmail', 'usuarioSaldo',
        'usuarioLogado', 'userEmail', 'tempEmailVerification']
        .forEach(chave => localStorage.removeItem(chave));
    sessionStorage.clear();
    window.location.href = 'telaLogin.html';
}
