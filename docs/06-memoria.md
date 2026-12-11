# 6. Memória

A CPU enxerga **65 536 endereços** ($0000–$FFFF), cada um com um byte. Nem todos são RAM: alguns são ROM, outros são registradores de dispositivos.

## Mapa de memória

| Faixa | Região | Uso |
|---|---|---|
| $0000–$00FF | **Página zero** | variáveis rápidas e ponteiros. O runtime do C usa $00–$1F |
| $0100–$01FF | **Pilha** | endereços de retorno, registradores salvos, parâmetros e locais do C |
| $0200–$02FF | **Cópia da OAM** | convenção: 64 sprites × 4 bytes, enviados à PPU por DMA |
| $0300–$5FFF | **RAM geral** | dados do programa; as globais do C começam em $0300 |
| $6000–$603F | **PPU** | vídeo |
| $6040–$607F | **APU** | som |
| $6080–$608F | **Entrada** | controles e teclado |
| $6090–$60FF | **Sistema** | contador de quadros, números aleatórios, console |
| $6100–$7FFF | **Reservado** | lê 0; escrita é ignorada e gera aviso |
| $8000–$FFF9 | **ROM** | programa e dados constantes; escrita bloqueada com aviso |
| $FFFA–$FFFF | **Vetores** | NMI, RESET, IRQ |

## Por que a página zero é especial

`LDA $10` ocupa **2 bytes** e custa 3 ciclos; `LDA $3010` ocupa **3 bytes** e custa 4. Além disso, os modos indiretos `(zp),Y` e `(zp,X)` só aceitam ponteiros na página zero. Por isso o compilador C guarda ali seus temporários (`__t0`–`__t7` em $00–$07) e ponteiros (`__ptr` em $10, `__ptr2` em $12).

## RAM × ROM

O programa montado é gravado a partir de **$8000** (ROM). Tentar escrever na ROM não muda nada e gera o aviso `Escrita em ROM ignorada: $xxxx` — um erro comum ao usar um ponteiro errado.

Quando você aperta **Reset**, a máquina restaura **a imagem original do programa**: a ROM volta igual e a RAM volta aos valores iniciais (variáveis globais do C são copiadas da ROM para a RAM pelo código de partida `crt0`).

## Visualizando a memória

Na aba **Memória**:

- digite um endereço (`$0300`) ou use os atalhos (Pág. zero, Pilha, OAM, RAM, E/S, ROM, Vetores);
- bytes **alterados** desde a última atualização ficam laranja;
- o contorno marca o PC e o sublinhado marca o topo da pilha;
- a coluna da direita mostra os bytes como texto.

A leitura feita pelo painel **não perturba** o hardware: ler $6002 pelo painel não limpa o VBlank, e ler $6092 não sorteia um número novo.

## Como o C usa a memória

| O quê | Onde |
|---|---|
| código das funções | ROM a partir de $8000 |
| `const` (tabelas, textos) | ROM |
| variáveis globais e `static` | RAM a partir de $0300 |
| vetores locais | memória estática (como `static`) |
| parâmetros e variáveis locais simples | pilha ($0100–$01FF) |
| temporários do compilador | página zero ($00–$1F) |

A IDE informa ao compilar quantos bytes de ROM e de RAM global o programa usa.
