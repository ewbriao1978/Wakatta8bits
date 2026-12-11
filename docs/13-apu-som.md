# 13. APU — o processador de som

A APU sintetiza o som **amostra por amostra**, em JavaScript puro, a partir dos registradores. Nenhum arquivo de áudio é usado: toda música e todo efeito dos exemplos e jogos é gerado pelo programa.

## Canais

| Canal | Base | Forma de onda | Uso típico |
|---|---|---|---|
| Pulse 1 | $6040 | quadrada, ciclo de trabalho 12,5/25/50/75 % | efeitos, melodia |
| Pulse 2 | $6048 | quadrada | melodia (usado pelo sequenciador `music_play`) |
| Triangle | $6050 | triangular | baixo, efeitos graves |
| Noise | $6058 | ruído (registrador de deslocamento) | explosões, percussão |

## Registradores de cada canal (base + n)

| +n | Nome | Função |
|---|---|---|
| +0 | CTRL | bits 0–3 volume · bit 4 envelope (decai) · bit 5 ruído "curto" · bits 6–7 ciclo de trabalho |
| +1 | FREQ_LO | frequência **em Hz**, byte baixo |
| +2 | FREQ_HI | frequência em Hz, byte alto |
| +3 | LENGTH | duração em quadros (0 = toca até parar) |
| +4 | ENV_RATE | quadros por degrau do envelope |
| +5 | SWEEP | variação da frequência por quadro, em Hz, com sinal (−128..127) |
| +6 | TRIGGER | escrever qualquer valor inicia a nota |
| +7 | STATUS | leitura: 1 enquanto o canal toca |

Globais: `$6060` ENABLE (bits 0–3 habilitam cada canal) e `$6061` MASTER (volume geral 0–15).

**Melhoria didática**: a frequência é escrita diretamente em Hz (lá = 440). No hardware original ela é um *período* calculado a partir do clock.

## Exemplo em Assembly

    LDA #$8C        ; duty 50 %, volume 12
    STA $6040
    LDA #<440
    STA $6041
    LDA #>440
    STA $6042
    LDA #30         ; meio segundo
    STA $6043
    LDA #1
    STA $6046       ; toca

Exemplo completo: **15 — Som: tocando uma escala**.

## Em C

    sound_play(CH_PULSE1, NOTE_A4, 12, 30);   /* canal, Hz, volume 0–15, quadros */
    sound_envelope(CH_NOISE, 1);              /* decai 1 degrau por quadro */
    sound_play(CH_NOISE, 2000, 15, 15);       /* explosão */
    sound_sweep(CH_PULSE1, 25);               /* frequência sobe 25 Hz por quadro */

### Música

    int melodia[] = { NOTE_C5, 8, NOTE_E5, 8, NOTE_G5, 16, REST, 8, 0, 0 };
    music_play(melodia, 1);      /* 1 = repetir */

A música é uma lista de pares {frequência, duração em quadros} terminada por {0, 0}. O sequenciador toca no **Pulse 2** e é atualizado automaticamente por `wait_vblank()`. Exemplo: C **10 — Som e música**.

## Como o som é gerado

A cada quadro a máquina gera 1/60 s de amostras (735 a 44 100 Hz) e as entrega ao navegador, que as agenda em sequência como pequenos blocos de áudio (Web Audio, `AudioBufferSourceNode`). Não há AudioWorklet nem arquivo extra a carregar, por isso o som funciona até em `file://` e no GitHub Pages sem problemas de CORS. Por isso também:

- o som fica sincronizado com o vídeo;
- em velocidade 25 % o som também desacelera (e fica com lacunas);
- nos testes automáticos o áudio é verificado contando cruzamentos por zero (a frequência medida bate com a programada).

## Painel Áudio

Mostra, para cada canal, se está tocando, a frequência, o ciclo de trabalho, o volume (barra) e a duração restante, além da forma de onda do último quadro.
