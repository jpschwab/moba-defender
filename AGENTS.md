# Como o João e o Rafael trabalham neste jogo

Vale para as pessoas e para os assistentes de IA de cada um. A ideia é simples: **ninguém mexe direto no jogo que está no ar, e cada um sabe no que o outro está mexendo.**

## O ciclo, em 6 passos

1. **Olhe antes.** `git fetch`, depois veja os PRs abertos e os tópicos "Em andamento" (`gh pr list`, `gh issue list --label em-andamento`).
2. **Avise no que vai mexer.** Abra um tópico com a etiqueta `em-andamento` dizendo o quê e em qual parte (lista abaixo). Se o outro já está nessa parte, combinem antes.
3. **Trabalhe num ramo seu**, saído da `main` atual: `joao/o-que-e` ou `rafa/o-que-e`. Neste repositório, não num fork: assim o outro enxerga.
4. **Mudança pequena, um assunto por vez.** Melhor três PRs de uma tarde do que um de três dias.
5. **Teste e abra o PR.** Antes do PR, junte a `main` no seu ramo e resolva os conflitos com cuidado, sem apagar o que é do outro.
6. **Publicar é juntar o PR na `main`** (squash), só com os testes verdes. Em cerca de 1 minuto está no ar. Feche o tópico.

Quem abre o PR pode juntar. Exceção: mudança nas **regras**, na **sala online** ou no **servidor** espera o ok do outro.

## As partes do jogo

| Parte | Onde fica |
| --- | --- |
| Regras (campeões, torres, itens, deuses, bots) | `index.html`, bloco `<script id="sim">` |
| Tela (desenho, menus, loja, câmera) | `index.html`, resto do código |
| Sala online (duelo e 3v3) | `index.html`, trechos `sala*`, `duel*`, `elo`, `t3*` |
| Servidor de salas | `servidor/` (só o Rafael publica) |
| Arte e som | `arte/`, `som/` |
| Testes | `testes/` |

## Regras fixas

- **Nunca** `git push` direto na `main`, `--force` ou `reset --hard`.
- **Edite o `index.html` daqui.** Não trabalhe numa cópia fora do repositório para depois colar por cima: é assim que se apaga o trabalho do outro.
- **Número da versão** (`VERSAO`): suba só no fim, depois de juntar a `main` no ramo. Sempre um a mais que o da `main`. Quem tem versão diferente não entra na mesma sala.
- **Regras sem sorteio e sem relógio** (use a semente), e só a matemática exata que já está lá. Senão a partida online se separa.
- **Quebra de linha LF.** O `.gitattributes` cuida disso.
- **Tudo original:** só mitologia e folclore de domínio público. Nada copiado de outro jogo, filme ou série.
- Mensagem em português, dizendo o que muda **para quem joga**: ela vira o aviso no "Diário de mudanças".

## Testes

| Mexeu em | Rode |
| --- | --- |
| Qualquer coisa | `node testes/test_duelo.js index.html` e `RAPIDO=1 node testes/test2.js index.html` (o GitHub também roda no PR) |
| Tela (teclas, câmera, menus, tutorial, som, cronômetro) | `node testes/test_tela.js index.html` (Playwright; o GitHub também roda no PR) |
| Duelo online (`duel*`, versão, sincronia, conserto) | `node testes/test_sincronia.js index.html`, `node testes/test_conserto.js index.html` (o GitHub roda os dois no PR) e `node testes/test_conferencia.js index.html` |
| Força de campeão, torre ou inimigo | `node testes/test2.js index.html` (robôs; de 30 min a 2 h) |
| App instalável (`sw.js`, `manifest.webmanifest`, cache sem internet) | com `python -m http.server 8000` ligado: `node testes/test_pwa.js` (tem que terminar com `pwa ok`) |
| Sala 3v3 | com `python -m http.server 8000` ligado: `node testes/sala_3v3.js http://127.0.0.1:8000/index.html 4 <pasta das fotos>` e `node testes/sala_quedas.js http://127.0.0.1:8000/index.html` |

**Auditoria** (segurança, desempenho, sincronia): antes de uma versão grande e uma vez por mês, siga o [AUDITORIA.md](AUDITORIA.md); o automático é `node testes/auditoria.js`.

Os testes de navegador acham o Chrome sozinhos (Windows, Linux ou Mac); para usar outro, `CHROME=<caminho do navegador>`. Fora do Windows eles usam o Chromium do Playwright (`npm install` em `testes/` e `npx playwright install chromium`, se ainda não tiver).

Teste a sala na **porta 8000**. Em outra porta o servidor de salas recusa, e o teste passa pela reserva pública sem você perceber.
