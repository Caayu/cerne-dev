import type { LabMeta } from '../types';

export const meta: LabMeta = {
  id: 'build-pipeline',
  title: 'Simulador de compilação e linking',
  lessonId: 'cpp-build-pipeline',
  objective:
    'Ver o que cada etapa do build recebe e produz, e descobrir em qual delas cada tipo de erro aparece — e por que não poderia aparecer antes.',
  simplification:
    'O pré-processador aqui é real para `#include` e `#pragma once`, mas ignora macros e condicionais. A “compilação” não gera código de máquina: ela produz apenas a tabela de símbolos, que é o que importa para o linker. Os nomes decorados seguem a Itanium C++ ABI (GCC/Clang); o MSVC decora de outra forma. As mensagens de erro são modeladas nas do GCC — o texto exato varia entre compiladores e versões. Seções, relocações e bibliotecas foram omitidas.',
  experiments: [
    {
      do: 'Com o projeto intacto, avance até **Linking**. Antes de olhar: quais object files têm símbolos indefinidos, e quem os define?',
      observe:
        '`main.o` precisa de `strike(int)` (definido em `combat.o`) e `combat.o` precisa de `applyArmor(int, int)` (definido em `damage.o`). Nenhum .cpp “viu” o outro: a conexão só acontece no linker.',
    },
    {
      do: 'Desligue **damage.cpp no build**. Em qual etapa o erro vai aparecer: compilação ou linking?',
      observe:
        'A compilação continua passando — `combat.cpp` só precisa da *declaração* de `applyArmor`, que está no header. O erro (`undefined reference`) só aparece no linking, e é reportado contra `combat.o`, não contra uma linha do seu código.',
    },
    {
      do: 'Religue damage.cpp e ative **Assinatura divergente**. O programa tem uma função chamada `applyArmor` definida. Por que o linker ainda reclama?',
      observe:
        '`applyArmor(int)` e `applyArmor(int, int)` são funções diferentes (overloads) com nomes decorados diferentes: `_Z10applyArmori` e `_Z10applyArmorii`. O linker compara nomes decorados, não nomes legíveis.',
    },
    {
      do: 'Ative **Definir no header** (sem `inline`). Quantos object files passam a conter o código de `applyArmor`?',
      observe:
        'Três: cada .cpp que inclui `damage.h` ganha uma cópia da definição. Tudo compila; o linker rejeita com `multiple definition`. Marque `inline` e veja as cópias serem fundidas em vez de rejeitadas.',
    },
    {
      do: 'Volte ao padrão e desligue **Include guards**. Abra **Pré-processamento** em `main.cpp` e conte quantas vezes `struct Damage` aparece.',
      observe:
        'Duas — `damage.h` chega via `combat.h` e de novo pelo `#include` direto. Só `main.cpp` falha (`redefinition`), e o linker nem roda. `combat.cpp` e `damage.cpp` compilam normalmente: o erro depende de *quem inclui o quê*.',
    },
  ],
};
