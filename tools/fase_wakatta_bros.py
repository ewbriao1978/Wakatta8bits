#!/usr/bin/env python3
# =============================================================================
# Wakatta8bits — Gerador da fase 1-1 de WAKATTA BROS (desenho original)
# Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
# Uso: python3 tools/fase_wakatta_bros.py   → imprime as 14 linhas da fase
# A fase é desenhada aqui com comandos simples e colada em games/09-wakatta-bros.c.
# Legenda: . vazio  # chão  B tijolo  W bloco-W (moeda)  K bloco duro
#          c moeda  G inimigo  | mastro  T topo do mastro  ~ nuvem  w arbusto
# =============================================================================
L, A = 128, 14
m = [['.'] * L for _ in range(A)]
def p(c, r, t): m[r][c] = t
for c in range(L):
    p(c, 12, '#'); p(c, 13, '#')
for a, b in [(38, 39), (70, 72), (96, 97)]:          # buracos
    for c in range(a, b + 1): p(c, 12, '.'); p(c, 13, '.')
for c in [3, 19, 35, 51, 67, 83, 99, 115]: p(c, 2, '~')            # nuvens
for c in [11, 27, 43, 59, 75, 91, 107]: p(c, 3, '~')
for c in [8, 22, 46, 62, 76, 104]: p(c, 11, "w")                 # arbustos
p(12, 8, 'W')
for i, t in enumerate('BWBWB'): p(16 + i, 8, t)
p(18, 4, 'W')
for c, h in [(24, 2), (30, 3), (34, 3)]:             # pilares
    for r in range(12 - h, 12): p(c, r, 'K')
for c in [41, 42, 43]: p(c, 7, 'c')
for c in range(48, 56): p(c, 8, 'B')
p(51, 8, 'W')
for c in range(56, 64): p(c, 5, "B")
for c in range(57, 63): p(c, 4, "c")
for c in [66, 67, 68]: p(c, 8, 'W')
for i in range(4):                                     # escada sobe e desce
    for r in range(11 - i, 12): p(84 + i, r, 'K')
for i in range(4):
    for r in range(8 + i, 12): p(90 + i, r, 'K')
for c in range(88, 90): p(c, 12, '.'); p(c, 13, '.')
for c in [99, 100, 101]: p(c, 7, 'c')
for i in range(8):                                     # escadaria final
    for r in range(11 - i, 12): p(108 + i, r, 'K')
p(120, 11, 'K'); p(120, 2, 'T')
for r in range(3, 11): p(120, r, '|')
for c, r in [(20, 11), (32, 11), (44, 11), (46, 11), (53, 7), (60, 11), (62, 11),
             (78, 11), (80, 11), (94, 11), (103, 11), (105, 11)]:
    p(c, r, 'G')
for linha in m: print('    "' + ''.join(linha) + '"')
