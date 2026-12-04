# Cerne — lote 05: revisão de mérito assistida por IA

**Base editorial:** dossiês reais de `briefs.zip`, formato `cerne-content-revision` 1, baseline C++20/Unreal 5.8. Main confirmada em `8b44d4edeb5c13c17347f27b11d67a73b3d28eb4` antes desta entrega. Os hashes de `expects` foram copiados dos dossiês. A Cerne deve confirmar conflitos contra a árvore atual; não recalcular hashes para forçar o import.

## Estratégia

Preservar as seções, figuras, laboratórios, comentários de starters, questões e evidências existentes. As substituições de seções incluem os blocos originais; os acréscimos foram feitos em torno deles. Não removemos contratos antigos de exercícios nem alteramos casos de teste. O starter de `ex-reserve` foi ajustado para não acumular previamente a soma, que já era objeto da instrução posterior. As questões e flashcards selecionados tiveram as etiquetas corrigidas para corresponder ao conhecimento efetivamente avaliado. O histórico anterior permanece como está.

## Fontes consultadas e relação com as mudanças

### 1. Polimorfismo a fundo

- [cppreference — virtual](https://en.cppreference.com/cpp/language/virtual): conferida a seção sobre construção/destruição, despacho não qualificado e chamado explicitamente qualificado. A nova explicação separa resolução de sobrecarga e seleção da implementação virtual final. Vtable é detalhe de implementação, não garantia do padrão. Reforço do contrato de destruição polimórfica no caso usual de hierarquia; não se transfere automaticamente a prática de `delete` para objetos gerenciados pela Unreal.
- [Epic — AActor 5.8](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/AActor?application_version=5.8): confirmada a assinatura protegida `virtual void BeginPlay()` e sua finalidade. Fragmentos com override e Super são ilustrativos, dependem da classe gerada e não foram compilados com UBT.
- O exercício `ex-attack-reference` verifica dois tipos concretos por uma interface sem cópia. Atividade `benchmark/npcs`: controle de entrada, plano, flags e localidade antes de inferir causas; nenhuma medição de desempenho foi inventada ou executada nesta revisão.

### 2. STL — containers, iteradores e algoritmos

- [cppreference — vector](https://en.cppreference.com/cpp/container/vector) e [push_back](https://en.cppreference.com/cpp/container/vector/push_back): conferidas regras de invalidação, em particular end antigo mesmo sem realocação e invalidação geral quando ocorre realocação.
- [cppreference — reserve](https://en.cppreference.com/cpp/container/vector/reserve): reserva de capacidade, não criação de elementos; crescimento e limites. Não existe fator universal de crescimento de vector.
- [cppreference — unordered_map](https://en.cppreference.com/cpp/container/unordered_map) e [find](https://en.cppreference.com/cpp/container/unordered_map/find): consulta sem inserção, complexidade média e pior caso e distinção entre invalidação de iteradores e referências no rehash.
- [Epic — TArray 5.8](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Core/TArray?application_version=5.8): conferida definição de IsValidIndex; a coleção possui contratos próprios de armazenamento e invalidação. O fragmento de Unreal foi rotulado como ilustrativo, não compilado.
- O novo exercício valida lookup presente/ausente sem mutação e a atividade usa as ferramentas reais `memoria/vector-crescimento` e `benchmark/busca-entidade`. Os textos são instruções de investigação, não resultados de benchmark.

### 3. Undefined behavior

- [cppreference — UB](https://en.cppreference.com/cpp/language/ub): definição, relação com otimização, overflow com sinal e leitura não inicializada no baseline C++20.
- [cppreference — operadores aritméticos](https://en.cppreference.com/cpp/language/operator_arithmetic): overflow com sinal e modularidade de unsigned; a regra refere-se ao tipo efetivo da operação após promoções. Não se deduz validade de índice a partir de aritmética modular.
- [Clang — UBSan](https://clang.llvm.org/docs/UndefinedBehaviorSanitizer.html): classes de verificações, diagnóstico de overflow e flags para impedir recuperação. Resultados limpos referem-se ao caminho executado e às verificações ativas. O exercício de cura valida o domínio antes da subtração e limita antes da soma; não se executou UB deliberadamente. O caso extremo pressupõe int de pelo menos 32 bits (ambientes Cerne estudados).
- [Epic — TArray 5.8](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Core/TArray?application_version=5.8): consulta de índice anterior à leitura. A função ilustrativa não assegura segurança concorrente ou lifetime.
- Nova prática `field-guarded-sanitizer`: instrumentar exclusivamente a solução válida, sem impor que sanitizers detectem todos os defeitos; registrar bloqueio caso o runtime de UBSan não exista.

### 4. Debugging nativo

- [GDB — Continuing and Stepping](https://sourceware.org/gdb/current/onlinedocs/gdb.html/Continuing-and-Stepping.html): conferidos step, next, finish e restrições; outro evento pode interromper o comando. O manual consultado é o disponível atualmente; o comportamento concreto precisa ser conferido no GDB da Cerne.
- [GDB — Backtrace](https://sourceware.org/gdb/current/onlinedocs/gdb.html/Backtrace.html): frames recuperáveis e limites de informação em código otimizado; a presença de frames observados não garante layout físico específico.
- [Relatório da Cerne sobre identidade](https://github.com/Caayu/cerne-dev/blob/00b4000450d6688682d52318a6de0979cdab3339/docs/debugger-identidade/RELATORIO.md): comportamento do Workbench, identidade por declaração e histórico de snapshots. `funcoes` e `condicoes-loops` usam os IDs fornecidos no dossiê; as observações referem-se aos programas reais. No exemplo de regressão, um caso de dano zero não distingue aplicação simples da dupla.
- [Epic — AActor 5.8](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/AActor?application_version=5.8): BeginPlay como ponto de extensão. Código ilustrativo; não foi executado nem depurado no editor.

## Limites e verificação independente

- As fontes acima foram consultadas para os pontos novos e corrigidos. Isso não equivale a uma revisão independente de cada afirmação, de todos os recursos antigos ou da documentação completa das referências herdadas.
- Sem execução do importador oficial, sem MSVC, sem navegador, sem GDB local, sem Unreal e sem validação Mac nesta entrega. As instruções das atividades, benchmarks e práticas não são evidências de sua execução. Os exemplos e soluções C++ padrão foram efetivamente executados com GCC/Clang conforme `VALIDACAO-LOCAL.txt`; o caso de cura também com UBSan.
- Não alteramos o currículo, as definições de conceitos, o conteúdo dos laboratórios programáticos, perguntas de entrevista, nem os modelos do Debugger. Uma revisão do mérito dos componentes preservados ainda é necessária.
- A nova prática de Unreal problemática do lote 03 e o aviso Clang naquela prática permanecem no backlog, fora deste lote. Não aplicar uma segunda release sobre os ZIPs antigos: partir do conteúdo instalado e de dossiês atualizados.
