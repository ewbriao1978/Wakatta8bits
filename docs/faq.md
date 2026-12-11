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
