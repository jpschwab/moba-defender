# Rotina de auditoria do MOBA Defender

Uma auditoria responde a quatro perguntas: **o jogo está seguro? está rápido? as partidas online continuam iguais nos dois computadores? e o que piorou desde a última vez?** Esta rotina é repetível: cada auditoria grava os números em `auditorias/`, e a próxima compara com eles.

Vale para as pessoas e para os assistentes de IA. Segue o mesmo ciclo do [AGENTS.md](AGENTS.md): a auditoria em si não mexe no jogo, e cada correção que sair dela vira um tópico e um PR próprios.

## Quando fazer

- **Antes de uma versão grande** (muitas mudanças juntas) e **uma vez por mês**, mesmo sem mudança grande.
- **Depois de um incidente**: partida fora de sincronia, sala que não abre, reclamação de lentidão, algo estranho no servidor.
- **Quando entrar dependência nova** (biblioteca, fonte, servidor externo) ou mudar o `sw.js`, o `servidor/` ou os fluxos do GitHub.

Leva de 30 min (só o automático e o roteiro rápido) a meio dia (com robôs e salas).

## O ciclo de cada auditoria (iterativo)

1. **Prepare.** `git fetch`, `main` atualizada, abra um tópico `em-andamento` ("Auditoria AAAA-MM-DD") e um ramo `rafa/auditoria-AAAA-MM-DD` ou `joao/...`.
2. **Rode o automático, comparando com a última:**

   ```
   node testes/auditoria.js --saida auditorias/AAAA-MM-DD-auto --anterior auditorias/<última>-auto.json
   ```

   Sobe um servidor local sozinho (não precisa do `python -m http.server`). Cada item sai ✅, ⚠️ ou ❌, e cada número mostra a diferença para a auditoria anterior. Sem navegador: `--rapido`.
3. **Confira o próprio script.** Um ❌ pode ser alarme falso (por exemplo, uma palavra proibida dentro de um comentário). Antes de acreditar, abra a linha apontada. Se o script errou, conserte o script nesta mesma auditoria e rode de novo. Uma vez por ano, ou quando mexer no script, **plante defeitos de propósito numa cópia** (um `Math.random()` nas regras, um apelido sem `esc()`, um comando aceito sem conferência) e veja se ele acusa.
4. **Faça o roteiro manual abaixo**, começando por segurança e desempenho. Anote cada achado com **gravidade**:
   - 🔴 **alta**: dá para prejudicar outro jogador, vazar algo, separar a partida online, ou o jogo fica injogável;
   - 🟠 **média**: risco real mas difícil, ou piora visível de desempenho;
   - 🟡 **baixa**: melhoria, manutenção.
5. **Escreva o relatório** em `auditorias/AAAA-MM-DD.md` (modelo no fim desta página), com o link para o relatório automático.
6. **Abra um tópico por achado 🔴 e 🟠** (ou um PR direto, se for pequeno). Correção de regras, sala online ou servidor espera o ok do outro, como sempre.
7. **Feche o ciclo:** depois das correções, rode o automático de novo e anote no relatório o que melhorou. Os números de agora viram a base da próxima auditoria.

## Roteiro manual

### 1. Segurança (primeiro)

O jogo roda no navegador de cada um e as partidas online trocam recados entre computadores. Os riscos são: código de fora rodando no jogo, um jogador prejudicar o outro pela rede, dados indo para quem não devia, e o servidor de salas ser abusado.

