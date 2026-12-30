# 1. Como usar a IDE

A IDE (`ide.html`) funciona inteiramente no navegador. Ela abre até por duplo clique no arquivo (sem servidor) e não envia nada pela internet: seus programas ficam guardados **no próprio navegador** (localStorage).

## Visão geral da tela

| Área | Para que serve |
|---|---|
| **Topo** | modos (Hardware, Assembly, C, Jogos), link para a documentação, botões **A− / A+** (tamanho das letras) e **☾ Escuro / ☀ Claro** (tema) |
| **Barra de ferramentas** | exemplos, Novo, Abrir…, Salvar, Exportar, Compilar, Executar, Passo, Passo a passo (e o ritmo), Passo C, Quadro, Reset |
| **Editor** | código com realce de sintaxe e números de linha; clique num número para criar um **breakpoint** |
| **Mensagens / Listagem** | erros de compilação (clicáveis), avisos de execução e a listagem do assembler |
| **Tela 256 × 240** | a saída de vídeo do console; clique nela para jogar |
| **Console** | texto impresso pelo programa (`print`, `CONSOLE_CHAR`) |
| **Abas de inspeção** | CPU, Memória, PPU, Paleta e tiles, Áudio, Barramento, C → Assembly; o botão **⤢ Ampliar / ⤡ Compactar** dá a elas uma coluna própria |

## Acessibilidade

- O **tema claro** é o padrão. O botão **☾ Escuro** alterna para o tema escuro e a escolha é lembrada.
- **A−** e **A+** mudam o tamanho de todas as letras da página (80 % a 180 %). O valor atual aparece entre os botões.
- As preferências valem para a IDE, a documentação e a página inicial.

## Os quatro modos

| Modo | Linguagem | Exemplos | Aba aberta |
|---|---|---|---|
| **Hardware** | Assembly | programas curtos para ver registradores, memória e barramento | Barramento |
| **Assembly** | Assembly | laços, sub-rotinas, gráficos, som, interrupções | CPU |
| **C** | Wakatta C | do "olá" até colisão e rolagem | C → Assembly |
| **Jogos** | Wakatta C | os 10 jogos completos | CPU |

Cada modo guarda **o seu próprio código** automaticamente. Trocar de modo não apaga nada.

## Compilar é diferente de executar

**Compilar não executa.** O botão ⚙ Compilar só traduz o programa (C → Assembly → código de máquina, ou Assembly → código de máquina), mostra erros e carrega a ROM na máquina, que fica **parada no endereço de início** (`PC = $8000`). Nada roda — nem nos exemplos, nem nos jogos — até você escolher **como** quer executar: em tempo real, uma instrução por vez ou em passo a passo automático. Assim dá para olhar a listagem, o Assembly gerado e a memória inicial antes da primeira instrução.

Abrir um exemplo, abrir um arquivo ou trocar de modo também apenas compila. Se você editar o código e clicar direto em ▶ Executar ou em Passo, a IDE recompila antes, para nunca executar um programa desatualizado.

## Executando

| Botão | Atalho | O que faz |
|---|---|---|
| ⚙ Compilar | Ctrl+Enter | compila (C) ou monta (Assembly) e carrega na máquina — **não executa** |
| ▶ Executar / ⏸ Pausar | F5 | roda em tempo real (60 quadros/s) ou pausa |
| ⏭ Passo | F10 | executa **uma instrução** e destaca o que ela mudou |
| ⏯ Passo a passo / ⏸ Parar passos | F8 | executa **uma instrução por vez, sozinho**, no ritmo escolhido ao lado (1 a 60 instruções por segundo); para em breakpoint, HLT, BRK ou erro |
| Passo C | F11 | executa até a **próxima linha de C** (só no modo C/Jogos) |
| Quadro | — | executa um quadro inteiro (1/60 s) |
| ⟲ Reset | — | reinicia a máquina; o programa continua carregado e a RAM volta ao estado inicial |

