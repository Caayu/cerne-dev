# Lote editorial 06 — revisão de Modern C++

Base: dossiês de `briefs.zip`, exportados antes das revisões. `main` conferida em `071801731a455f24613c50ea12d7ff4936e4959b`. A comparação com `1fc1bd0` não mostrou mudanças nos arquivos TypeScript das quatro aulas nem no formato editorial, entre os arquivos retornados. O importador deve verificar todos os hashes novamente. Baseline pedagógica: C++20 e Unreal 5.8.

## Fontes e decisões por aula

### Templates e instanciação

- [N4861, dedução em chamadas](https://timsong-cpp.github.io/cppwp/n4861/temp.deduct.call) e [instanciação explícita](https://timsong-cpp.github.io/cppwp/n4861/temp.explicit), rascunho público de C++20: dedução de tipo e extensão de array por referência; disponibilização de uma instanciação e distinção entre declaração e definição. A especialização requerida precisa existir; a falha de ligação é observação dos compiladores usados, não diagnóstico exigido universalmente.
- [Function template](https://en.cppreference.com/cpp/language/function_template) e [template parameters](https://en.cppreference.com/cpp/language/template_parameters): conversões após fornecer argumento de template explícito e parâmetros de valor. Número de chamadas não determina tamanho de código; isso depende de geração, otimização e ligação.
- [TArray — Unreal 5.8](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Core/TArray?application_version=5.8): documentação de classe, tipos e membros consultada. `Num()` é quantidade de elementos. O trecho Unreal é ilustrativo, ainda não compilado.
- Prática nova: declaração no header, definição no `.cpp`, instanciação de `int`, chamada a `double` sem definição, depois fornecimento explícito de `double`. Validada com GCC e Clang. O caso sem definição não foi executado.

### Lambdas e callables

- [N4861, capturas](https://timsong-cpp.github.io/cppwp/n4861/expr.prim.lambda.capture): estado copiado e referências ao objeto externo; capturar referência não prolonga automaticamente lifetime. A cópia de um ponteiro não implica posse do alvo.
- [N4861, construção de std::function](https://timsong-cpp.github.io/cppwp/n4861/func.wrap.func.con) e [std::function](https://en.cppreference.com/cpp/utility/functional/function): alvo copiável no C++20; não prometer que armazenamento local sempre elimina alocação. O custo depende do alvo e da implementação. Chamar wrapper vazio lança `std::bad_function_call`.
- [Lambda expressions](https://en.cppreference.com/cpp/language/lambda): operador const por padrão no C++20, `mutable`, tipo concreto distinto por expressão lambda, conversão de lambdas sem captura quando a assinatura é compatível. O exemplo de estado interno usa chamadas em comandos separados para facilitar o rastreamento.
- [TArray — Unreal 5.8](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Core/TArray?application_version=5.8) documenta `FilterByPredicate` como método const que devolve novo TArray. A página individual do método não abriu integralmente; o catálogo de TArray abriu e expôs a assinatura. O exemplo não foi compilado no UBT. Não inferir segurança de callbacks adiados a partir de predicados síncronos.

### Categorias de valor e forwarding

- [N4861, referências](https://timsong-cpp.github.io/cppwp/n4861/dcl.ref), [dedução](https://timsong-cpp.github.io/cppwp/n4861/temp.deduct.call), [forward](https://timsong-cpp.github.io/cppwp/n4861/forward) e [Value categories](https://en.cppreference.com/cpp/language/value_category): referências colapsam, const se preserva, o uso direto do nome do parâmetro é lvalue. `std::forward<T>` devolve lvalue ou xvalue conforme T; não recria o prvalue nem garante lifetime ou elisão. O novo exercício diferencia const lvalue, lvalue não const e xvalue, e inclui o valor real na saída.
- [Forward — Unreal 5.8](https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Core/Forward): resultado indexado confirma o header e assinatura. A versão fixada por query não abriu nesta sessão; conferir implementação instalada antes de considerar o fragmento validado. A atividade de ponteiros/referências serve para rever identidade e ligação, não para observar forwarding diretamente.

### Tratamento de erros

- [N4861, terminate](https://timsong-cpp.github.io/cppwp/n4861/except.terminate) e [Exceptions](https://en.cppreference.com/cpp/language/exceptions): `noexcept` não prova sucesso; quando uma exceção escapa de uma função não lançadora, ocorre terminate, sem garantia geral de desenrolamento completo. Diferenciar garantia básica, forte e política de sinalização.
- [std::optional](https://en.cppreference.com/cpp/utility/optional): presença de valor não depende de ele ser zero. `std::expected` é posterior à baseline C++20. A compra do exercício calcula proposta de saldo sem mutação e não modela uma transação real de inventário.
- [Asserts da Unreal](https://dev.epicgames.com/documentation/en-us/unreal-engine/asserts-in-unreal-engine): as famílias de macros foram conferidas na documentação que abriu (5.9); o resultado indexado também indicou página 5.8, mas a URL com `application_version=5.8` não abriu integralmente. Não se atribui validação da versão 5.8 a esse acesso. O fragmento evita efeitos colaterais em check e conserva validação externa explícita; validar headers, configuração e UBT localmente.

## Preservação e validação

As seções originais foram mantidas e complementadas, com ajustes de precisão e notas de código. IDs originais, figuras, laboratórios, starters, requisitos, casos de teste e evidências de práticas existentes permanecem. Etiquetas de conceito foram corrigidas; tentativas históricas não devem ser recalculadas. Cada aula recebeu três checks, um exercício e uma questão aberta. Templates recebeu uma prática adicional. Não foi introduzido outro conceito cadastrado, nem código executável de plataforma.

Os 17 casos novos têm saídas distintas dentro de cada exercício, embora isso não prove por si só que toda solução usa a técnica exigida. O limite do exercício antigo `ex-regression-hit` (lote 05, saída PASS constante) permanece no backlog; não alteramos silenciosamente seu contrato. Para fechar essa lacuna, criar exercício adicional em futura release daquela aula com estado final observável, entradas variadas e expectativas independentes.

`VALIDACAO-LOCAL.txt`: 48 grupos positivos (12 soluções + 12 exemplos por dois compiladores) e 24 grupos de starters (12 por dois compiladores), todos aprovados segundo o critério correspondente. Foram 110 execuções positivas e 86 execuções dos starters, 196 ao todo. Starter precisa falhar em pelo menos um caso, não em todos. A prática de instanciação acrescentou quatro execuções positivas e duas falhas esperadas de ligação. Compilação com `-std=c++20 -O1 -Wall -Wextra -Werror`. O log contém os resultados negativos para conferência. A validação auxiliar de hashes, contratos e cobertura foi feita contra os dossiês.

Não houve execução do importador oficial, suíte Cerne, navegador, GDB, Performance Lab, MSVC ou UBT nesta entrega. Não houve auditoria humana independente, nem revisão exaustiva de todas as afirmações antigas contra fontes. Os links de documentação apontam às referências utilizadas, com as limitações de acesso acima. A conferência com os arquivos instalados e os headers da Unreal continua necessária. A validação local não deve ser apresentada como aprovação oficial da plataforma ou do conteúdo Unreal.
