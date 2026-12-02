# MOBA Defender

Jogo de defesa de torres com campeões, para navegador. Três rotas, 10 campeões, itens com receita, arena contra bot e duelo online no mesmo mapa, por código de sala.

## Modos

- **Clássico:** 40 rodadas, com fim. Vence quem segurar o Núcleo até a rodada 40.
- **Survival:** ondas sem fim; o recorde é o número de rodadas. Além do Clássico, tem:
  - o campeão continua subindo depois do nível 18 (+2% de dano e de vida por nível);
  - o ouro por abate acompanha a dificuldade da rodada;
  - juros de 5% do ouro guardado no fim de cada rodada (até 10 × a rodada);
  - +1 de vida máxima no Núcleo a cada chefe derrubado;
  - torres com nível 6.
- **Arena contra o bot** e **duelo online**, descritos mais abaixo.

Nos modos sozinhos, cada rodada termina com ouro garantido (25 + 3 × a rodada), e uma torre construída na rodada atual devolve 100% ao ser vendida (depois, 70%; no duelo, sempre 70%). Nas ondas, um inimigo atordoado não renova o atordoamento e fica 1,5 s imune depois dele, para torres de controle não prenderem a horda para sempre. A vida das ondas segue uma curva suave (`HORDE` no código), em vez de variar aos saltos.

**Jogar:** https://rafaelmeirellesj.github.io/moba-defender-1/ (versão original: https://jpschwab.github.io/moba-defender/)

## Como o jogo é feito

O jogo inteiro está em um arquivo só, `index.html`. Não tem instalação nem etapa de montagem.

- As regras ficam no bloco `<script id="sim">` (campeões, habilidades, torres, inimigos, itens, bot). É código puro, sem tela.
- O resto do arquivo é a tela: desenho, sons, loja, painéis e o modo online.
- `arte/` tem as imagens e `som/` tem os sons e a trilha.
- `servidor/` tem o servidor de salas do modo online (veja `servidor/LEIAME.md`).

## Rodar no seu computador

Na pasta do projeto:

```
python -m http.server 8000
```

Depois abra http://localhost:8000 no navegador.

## Antes de enviar uma mudança

Rode o teste das regras (precisa do Node; leva uns 15 minutos, porque robôs jogam partidas inteiras nos dois modos com os 10 campeões):

```
node testes/test2.js index.html
```

Tem que terminar com `regras ok`. Se mexer no duelo online, rode também:

```
node testes/test_duelo.js index.html
```

Tem que terminar com `duelo ok`. Se mexer na conexão da sala, rode também o teste em dois navegadores (as instruções estão no começo do arquivo):

```
node testes/test_online.js
```

Tem que terminar com `online ok`.

### Testes automáticos no GitHub

A cada pull request (e a cada envio para a `main`), o GitHub roda sozinho, em cerca de 1 minuto:

- `test_duelo.js` (regras dos dois times, sincronia e a proibição de contas que variam entre navegadores);
- `test2.js` sem as partidas dos robôs (`RAPIDO=1 node testes/test2.js index.html`);
- o servidor de salas com dois jogadores de mentira (`servidor/teste.mjs`).

O resultado aparece no próprio PR: verde, pode aceitar; vermelho, clique em "Details" para ver o que quebrou. As partidas dos robôs e o duelo em dois navegadores continuam manuais.

## Como enviar

1. `git pull` sempre antes de começar, porque mais de uma pessoa mexe aqui.
2. Faça a mudança e rode o teste.
3. `git add -A`, `git commit -m "o que mudou"`, `git push`.

O que entra na `main` vai ao ar no endereço do jogo em cerca de um minuto.

## Modo online

Em Online, um jogador clica em Criar sala e passa o código de 5 letras; o outro digita o código e entra. Os dois caem no mesmo mapa: quem criou a sala é o azul (joga a arena inteira: torres, loja, campeão) e quem entrou comanda o campeão vermelho.

Como funciona por dentro:

- Os dois computadores rodam a mesma partida, passo a passo, e trocam só os comandos (cliques, habilidades, torres). A simulação não tem sorteio, então comandos iguais no mesmo passo dão a mesma partida nos dois lados.
- Cada comando vale alguns décimos de segundo depois de dado, para dar tempo de chegar ao outro lado. Essa folga é medida na largada.
- A cada poucos segundos os dois comparam um resumo da partida. Se divergirem, aparece o aviso "Partida fora de sincronia".
- Para se encontrar, os dois passam pelo **servidor de salas** (`servidor/`, um Worker grátis da Cloudflare). Depois abrem uma ligação direta entre os computadores (WebRTC, criptografada). Os comandos da partida vão por um canal sem fila: um pacote perdido não atrasa os seguintes, porque cada pacote repete os comandos que o outro lado ainda não confirmou.
- Se a rede não deixar ligação direta, os comandos passam pelo servidor de salas.
- Se o servidor de salas estiver fora do ar ou ainda não configurado (`SALA_SERVIDOR` vazio no `index.html`), o jogo usa como reserva o servidor MQTT público `broker.emqx.io`, gratuito e sem garantia. Lá qualquer um pode ouvir os tópicos, por isso ele é só reserva.

Qualquer mudança nas regras (`<script id="sim">`) precisa continuar sem sorteio e sem depender do relógio, senão os dois lados se separam.

## Direitos

Todos os direitos reservados. O código e a arte não podem ser copiados, redistribuídos ou usados em outro projeto sem autorização do autor.
