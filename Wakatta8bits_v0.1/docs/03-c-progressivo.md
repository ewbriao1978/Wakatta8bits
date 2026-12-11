# 3. Wakatta C — subconjunto progressivo

O compilador transforma código C educacional em Wakatta Assembly e então utiliza o mesmo assembler e a mesma CPU. A meta é revelar a tradução entre abstrações, não substituir um compilador industrial.

## Recursos da versão inicial
- `int main() { ... }`
- declarações `int` e `char` locais (armazenamento estático em endereços de RAM)
- atribuição de variáveis
- expressões com literal ou variável à esquerda e literal à direita
- `if/else` e `while` com comparação simples
- `return`
- biblioteca gráfica: `screen_clear(c)`, `draw_pixel(x,y,c)`, `draw_rect(x,y,w,h,c)`

## Exemplo
```c
int main() {
    screen_clear(10);
    draw_rect(32, 40, 180, 100, 220);
    return 0;
}
```

## Limitações conhecidas
O parser é pequeno e não implementa a gramática completa de C. Nesta etapa, chamadas de biblioteca aceitam argumentos literais; expressões complexas, funções definidas pelo usuário, arrays, ponteiros, structs, strings, `for` e tipos completos ainda não fazem parte do subconjunto. O código gerado é exibido no console para que a turma compare C e Assembly.
