# Lote 03 — revisão técnica e fontes

## Base e método

Os cinco dossiês JSON fornecidos pelo aluno são a base das alterações. O conteúdo original foi preservado quando não era necessário alterá-lo. As revisões corrigem explicações, resumos, questões, exercícios pontuais e atividades; não representam uma nova autoria integral de cada aula. Os hashes são copiados dos dossiês, nunca recalculados. A verificação local das revisões não julga a correção de todo o conteúdo original, inclusive diagramas implementados em TSX, questões e snippets mantidos sem alteração.

## 1. Pipeline de build

- [Microsoft — LNK2019](https://learn.microsoft.com/en-us/cpp/error-messages/tool-errors/linker-tools-error-lnk2019): um símbolo referenciado não foi encontrado na ligação; causas incluem assinatura divergente, artefato não fornecido e visibilidade. Use o diagnóstico para formular hipóteses, não deduza automaticamente que não há nenhuma definição no disco.
- [Microsoft — opções do DUMPBIN](https://learn.microsoft.com/en-us/cpp/build/reference/dumpbin-options): inspeção de símbolos e exportações. Os testes locais usaram nm, não DUMPBIN.
- [cppreference — definitions and ODR](https://en.cppreference.com/cpp/language/definition) e [inline](https://en.cppreference.com/cpp/language/inline): uma definição requerida de função/variável não-inline de ligação externa; condições para várias definições inline. Não há promessa de diagnóstico em todo caso, nem ordem de inlining. Separar fases de tradução da implementação física do compilador.
- Evidência própria: compilações separadas de main.cpp e player.cpp com GCC e Clang, símbolo U em main.o, T em player.o, falha esperada ao omitir player.o e saída HP: 70 ao incluí-lo. Veja VALIDACAO-LOCAL.txt.

## 2. Tipos e memória

- [cppreference — sizeof](https://en.cppreference.com/cpp/language/sizeof): operando não avaliado, tamanho do tipo estático e representação com padding.
- [cppreference — fundamental types](https://en.cppreference.com/cpp/language/types): mínimos e dependência de implementação; distinguir LLP64 e LP64.
- [cppreference — implicit conversions](https://en.cppreference.com/cpp/language/implicit_conversion): conversão numérica não equivale a reinterpretar bits; divisão inteira antes da conversão de atribuição; float para inteiro depende da faixa representável.
- [cppreference — memcpy](https://en.cppreference.com/cpp/string/byte/memcpy) e [bit_cast](https://en.cppreference.com/cpp/numeric/bit_cast): leitura/cópia de representação para o caso adequado. O exercício conta bytes não nulos de uint32_t inicializado com 256 em alvos de byte de 8 bits; não depende da ordem de bytes. A execução local confirmou 1. Não deduzir tempo de execução só a partir de sizeof.
- A questão de ponto flutuante explicita IEEE 754 binary32, arredondamento ao mais próximo e armazenamento a cada frame. Tolerância não é uma regra universal para comparação; depende da unidade e objetivo.

## 3. Storage, stack, heap e lifetime

- [cppreference — storage duration](https://en.cppreference.com/cpp/language/storage_duration): quatro categorias, inicialização de static local e thread_local. Stack e heap são conceitos de implementação, não correspondência obrigatória com categorias do padrão.
- [cppreference — lifetime](https://en.cppreference.com/cpp/language/lifetime): armazenamento alinhado e inicialização, lifetime de classe termina no início da chamada do destrutor, liberação ou reutilização do armazenamento; há regras especiais durante construção e destruição. Não confundir saída lexical com liberação ou com bytes apagados.
- [Clang — AddressSanitizer](https://clang.llvm.org/docs/AddressSanitizer.html): detecção de classes de erros de memória, limitações e opções de stack-use-after-return. Nenhum resultado de sanitizer prova ausência de UB. Atividades de falhas deliberadas exigem ambiente isolado e binário instrumentado; não executar variantes sem instrumentação.

## 4. Ponteiros e referências

- [cppreference — reference initialization](https://en.cppreference.com/cpp/language/reference_initialization): referência lvalue a const e temporários, exceções à extensão de lifetime; parâmetro ligado ao temporário até fim da expressão completa.
- [cppreference — lifetime](https://en.cppreference.com/cpp/language/lifetime): referência pode sobreviver ao alvo. Null check não prova validade; IsValid da engine não valida endereço cru arbitrário.
- Evidência própria: cópia 100, view const 70 e objeto original 70, em dois compiladores. Const no caminho não implica imutabilidade do objeto original.

## 5. Classes e objetos

- [cppreference — constructors and member initializer lists](https://en.cppreference.com/cpp/language/constructor): bases e membros inicializados antes do corpo; ordem determinada pelas declarações e regras de bases. A política de máximo negativo de Health é decisão pedagógica de domínio, não regra do C++.
- [cppreference — destructors](https://en.cppreference.com/cpp/language/destructor): sequência de destruição de subobjetos, destrutor virtual e deleção polimórfica; não prometer sintoma para código inválido.
- [cppreference — virtual function](https://en.cppreference.com/cpp/language/virtual): seleção de implementação e limites durante construção/destruição. Vtable é mecanismo de implementação; não é garantia de layout, instruções ou custo. Devirtualização pode permitir inlining. Medir em vez de assumir que milhares de chamadas são sempre desprezíveis.
- Evidência própria: solução de e-health-invariant e programa de combate continuam com a saída anterior sob GCC/Clang após normalização do máximo negativo; os casos antigos não exercitam valor negativo, a questão nova testa o raciocínio, e a política deve ser conferida no navegador e em revisão de mérito.

## Unreal: pendências explícitas

As URLs versionadas `application_version=5.8` de [Object Pointers](https://dev.epicgames.com/documentation/en-us/unreal-engine/object-pointers-in-unreal-engine?application_version=5.8), [Actor Lifecycle](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-actor-lifecycle?application_version=5.8) e [Unreal Build Tool](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-build-tool-in-unreal-engine?application_version=5.8) não abriram na consulta. Os resultados de pesquisa da documentação sem versão fixada eram da 5.9; não são prova de compatibilidade com a 5.8.4. Foram evitadas novas dependências de API, prescrições absolutas sobre a engine e afirmações sobre detalhes internos não confirmados. Os snippets existentes são rotulados como ilustrativos, não compilados nesta revisão. A cadeia UBT/UHT, GC/rastreio de referências, estado de Actor destruído, CDO e BeginPlay/Super precisam de conferência específica na 5.8.4, idealmente lendo os headers/código da engine instalada e executando os casos relevantes.

## Decisões e pendências editoriais

- Não criar conceitos, alterar currículo, mudar ids existentes, alterar questões de entrevista, remover figuras ou laboratórios. Alguns pontos de rubrica continuam sem maximização intencional (ordem de seções e cobertura de object-files por exercício: a prática real usa arquivos e artefatos separados, não simulação em exercício de arquivo único).
- Os contratos de exercícios existentes e evidências de práticas antigas foram preservados. Três práticas antigas ficam opcionais e explicitamente históricas; novas práticas corrigem as expectativas de evidência. A nova evidência pode reabrir praticada.
- A cobertura por questões de domínio permaneceu >=2 por conceito nas cinco aulas. Ainda é necessário conferir a correspondência semântica de todas as etiquetas e alternativas antigas, e rever mérito técnico com uma segunda leitura independente.
- Os exemplos completos enviados foram executados localmente. Não houve execução do validador oficial, do Sandbox, do navegador ou do UBT. Nem todos os programas antigos foram retestados. Nenhuma garantia de nota estrutural 100 ou de revisão humana concluída.
