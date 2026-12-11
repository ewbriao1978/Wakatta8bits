# 4. PPU, cores, sprites e áudio

## Framebuffer
Resolução lógica de 256 × 240. Cada pixel guarda um índice de 0 a 255 em uma paleta RGB de 256 entradas. A apresentação usa `CanvasRenderingContext2D.putImageData` e o CSS ativa `image-rendering: pixelated`.

## Paleta
A paleta é gerada matematicamente para oferecer 256 cores distintas de referência didática. Não é a paleta elétrica do NES. Uma futura revisão pode incluir uma tabela de cores fixa e editor visual.

## Tiles e sprites — evolução prevista
A referência NES usa tiles e atributos de sprite, não uma tela de pixels livres como principal modelo. O framebuffer inicial simplifica o primeiro contato. Próxima evolução recomendada:
1. memória de padrões (CHR) com tiles 8×8;
2. nametable/tilemap;
3. tabela de atributos e paletas por bloco;
4. OAM com sprites, prioridade e limites por scanline;
5. scroll por registradores de câmera.

## Áudio
A APU inicial utiliza Web Audio API e osciladores simples. O áudio só é ativado após interação do usuário, conforme as políticas dos navegadores. Próxima evolução: canais pulse, triangle, noise e DMC simplificado, envelope, duração e sequenciador musical.
