# FinanceControl

![Painel do mês e página de relatórios](docs/telas.png)

Controle financeiro pessoal: receitas, despesas, limites por categoria, gráficos e relatório em PDF.

**Demonstração, sem criar conta:** https://financecontrol-5bg3.onrender.com/index.html?demo

A hospedagem é gratuita, então o primeiro acesso pode levar cerca de um minuto.

## O que dá para fazer

- Registrar receitas e despesas, com data, categoria e repetição por até 12 meses
- Ver saldo, resultado do mês e a comparação com o mês anterior
- Definir um limite por categoria e acompanhar quanto resta
- Buscar, filtrar, editar e excluir lançamentos, com opção de desfazer
- Comparar 3, 6 ou 12 meses na página de relatórios
- Exportar o mês em PDF com gráficos, planilha do Excel, documento do Word ou imagem para compartilhar
- Usar no computador ou no celular, em tema claro ou escuro

## Tecnologias

- **Servidor:** Java 21, Spring Boot, Spring Security e PostgreSQL
- **Páginas:** HTML, CSS e JavaScript, com Chart.js nos gráficos e jsPDF no relatório
- **Testes:** JUnit, executados no GitHub Actions a cada envio

## Como funciona

A conta fica no servidor, com senha protegida por BCrypt e um token de sessão assinado. Cada pessoa só acessa a própria conta.

Os lançamentos ficam no banco de dados, ligados à conta, e aparecem no site e no aplicativo. Cada aparelho guarda uma cópia, então dá para usar sem internet: o que mudou é enviado quando a conexão volta.

## Como rodar

Precisa de Java 21, Maven e um banco PostgreSQL com um schema chamado `app`. Defina as variáveis `DB_URL`, `DB_USER`, `DB_PASSWORD` e `RESEND_API_KEY` e execute:

```bash
mvn spring-boot:run
```

O site abre em http://localhost:8080/home.html. Para rodar os testes, use `mvn test`.
