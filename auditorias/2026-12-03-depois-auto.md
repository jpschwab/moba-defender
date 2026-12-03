# Auditoria automática · v87 · 2026-12-03

Gerada por `node testes/auditoria.js`. O roteiro completo (o que o script não alcança) está no [AUDITORIA.md](../AUDITORIA.md).

Comparada com a auditoria de 2026-12-03 (v82).

**Resumo:** 0 ❌ · 7 ⚠️ · 32 ✅

## Segurança

| | Item | Resultado |
| --- | --- | --- |
| ✅ | eval / new Function / timer com texto | nenhum |
| ✅ | Endereços externos no jogo | 5, todos conhecidos (servidor de salas e reserva MQTT) (antes 7, -2) |
| ⚠️ | Script de terceiros sem integridade (SRI) | 1: a reserva MQTT carrega https://unpkg.com/mqtt@5.10.1 sem "integrity" |
| ✅ | Política de segurança de conteúdo (CSP) | presente, 12 regras, só endereços conhecidos (antes 0, +1) |
| ✅ | innerHTML com dado da rede sem esc() | 27 usos de innerHTML; nenhum com apelido ou recado sem esc() |
| ✅ | localStorage fora do store | só pelo store, com try/catch |
| ✅ | Comandos do online conferidos em duelExec | 11 comandos, todos com conferência de tipo/valor |
| ✅ | Comando "bot" só no 3v3 | recusado no duelo 1v1 |
| ✅ | Limites para o que chega pela rede | duelo: até 12 comandos por turno; 3v3: até 24 comandos por pacote do convidado; 3v3: fila de 60; apelidos cortados em 20 letras |
| ✅ | Parâmetros da URL (?sala3, ?salas) | código limpo para A-Z0-9; ?salas só vale no localhost |
| ✅ | Segredos no repositório | nenhum em 34 arquivos de texto |
| ✅ | Service worker | cache com o VERSAO; só GET; só a própria origem; não guarda resposta de erro |
| ✅ | Servidor de salas | confere origem, código e papel; limita tamanho, ritmo e entradas; sala expira; ORIGENS: 4 endereços |
| ⚠️ | Limite de entradas do servidor | fica na memória de cada servidor da Cloudflare: somando vários, quem tenta adivinhar códigos consegue mais tentativas (risco baixo) |
| ✅ | Permissões dos fluxos do GitHub | avisar-mudancas.yml: issues: write, contents: read · testes.yml: contents: read |
| ⚠️ | Reserva pública de salas (MQTT) | quando o servidor próprio falha, os recados passam por broker.emqx.io, onde qualquer um pode ouvir (só comandos de jogo, sem dado pessoal além do apelido) |
| ✅ | Fontes no próprio jogo | arte/fontes (licença OFL): nada é pedido ao Google |

## Determinismo (partida online)

| | Item | Resultado |
| --- | --- | --- |
| ✅ | Sorteio, relógio e contas que variam entre navegadores nas regras | nada disso no bloco das regras (só + − × ÷ e Math.sqrt) |
| ✅ | Retrato conferido entre os computadores | mistura de inteiros com torres, bichos, deus, tiros, itens e recargas (v81) |
| ⚠️ | Partida que se desencontrou | é detectada, mas só avisa: não há conserto no meio da partida |

## Tamanhos

| | Item | Resultado |
| --- | --- | --- |
| ✅ | index.html | 465 KB, 4633 linhas (antes 462 KB, +3 KB) |
| ✅ | Pasta arte/ | 7.3 MB em 502 arquivos (antes 7.14 MB, +0.11 MB) |
| ✅ | Imagens acima de 400 KB | nenhuma |
| ✅ | Arte ainda em PNG/JPG (fora os ícones do app) | nenhuma |
| ✅ | Pasta som/ | 3.1 MB |
| ✅ | Linhas com mais de 600 caracteres | 4 (difíceis de revisar e de juntar sem conflito) (antes 3, +1) |

## Desempenho da regra (node)

| | Item | Resultado |
| --- | --- | --- |
| ✅ | Rodada 20 do Survival | pico de 14 inimigos · 0.046 ms por passo · ~0.8 ms por quadro na 3× (neste computador; celular ~5 a 10× mais) (antes 0.91 ms, -0.07 ms) |
| ✅ | Rodada 60 do Survival | pico de 60 inimigos · 0.100 ms por passo · ~1.8 ms por quadro na 3× (neste computador; celular ~5 a 10× mais) (antes 1.55 ms, +0.25 ms) |
| ✅ | Rodada 100 do Survival | pico de 146 inimigos · 0.116 ms por passo · ~2.1 ms por quadro na 3× (neste computador; celular ~5 a 10× mais) (antes 2.15 ms, -0.05 ms) |
| ✅ | Listas numa partida de 5 min | até 9 tiros em voo; eventos esvaziados a cada quadro pela tela; 59 torres; zonas 0 |

## Carregamento

| | Item | Resultado |
| --- | --- | --- |
| ✅ | Baixado até o menu | 3.1 MB em 205 arquivos (rede local: 1.7 s; num celular com 10 Mb/s seriam ~2 s) (antes 3.81 MB, -0.73 MB) |
| ✅ | Toda a arte (efeitos e poses de todos) | 7.7 MB em 441 arquivos |
| ✅ | Arquivos que falharam ao carregar | nenhum |

## Desempenho no navegador

| | Item | Resultado |
| --- | --- | --- |
| ⚠️ | Desenho com o mapa quase vazio | mediana 32.0 ms por quadro, 95% abaixo de 43.6 ms (navegador sem placa de vídeo: compare só com as auditorias anteriores) (antes 44.4 ms, -12.4 ms) |
| ⚠️ | Desenho na rodada 100 do Survival, na 3× | 145 inimigos e 282 efeitos no pico · mediana 36.5 ms, 95% abaixo de 51.3 ms · 18 quadros/s (antes 50.5 ms, -14 ms) |
| ⚠️ | Custo fixo do desenho (vazio ÷ cheio) | 88% do custo com 100+ inimigos já existe com o mapa vazio: o gargalo é o desenho do quadro (inclinação em faixas), não a quantidade de inimigos |
| ✅ | Efeitos na tela (teto 1500) | pico de 282 (antes 229, +53) |
| ✅ | Memória durante 12 s de Survival na 3× | +0.7 MB presos depois de coletar o lixo (inclui a partida nova e os efeitos na tela) |
| ✅ | Erros na página | nenhum |
