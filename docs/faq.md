# Perguntas frequentes

**Preciso instalar alguma coisa?**
Não. Abra `index.html` ou `ide.html` num navegador moderno. Funciona até sem internet.

**Meus programas ficam salvos onde?**
No navegador (localStorage), automaticamente, um por modo. Para guardar de verdade ou entregar ao professor, use **Salvar** ou **Exportar**.

**A Wakatta8bits roda jogos de NES?**
Não. A arquitetura é inspirada, mas diferente (capítulo 23). Ela executa apenas programas escritos para ela.

**Por que `char` não aceita números negativos?**
Em Wakatta C, `char` é sem sinal (0–255), como é natural numa CPU de 8 bits. Use `int` para negativos.

**Posso usar `struct`, `switch` ou `float`?**
`struct`, `typedef`, `enum` e `switch`, sim (capítulo 15 e exemplo C 13). Para passar uma struct a uma função, use um ponteiro (`struct Ator *a`). `float` não existe: a CPU só faz contas com inteiros — use inteiros em escala (por exemplo, posição × 16).

**Não entendo a relação entre `palette_set`, `PAL0`…`PAL3` e os números 0–3 dos desenhos.**
O desenho guarda só números (0 = transparente); a subpaleta (`PAL0`…`PAL3`) escolhe um grupo de 4 gavetas da paleta RAM; `palette_set(gaveta, cor)` enche cada gaveta. Gaveta de tile = 4 × subpaleta + número; de sprite = 16 + 4 × subpaleta + número. O capítulo [24](24-sprites-tiles-e-paletas.md) explica com calma e tem uma tabela com as 32 gavetas.

**Meu sprite não aparece.**
Confira, nesta ordem: o laço termina com `wait_vblank()`; `video_mode` inclui `MODE_SPRITES`; o desenho foi gravado com `sprite_from_text` (não `tile_from_text`); `x` e `y` estão dentro da tela. Veja a tabela de erros comuns no capítulo [24](24-sprites-tiles-e-paletas.md).

**Onde está a explicação detalhada de cada exemplo?**
Nos capítulos [25](25-exemplos-c-passo-a-passo.md) (exemplos C), [26](26-jogos-passo-a-passo.md) (jogos) e [27](27-exemplos-assembly-passo-a-passo.md) (exemplos Assembly). O cubo 3D tem um capítulo próprio, o [28](28-cubo-3d.md), e o jogo em primeira pessoa também, o [29](29-curto-circuito-3d.md). Na IDE, o botão **📖 Explicação** abre a seção do programa aberto.

**Meu jogo ficou lento. Por quê?**
O trabalho de um quadro passou de 29 868 ciclos. Veja as técnicas do capítulo 17.

**As teclas não funcionam no jogo.**
Clique na tela do console: enquanto o cursor está no editor, as teclas vão para o código. O programa também precisa estar executando.

**Não sai som.**
Clique em **🔇 Som** ou na tela: os navegadores só liberam áudio depois de um clique.
O som não depende de servidor nem de rede: funciona por duplo clique (`file://`) e no GitHub Pages. Se aparecer um erro, confira se o navegador não está com a aba silenciada.

**Cliquei em Compilar e nada aconteceu na tela.**
É o esperado: **Compilar só compila** e carrega o programa, parado em `$8000`. Clique em **▶ Executar** (F5) para rodar, ou em **⏭ Passo** / **⏯ Passo a passo** para ver instrução por instrução.

**O que significa "Escrita em ROM ignorada"?**
O programa tentou escrever em $8000–$FFFF, onde ficam o código e as constantes. Geralmente é um ponteiro errado.

**Por que os números aleatórios se repetem a cada reset?**
O gerador começa sempre da mesma semente (determinismo). Escreva em `RNG` um valor que dependa do jogador, como o contador de quadros no momento em que ele aperta START.

**Posso usar um gamepad?**
Sim, qualquer controle reconhecido pela Gamepad API do navegador (USB ou Bluetooth). Em telas de toque, use o joystick virtual (🎮).

**Posso usar a Wakatta8bits nas minhas aulas?**
Sim, a licença é MIT. Veja o capítulo 22. O projeto não tem vínculo, endosso ou homologação institucional.

**Como rodo os testes?**
Com Node.js 18 ou mais novo: `node --test tests/*.test.js`.

**Como gero de novo o pacote `dist/wakatta8bits.js` depois de mudar o código?**
`node tools/build.mjs`. Ele também embute exemplos, jogos e esta documentação.