| # | O que conferir | Como |
|---|---|---|
| S1 | **Código de terceiros.** Todo script que vem de fora tem versão fixa e `integrity` (SRI), ou foi copiado para o repositório. Nenhum endereço novo apareceu sem motivo. | Itens "Endereços externos" e "Script de terceiros sem integridade" do automático. Para calcular o SRI de um pacote do npm: baixe o `.tgz` de `registry.npmjs.org/<pacote>/-/<pacote>-<versão>.tgz` e rode `openssl dgst -sha384 -binary <arquivo> \| openssl base64 -A`. |
| S2 | **CSP.** Existe uma política de segurança de conteúdo limitando de onde a página carrega código, imagens e conexões. | Item "CSP". Como o jogo tem scripts no próprio `index.html`, a política precisa de `'unsafe-inline'` em `script-src`; ainda assim ela limita os endereços externos (`connect-src`, `script-src`, `img-src`, `font-src`). Teste o jogo inteiro depois de ligar: menu, partida, online, instalar. |
| S3 | **Tudo que vem da rede é dado, nunca ordem.** Cada comando novo em `DUEL_CMDS` tem conferência de tipo e de valor em `duelExec`; comandos de um time nunca agem no outro; nada vindo da rede vira HTML sem `esc()`. | Itens "Comandos do online conferidos", "innerHTML com dado da rede" e "Comando bot só no 3v3". À mão: leia `duelExec`, `duelRecv`, `t3HostData` e `t3GuestData` procurando campo novo usado sem conferir (`Number.isInteger`, `typeof`, lista de valores aceitos, tamanho máximo). |
| S4 | **Limites.** Quantos comandos por turno, tamanho de apelido, tamanho de pacote, fila do 3v3. Um adversário com o jogo modificado não pode travar a partida nem a página do outro. | Item "Limites para o que chega pela rede". À mão: pense "e se o outro mandar 10 mil disso?" para cada campo novo. |
| S5 | **Parâmetros da URL** (`?sala3=`, `?salas=`, `?pwa=`). Nada da URL vira HTML ou endereço de conexão sem filtro. | Item "Parâmetros da URL"; procure `URLSearchParams` e `location.` no código. |
| S6 | **Servidor de salas** (`servidor/`). `ORIGENS` só com os endereços do jogo; código e papel validados; limites de tamanho, ritmo e entradas; sala expira; o servidor não guarda nem lê os recados. | Item "Servidor de salas" e `node servidor/teste.mjs`. À mão: leia `servidor/src/index.js` inteiro (é curto) e o `wrangler.toml`. Quem publica é o Rafael, a partir do fork. |
| S7 | **Privacidade.** O que sai do aparelho: apelido, comandos de jogo, endereço de IP para as fontes do Google e para o servidor de salas. A reserva MQTT pública deixa qualquer um ouvir. Nada de e-mail, nome real ou localização. | Item "Reserva pública de salas". Se surgir algo que identifique a pessoa, é 🔴. |
| S8 | **Segredos.** Nenhuma chave, token ou senha no repositório (nem em `servidor/`, nem em fluxos do GitHub). | Item "Segredos no repositório". Segredo de verdade vai nas configurações da Cloudflare ou do GitHub, nunca no código. |
| S9 | **Service worker** (`sw.js`). Guarda só o que é do jogo (mesma origem e fontes), nunca respostas de erro, e troca o cache a cada `VERSAO`. | Item "Service worker" e `node testes/test_pwa.js` (com o jogo na porta 8000). |
| S10 | **Armazenamento local.** Só pelo `store` (com `try/catch`), sem dado sensível. | Item "localStorage fora do store". |
| S11 | **GitHub.** Fluxos com `permissions` mínimas; a `main` protegida (só entra por PR com testes verdes); nada de `pull_request_target` com código do PR. | Item "Permissões dos fluxos". À mão: Settings › Branches (quem é dono do repositório confere). |
| S12 | **Integridade do online.** As regras continuam sem sorteio e sem relógio; o retrato conferido entre os computadores cobre o estado novo (se entrou unidade, campo ou lista nova nas regras, ela entra em `duelHash`). | Itens de "Determinismo" e `node testes/test_conferencia.js`. |

### 2. Desempenho (logo depois)

O que importa para quem joga: **quanto demora para abrir**, **se o jogo fica liso** (inclusive no fim do Survival) e **se não vai ficando mais pesado com o tempo**.

