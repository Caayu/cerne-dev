# Cerne — lote 07: revisão de mérito assistida

Base dos dossiês: briefs.zip, exportados antes do lote 01. A comparação GitHub entre 1fc1bd0 e e26d19e5c2058127b3beaf731dee23e7c5a8c6e8 retornou 80 arquivos alterados, nenhum referente aos três IDs ou ao schema. A confirmação definitiva de compatibilidade é o importador oficial, não esta comparação.

## Generic Design

- Requisitos de expressões não são executados; parâmetros locais de requires-expression servem à notação; requisitos compostos aplicam a restrição ao tipo de `decltype((expressão))`: [N4861 expr.prim.req](https://timsong-cpp.github.io/cppwp/n4861/expr.prim.req).
- A ordenação de restrições depende de normalização e identidade dos átomos; a composição com concept nomeado permite a relação demonstrada no exemplo de parâmetros equivalentes. Não é equivalência matemática geral: [N4861 temp.constr.order](https://timsong-cpp.github.io/cppwp/n4861/temp.constr.order). Teste negativo compilado: a requires-expression independente torna ambíguo o exemplo modificado em GCC e Clang.
- Substituição inválida na assinatura e erro no corpo selecionado são distintos: [N4861 temp.deduct](https://timsong-cpp.github.io/cppwp/n4861/temp.deduct). O teste de corpo rejeitado foi realizado isoladamente.
- `std::integral` consulta a categoria integral: [N4861 concepts.arithmetic](https://timsong-cpp.github.io/cppwp/n4861/concepts.arithmetic).
- `TArray::Num()` é const e retorna `SizeType`: [Epic TArray](https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Core/TArray?application_version=5.8). A busca retornou o conteúdo indexado da página 5.8 e a assinatura de Num; a abertura direta falhou. Confirmar no header instalado. O helper é código didático, não API da Epic. Não verificado com UBT ou UHT.

## Metaprogramming

- Classificação de referência versus integral e bool como integral: [N4861 meta.unary.cat](https://timsong-cpp.github.io/cppwp/n4861/meta.unary.cat), [basic.fundamental](https://timsong-cpp.github.io/cppwp/n4861/basic.fundamental).
- `remove_cvref` combina remoção de referência e de cv de nível superior: [N4861 meta.trans.other](https://timsong-cpp.github.io/cppwp/n4861/meta.trans.other). O trait não altera o objeto original.
- Ramo descartado em template não é instanciado nas condições descritas; análise de sintaxe e nomes não dependentes continua aplicável: [N4861 stmt.if](https://timsong-cpp.github.io/cppwp/n4861/stmt.if). Teste negativo substituiu `if constexpr` por `if`.
- Função constexpr versus inicialização constante e chamadas imediatas: [N4861 dcl.constexpr](https://timsong-cpp.github.io/cppwp/n4861/dcl.constexpr), [expr.const](https://timsong-cpp.github.io/cppwp/n4861/expr.const). O padrão não promete a seção de memória nem um tempo de execução específico.
- Aplicação em módulo Unreal: `TArray` e sua contagem consultados na busca acima; o código de descontos é um exemplo nosso, não uma rotina da engine. Não compilado.

## Memory Layout

- Alinhamento e sizeof de objetos completos e arrays: [N4861 basic.align](https://timsong-cpp.github.io/cppwp/n4861/basic.align), [expr.sizeof](https://timsong-cpp.github.io/cppwp/n4861/expr.sizeof). Tamanhos 24 e 16 observados localmente; não são garantidos por C++.
- Overflow com sinal e larguras de tipos: [N4861 basic.fundamental](https://timsong-cpp.github.io/cppwp/n4861/basic.fundamental). Soluções antigas passaram a alargar aritmética antes de somar ou multiplicar, para as toolchains de int de 32 bits; contratos e starters intactos.
- Separação de dados para reduzir interferência e constante de implementação: [cppreference — hardware interference sizes](https://en.cppreference.com/w/cpp/thread/hardware_destructive_interference_size). Não foi medido custo de coerência nem observado contador físico neste lote. As hipóteses de false sharing devem ser verificadas no Performance Lab.
- Cobertura de linhas: dedução aritmética original no modelo definido. O oráculo independente enumera bytes para cada acesso e conta índices distintos. 50 conjuntos de entrada determinísticos por compilador (100 execuções sob UBSan). O resultado não é cache miss ou tráfego real. A implementação linear é válida porque começo e fim dos intervalos crescem para stride positivo e largura fixa.
- A aplicação Unreal compara tipos comuns, não structs refletidas. `Num()` conta elementos, não capacidade alocada. Não foi compilada nem executada.

## Limitações e decisões

- Revisão incremental, preservando todos os blocos originais, com adições e ajustes pontuais. Não removemos figuras, labs, práticas, starters ou contratos antigos. As etiquetas de conceitos foram corrigidas; não recalcular histórico.
- As três aulas mantêm todas as questões originais, com as respostas preservadas; foram acrescentadas questões abertas e verificações contextualizadas. Generic Design recebe também uma questão de compreensão de seleção de overload. Parte do feedback genérico legado permanece: não é uma auditoria exaustiva de todos os distratores.
- A atividade de abstrações investiga otimização, não prova regras de subsumption. Nenhum benchmark foi rodado.
- Compilação local de C++ padrão e verificação auxiliar de hashes, alvos, IDs, cobertura e contratos. Não foi executado o schema oficial/importador, navegador, GDB, Windows, Mac nem Unreal. O código instalado e o relatório final devem refletir quaisquer correções da integração.
- Testes de saída não provam técnica nem ausência de comportamento indefinido em geral. Os novos exercícios variam entradas e resultados; revisão do código continua necessária.
- Documentação Epic 5.8 de Coding Standard e logging não abriu diretamente. Evitamos usar UE_LOG ou APIs não confirmadas. Não considerar mérito independente aprovado.
