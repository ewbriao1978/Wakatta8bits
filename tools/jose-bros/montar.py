#!/usr/bin/env python3
# =============================================================================
# Wakatta8bits — Monta games/09-jose-bros.c a partir do modelo e da arte.
# Desenvolvido por Prof. Dr. Eduardo Wenzel Brião.
# Uso: python3 tools/jose-bros/montar.py            → imprime o .c na saída
#      python3 tools/jose-bros/montar.py --gravar   → grava games/09-jose-bros.c
# Arte (pixel art original, '0'–'3') em arte.py; código do jogo em modelo.c, onde
#   {ARTE}  vira as chamadas sprite_from_text/tile_from_text geradas de arte.py;
#   {NIVEL} vira as 14 linhas da fase geradas por tools/fase_jose_bros.py.
# Para mudar a lógica do jogo, edite modelo.c (não o .c gerado) e rode com --gravar.
# =============================================================================
import os, subprocess, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import arte as A

S, T = 'sprite_from_text', 'tile_from_text'
PECAS = [
    (S, 1, A.JOSE_PARADO, 'José parado (sprites 1-4)'),
    (S, 5, A.JOSE_ANDANDO, 'José andando (5-8)'),
    (S, 9, A.JOSE_PULANDO, 'José pulando (9-12)'),
    (S, 13, A.COGUMAU, 'Cogumau (13-16)'),
    (S, 17, A.COGUMAU_ACHATADO, 'Cogumau achatado (17-20)'),
    (S, 21, A.MOEDA8, 'moeda que salta (21)'),
    (S, 22, A.BANDEIRA, 'bandeira (22-23)'),
    (T, 128, A.CHAO, 'chão (128-131)'),
    (T, 132, A.GRAMA, 'grama sobre o chão (132-133)'),
    (T, 134, A.TIJOLO, 'tijolo (134-137)'),
    (T, 138, A.BLOCO_W, 'bloco W (138-141)'),
    (T, 142, A.BLOCO_USADO, 'bloco usado (142-145)'),
    (T, 146, A.BLOCO_DURO, 'bloco duro (146-149)'),
    (T, 150, A.MOEDA16, 'moeda (150-153)'),
    (T, 154, A.NUVEM, 'nuvem (154-157)'),
    (T, 158, A.ARBUSTO, 'arbusto (158-161)'),
    (T, 162, A.MASTRO, 'mastro (162-165)'),
    (T, 166, A.TOPO, 'topo do mastro (166-169)'),
    (T, 170, A.E_AGUDO, 'letra É do nome JOSÉ (170)'),
]
arte = '\n'.join(A.emitir(f, n, a, c) for f, n, a, c in PECAS)
modelo = open(os.path.join(AQUI, 'modelo.c'), encoding='utf-8').read()
fase = subprocess.run([sys.executable, os.path.join(AQUI, '..', 'fase_jose_bros.py')],
                      capture_output=True, text=True, check=True).stdout.rstrip('\n')
saida = modelo.replace('{ARTE}', arte).replace('{NIVEL}', fase)
if '--gravar' in sys.argv:
    destino = os.path.join(AQUI, '..', '..', 'games', '09-jose-bros.c')
    open(destino, 'w', encoding='utf-8').write(saida)
    print('gravado:', os.path.normpath(destino))
else:
    sys.stdout.write(saida)
