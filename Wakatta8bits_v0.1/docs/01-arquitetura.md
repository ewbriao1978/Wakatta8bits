# 1. Arquitetura Wakatta8bits
**Responsável pelo desenvolvimento: Prof. Dr. Eduardo Wenzel Brião**

## Objetivos
A arquitetura foi concebida para ensinar a relação entre instruções, registradores, memória, entrada/saída e subsistemas gráficos/sonoros. É inspirada conceitualmente no NES, mas possui ISA própria.

## Modelo
- CPU: dados de 8 bits.
- Endereços: 16 bits; espaço total de 65.536 bytes.
- Registradores: A (acumulador), X e Y (índices), PC (contador de programa), SP (ponteiro de pilha).
- Flags: Z (zero), N (negativo), C (carry/borrow conforme operação).
- Programa: origem padrão `$8000`.
- RAM didática geral: `$0000–$7FFF`; área de programa e ROM simulada: `$8000–$FFFF`.
- I/O mapeada em memória: `$2000–$20FF` (janela didática simplificada).

## Mapa de I/O implementado
| Endereço | Nome | Função |
|---|---|---|
| `$2000` | PPU_BG | Define cor de fundo e limpa a tela |
| `$2001` | PPU_CLEAR | Limpa framebuffer com a cor |
| `$2002` | PIXEL_X | Coordenada X |
| `$2003` | PIXEL_Y | Coordenada Y e dispara pixel |
| `$2004` | PIXEL_COLOR | Cor pendente |
| `$2005–$2009` | RECT_* | Coordenadas, dimensões e cor de retângulo |
| `$2010` | KEY | Código de tecla (leitura) |
| `$2020` | SOUND_FREQ | Frequência em Hz (byte; escala simplificada) |
| `$2021` | SOUND_ON | Controle sonoro reservado |

A PPU também expõe primitivas JavaScript internas para facilitar a evolução. A janela de memória exibida na IDE permite observar os registradores mapeados.

## Comparação com NES
O NES usa uma CPU Ricoh 2A03 baseada no 6502, PPU dedicada, APU e mapeamento de memória específico. A Wakatta8bits simplifica temporização e detalhes elétricos, adota uma ISA menor e oferece 256 índices de cor para experimentação. Portanto, é uma plataforma de ensino inspirada, não um emulador de NES nem uma réplica elétrica.
