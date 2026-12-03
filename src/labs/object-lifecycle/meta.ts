import type { LabMeta } from '../types';

export const meta: LabMeta = {
  id: 'object-lifecycle',
  title: 'Ciclo de vida de objetos e vtable',
  lessonId: 'cpp-classes-objects',
  objective:
    'Prever, linha a linha, quais construtores e destrutores rodam e em que ordem — e ver por que uma chamada virtual escolhe a função pelo objeto, enquanto uma chamada comum escolhe pelo tipo da expressão.',
  simplification:
    'Os seis programas são C++ real e a saída mostrada foi conferida contra o GCC, mas o laboratório não executa código: ele aplica as regras de ordem do padrão a uma descrição das classes. Os objetos aparecem como caixas aninhadas, sem endereços, tamanhos nem padding. `vptr` e vtable não constam do padrão C++; o desenho segue o que MSVC, GCC e Clang fazem em herança simples — a vtable real tem ainda outras entradas (informação de tipo e, na Itanium ABI, dois slots para o destrutor). No cenário de `delete` sem destrutor virtual o comportamento é **indefinido**: o que se vê é o resultado típico desses compiladores, não uma garantia. Construtores e destrutores implícitos triviais aparecem como passos, embora não gerem instrução alguma.',
  experiments: [
    {
      do: 'Em **Membros**, a lista de inicialização diz `m_stamina(), m_health()`. Antes de avançar, escreva a ordem das três linhas de construção e das três de destruição.',
      observe:
        '`Health()`, `Stamina()`, `Character()` — a ordem em que os membros foram **declarados** na classe; a lista de inicialização não muda nada. A destruição é o espelho: `~Character()`, `~Stamina()`, `~Health()`. Repare também que `hero` só fica “vivo” depois que o corpo do construtor termina.',
    },
    {
      do: 'Em **Escopos**, preveja a posição de `- rage` e `- haste` em relação a `+ regen` na saída.',
      observe:
        'Os dois destrutores rodam na chave que fecha o bloco interno — antes de `regen` existir — e na ordem inversa da construção (`rage` primeiro). `shield`, o primeiro a nascer, é o último a morrer. Nenhuma dessas chamadas está escrita no código.',
    },
    {
      do: 'Em **Herança**, observe a caixa de `blade` no primeiro passo. Quantos objetos existem dentro dela, e qual é construído primeiro?',
      observe:
        'Um `Sword` contém um `Weapon` inteiro (o subobjeto de base) e um `Grip`. Ordem: base, membros, corpo — `Weapon()`, `Grip()`, `Sword()`. Enquanto `Weapon()` roda, a parte `Sword` ainda é memória sem objeto.',
    },
    {
      do: 'Em **Chamada virtual**, acompanhe o `vptr` durante a construção de `bow`. Depois preveja o que `weapon->attack()` e `weapon->describe()` imprimem.',
      observe:
        'O `vptr` referencia primeiro a vtable de `Weapon` e só depois a de `Bow`: durante o construtor da base, o objeto **é** um `Weapon`. `attack()` é virtual e passa pela vtable do objeto (`flecha`); `describe()` não é, e o compilador a escolhe pelo tipo do ponteiro (`uma arma`), mesmo o objeto sendo um `Bow`.',
    },
    {
      do: 'Em **delete pela base**, percorra com o destrutor virtual desligado e conte quantos destrutores rodam. Ligue a chave e percorra de novo.',
      observe:
        'Sem `virtual`, só `~Weapon()` roda: `~Bow()` e `~Quiver()` nunca são chamados, e o programa está em comportamento indefinido. Com `virtual`, `delete` consulta o slot do destrutor na vtable e a sequência completa acontece: `~Bow()`, `~Quiver()`, `~Weapon()`.',
    },
    {
      do: 'Em **Slicing**, `byValue` e `byRef` chamam `w.damage()` sobre o mesmo arco. Preveja os dois números.',
      observe:
        '`10` e `15`. Em `byValue`, `w` é um objeto **novo** do tipo `Weapon`: só o subobjeto de base foi copiado e o `vptr` dele referencia a vtable de `Weapon`. Em `byRef`, `w` é outro nome para o `Bow` original. Polimorfismo exige ponteiro ou referência.',
    },
  ],
};
