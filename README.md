# Tudo ou Nada

Party game 3D no browser, até 12 jogadores. Toda a gente à volta de uma mesa de póquer no meio de uma vila. Em cada ronda calham alguns ao acaso, encolhem e jogam um minijogo em cima da mesa, em 1x1 até 4x4 ou todos contra todos. O resto aposta. De 4 em 4 rondas há roleta.

As moedas gastam-se nas lojas da vila. Quem ficar liso vende itens nos Penhores ou partes do corpo na Clínica Dr. Remendo. Dá para as ter de volta com operação plástica, mas ficam sempre com ar de remendo. Quem ficar sem pernas, sem um braço e com menos de 250 moedas joga todas as rondas até ganhar uma.

São 35 minijogos. Os mais elaborados são os Tanques de Bolso (tiros que fazem ricochete, minas e bónus), o Combate de Papel (aviões com metralhadora e mísseis), o Rasto de Néon (motas que deixam paredes de luz), o Duelo de Feiticeiros (cartas com feitiços em cima de lava), o Assalto ao Cofre (roubar ouro com um segurança atrás), as Escondidas no Casino e o Grande Prémio da Mesa.

Ganha o jogo quem juntar 10 vitórias e 10 000 moedas, comprar o gesto 6-7 e o fizer primeiro. Nesse momento a sala fecha e as contas que lá estão voltam ao zero. No menu principal também dá para recomeçar a conta à mão, e com 5 000 moedas ou mais fica-se com uma peça para sempre.

## Correr no computador

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # joga todos os minijogos só com bots
```

## Controlos

| Tecla | O que faz |
| --- | --- |
| WASD, Espaço | andar, saltar |
| Rato | olhar, ação do minijogo (empurrar, chutar, disparar) |
| Botão direito | mira da sniper |
| E | entrar numa loja |
| T | ir para a mesa |
| V | trocar entre ver a mesa e andar pela vila |
| F | pronto, salta o tempo de espera |
| G, 1 a 9 | gestos |
| Enter | conversar |
| Tab | jogadores |
| O | menu e opções da sala |

O anfitrião pode juntar bots, desligar minijogos e escolher o próximo com o botão direito do rato.

## Como está feito

- `shared/` física, arenas, mapa e catálogo, iguais no servidor e no cliente
- `server/` salas, apostas, regras dos minijogos, bots e perfis (Node e `ws`)
- `client/` Three.js, bonecos, vila, adereços, interface e som, tudo feito em código

O servidor manda em tudo. O cliente prevê o próprio boneco para não haver atraso.

## Variáveis de ambiente

| Nome | Para quê |
| --- | --- |
| `SECRET` | assina os perfis. Não mudar depois de publicado |
| `DATABASE_URL` | Postgres para os perfis. Sem isto usa um ficheiro local |

Cada browser guarda também uma cópia assinada do perfil. Se a base de dados se perder, o perfil volta quando o jogador entrar.