A **velocidade** (10 % a 400 %) fica no cabeçalho da tela. Em 10 % você vê um jogo em câmera lenta.

## O que mudou em cada passo

Depois de **Passo**, **Passo a passo**, **Passo C** ou **Quadro**, a IDE compara a máquina antes e depois e destaca:

- na aba **CPU**: os registradores alterados (borda e valor em laranja), as flags que trocaram de valor (contorno) e os bytes da pilha escritos;
- na aba **Memória**: cada byte escrito pelo passo, em **laranja forte**; com **seguir escritas** marcado, a janela pula sozinha para a região onde a instrução escreveu;
- nas duas abas, a faixa **Mudou neste passo** resume tudo em texto: `A: $00 → $05`, `Z: 0 → 1`, `[$0010]: $00 → $64`, e também as escritas nos dispositivos (`PPU $6005 ← $3F`).

Durante a execução em tempo real o destaque volta a ser o "alterado desde a última atualização" (laranja claro).

## Painéis maiores

O botão **⤢ Ampliar** (no canto das abas de inspeção) dá aos painéis CPU, Memória, PPU etc. uma **coluna própria**, com letra maior; em telas mais estreitas eles ocupam a largura toda, abaixo do editor e da tela. **⤡ Compactar** volta ao leiaute de duas colunas. Na aba **Memória** escolha quantas linhas ver (16, 32 ou 64 — até 1 KB de uma vez). A escolha fica salva.

Quando o programa para, a barra de estado explica o motivo: `HLT` (fim), `BRK`, breakpoint ou erro de execução (por exemplo, estouro de pilha). A linha atual fica destacada em amarelo no editor.

## Som

O navegador só permite som depois de um gesto do usuário. Clique em **🔇 Som** (ou na tela) para ligar. O áudio é gerado pela APU virtual, amostra por amostra, e tocado só com a Web Audio padrão do navegador: não carrega nenhum arquivo nem módulo extra, então funciona igual por duplo clique (`file://`), no GitHub Pages ou em qualquer hospedagem estática, sem servidor e sem erro de CORS.

## Controles

| Botão do console | Teclas |
|---|---|
| Direcional | setas ou W A S D |
| A | X ou Espaço (também K) |
| B | Z (também J) |
| START | Enter |
| SELECT | Shift |

Para trocar as teclas, clique em **⌨ Teclas** (acima da tela): escolha o botão, clique em **Trocar** e aperte a nova tecla. A configuração fica salva no navegador; **Restaurar padrão** volta à tabela acima.

Gamepads USB/Bluetooth são reconhecidos automaticamente (mapeamento padrão do navegador). Em telas de toque, o botão **🎮** mostra um joystick virtual.

As teclas só vão para o jogo **enquanto ele executa** e **o cursor não está no editor** — assim você pode digitar código normalmente.

## Arquivos

- **Salvar** baixa o código (`.c` ou `.asm`). **Abrir…** carrega `.c`, `.asm` ou um projeto `.json`.
- **Exportar** gera um projeto `.wakatta.json` (modo + nome + código), que pode ser enviado ao professor e reaberto em qualquer computador.

## Breakpoints e depuração

Clique no número de uma linha para marcar um breakpoint (bolinha vermelha). Em C, o breakpoint vale para a primeira instrução gerada para aquela linha. Veja o capítulo [20 — Depuração](20-depuracao.md).

## Problemas comuns

| Sintoma | Causa provável |
|---|---|
| Nada acontece ao apertar as setas | clique na tela do console (o foco estava no editor) e verifique se o programa está executando |
| Sem som | clique em 🔇 Som; verifique o volume do sistema |
| "Escrita em ROM ignorada" | o programa tentou escrever em $8000–$FFFF (dados constantes) |
| "Estouro de pilha" | recursão profunda demais ou PHA sem PLA correspondente |
| O jogo ficou lento | o laço do jogo passou de 29 868 ciclos por quadro (capítulo 17) |