| # | O que conferir | Meta | Como |
|---|---|---|---|
| D1 | **Baixado até o menu.** | até 5 MB | Item "Baixado até o menu". O que mais pesa fica visível abrindo o jogo com as ferramentas do navegador (aba Rede). |
| D2 | **Toda a arte** (efeitos e poses de todos). | até 20 MB | Item "Toda a arte". Arte nova em WebP; nada acima de 400 KB. |
| D3 | **Regra** (node): ms por quadro na 3×, nas rodadas 20, 60 e 100 do Survival. | até 8 ms neste PC | Itens "Rodada N do Survival". Num celular, conte de 5 a 10 vezes mais. |
| D4 | **Desenho**: mediana por quadro com o mapa vazio e na rodada 100 na 3×. | estável ou melhor que a última | Itens de "Desempenho no navegador". O navegador do teste não tem placa de vídeo: compare **só com as auditorias anteriores**. Uma vez por versão grande, meça também num PC e num celular de verdade (ferramentas do navegador › Desempenho). |
| D5 | **Memória**: o que fica preso depois de jogar. | sem crescer a cada auditoria | Item "Memória". À mão, de vez em quando: deixe uma partida de Survival rodando 20 min na 3× e veja a memória da aba. |
| D6 | **Listas que não podem crescer sem fim** (tiros, efeitos, eventos, comandos guardados no online). | com teto | Itens "Listas numa partida de 5 min" e "Efeitos na tela". Lista nova nas regras ou na tela precisa de teto ou de limpeza. |
| D7 | **Online**: tamanho dos pacotes, comandos por turno, atraso. | pacote de turno abaixo de 1 KB | `node testes/test_online.js` mostra o ping; o `test_conferencia.js` mede o maior pacote. |
| D8 | **Robôs** (o jogo continua jogável e equilibrado). | os 10 campeões vencem o Clássico Normal | `node testes/test2.js index.html` (30 min a 2 h). Compare o resultado com o da auditoria anterior. |

**Tempos oscilam.** Medidas de tempo (D3, D4) variam até uns 50% conforme o computador está ocupado: rode o automático com o computador parado (sem robôs nem outros testes ao mesmo tempo) e só trate como piora o que passar disso, ou o que se repetir em duas rodadas. Tamanhos (D1, D2) e contagens são exatos.

### 3. Resto (quando sobrar tempo, ou se algo mudou nessas partes)

- **Testes**: o GitHub roda os testes em cada PR? Algum teste ficou desatualizado ou passa sem conferir nada? Os testes de sala e do PWA (manuais) foram rodados nesta versão?
- **Tela e acessibilidade**: menor letra visível (meta 11 px), contraste (meta 4,5:1), botões com nome, foco visível, teclas que a pessoa trocou aparecendo nas dicas. O `test_tela.js` cobre o principal.
- **Regras e equilíbrio**: algum campeão, torre ou item dominando? O relatório de quem testou (por exemplo, o do Beckboy) entra aqui.
- **Código**: linhas longas demais, trechos repetidos, conflitos frequentes entre PRs no mesmo lugar.
- **Conteúdo e licença**: arte e textos originais, só mitologia e folclore de domínio público; dependências com licença que permite o uso.

## Modelo do relatório (`auditorias/AAAA-MM-DD.md`)

```
# Auditoria AAAA-MM-DD · vNN

Quem fez: … · Relatório automático: [AAAA-MM-DD-auto.md](AAAA-MM-DD-auto.md) · Anterior: [….md](….md)

## Resumo
Uma frase: está seguro? está rápido? o que piorou?

## Achados
| # | Gravidade | Área | Achado | Evidência | O que fazer | Tópico/PR |
|---|---|---|---|---|---|---|

## Números que mudaram desde a última
(copiar do automático as linhas com "antes …")

## O que não deu para conferir
(e por quê: sem placa de vídeo, sem celular, servidor bloqueado…)

## Depois das correções
(rodar o automático de novo e anotar o que melhorou)
```
