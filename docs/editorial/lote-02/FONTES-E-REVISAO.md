# Lote 02 — registro de revisão e fontes

## Base editorial

Cinco dossiês `cerne-intro-{functions,scope,objects,addresses,files}.cerne-lesson.json` de `briefs.zip`. Contrato `cerne-content-revision` 1 e exemplos do repositório Cerne, `docs/editorial/REVISOES.md`, esquema e catálogo `src/content/debugDemos/index.ts` (main `634a081`). Os hashes são copiados dos dossiês, nunca recalculados. Referências antigas foram preservadas; esta verificação não é auditoria de todas as páginas anteriormente citadas.

## Afirmações novas ou esclarecidas

### Funções
- Parâmetros de tipo int recebem os valores dos argumentos; o parâmetro por valor é outro objeto. A declaração torna conhecida a interface antes do uso. Uma função void pode ter efeitos e `return;` encerra a chamada. Separar retorno de exibição permite reaproveitar a regra.
  - https://en.cppreference.com/cpp/language/function
  - https://en.cppreference.com/cpp/language/return
- O tipo de retorno isolado não distingue overloads comuns. O diagrama de chamadas não garante localização de parâmetros na pilha ou custo: distinção entre o modelo abstrato e a execução otimizada.
  - https://en.cppreference.com/cpp/language/function
- Analogia limitada com TypeScript: funções também têm parâmetros e retorno, mas tipos de C++ governam a compilação nativa; não equiparar int a number, nem a cópia de um objeto C++ a uma referência de objeto JS.
  - https://www.typescriptlang.org/docs/handbook/functions.html
  - https://www.typescriptlang.org/docs/handbook/2/objects.html
- Atividade: valores e linhas conferidos na demonstração `funcoes` do catálogo Cerne; a execução GDB fica para integração.

### Escopo
- Escopo diz respeito à declaração e busca do nome; lifetime ao período em que um objeto existe. Variáveis internas podem ocultar nomes externos. Os ints locais simples do exemplo deixam de existir ao final do bloco, mas não se afirma que a memória física seja apagada. Um namespace agrupa declarações; `::` qualifica o nome, não cria busca dinâmica de objetos.
  - https://en.cppreference.com/cpp/language/scope
  - https://en.cppreference.com/cpp/language/namespace
  - https://en.cppreference.com/cpp/language/lifetime
- A inclusão de um header e a qualificação de nomes resolvem problemas distintos; `using namespace std` não substitui a declaração de cout. `import` de TS/ES modules não equivale a #include.
  - https://en.cppreference.com/cpp/preprocessor/include
  - https://www.typescriptlang.org/docs/handbook/2/modules.html
- Atividade: recorte do catálogo `condicoes-loops`; observar nomes locais em cada iteração.

### Objetos
- Cada instância tem os próprios membros de dados não estáticos neste exemplo. Struct e class declaram tipos de classe; o acesso padrão é público ou privado respectivamente. Métodos não estáticos operam no objeto escolhido. A restrição de acesso não garante invariantes por si só; a regra de stamina/vida vale para o domínio pequeno e não negativo declarado, não para qualquer int.
  - https://en.cppreference.com/cpp/language/class
  - https://en.cppreference.com/cpp/language/access
  - https://en.cppreference.com/cpp/language/data_members
- Interface TS descreve tipo, não cria instância; struct C++ comum define tipo concreto. Não confundir controle de acesso com segurança de memória.
  - https://www.typescriptlang.org/docs/handbook/2/objects.html
- Atividade: `construcao-destruicao`, somente no corpo do construtor, mudança de level de 1 para 2. O texto rotula construtores/herança como antecipação, sem cobrá-los.

### Endereços
- Distinguir ponteiro e objeto apontado; `*p` designa o alvo válido, `p->hp` equivale a `(*p).hp` para ponteiro bruto apropriado. Atribuir ao ponteiro pode mudar o alvo; atribuir através da referência modifica o objeto ao qual está vinculada. A validade do alvo depende da duração de vida, não apenas de não ser nulo. Uma referência não exige armazenamento próprio na implementação.
  - https://en.cppreference.com/cpp/language/pointer
  - https://en.cppreference.com/cpp/language/reference
  - https://en.cppreference.com/cpp/language/reference_initialization
  - https://en.cppreference.com/cpp/language/operator_member_access
  - https://en.cppreference.com/cpp/language/lifetime
- Atividade: `ponteiros-referencias`, com a sequência concreta do catálogo; não executar a variante de acesso inválido sugerida pelo catálogo. Não usar números fixos de tamanho de ponteiro, endereço ou custo.

### Arquivos
- Declaração e definição; nome do parâmetro pode ser omitido em declaração simples. #include disponibiliza o conteúdo do header no modelo tradicional, não adiciona o .cpp ao build. Guarda de inclusão age no pré-processamento. Para a função comum não inline, um header declara e um .cpp define. Ligação reúne as partes; não executar binário antigo depois de falha.
  - https://en.cppreference.com/cpp/language/function
  - https://en.cppreference.com/cpp/language/definition
  - https://en.cppreference.com/cpp/preprocessor/include
  - https://gcc.gnu.org/onlinedocs/gcc/Overall-Options.html
  - https://learn.microsoft.com/en-us/cpp/build/reference/fe-name-exe-file
- Os três arquivos da aula foram compilados com GCC local. Saída 15; ao omitir damage.cpp, houve `undefined reference to damage(int)`; ao modificar base+5 para base+7 e reconstruir, saída 17. O comando MSVC está documentado, mas não foi executado aqui. Atividade GDB: `funcoes`, abas e chamada através de três arquivos confirmadas no catálogo.

## Unreal Engine

Os trechos são C++ padrão em um módulo e logging simples; não introduzem reflexão, classes de engine, GC, plugins ou APIs novas não necessárias. Os usos gerais de `UE_LOG`, `LogTemp`, `Display`, `TEXT` e `%d`, bem como a organização em módulos e pastas, foram consultados nestas páginas oficiais:
- https://dev.epicgames.com/documentation/unreal-engine/logging-in-unreal-engine
- https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-modules

As páginas retornaram a documentação 5.9. As URLs parametrizadas `application_version=5.8` não abriram nesta consulta; são mantidas nas referências das aulas para a baseline do curso. A compatibilidade dos trechos com UE 5.8.4 **não foi demonstrada por compilação**. Confirme pelos headers e pelo projeto real, especialmente logging. Não se pressupõe reflexão automática para structs comuns nem equivalência de ponteiros brutos com referências a UObjects. As práticas Blueprint antigas não foram reexecutadas.

## Contrato editorial e avaliação

- Nenhum identificador original removido, nenhuma figura programática nem laboratório substituído. Não alteramos currículos, pré-requisitos ou conceitos. Não alteramos o contrato de saídas/casos/requisitos de exercícios antigos. A API de revisão não permite alterar o laboratório em si; não modificamos seu conteúdo.
- Corrigimos etiquetas de questões quando a etiqueta antiga não correspondia ao conteúdo. A cobertura reconstruída mantém ao menos duas questões de domínio por conceito. Tentativas anteriores mantêm seus metadados; não recalcular.
- Os exercícios debug preservam a natureza do defeito e evitam comentários que revelam a correção. Os implement mantêm responsabilidades explícitas e retornos provisórios quando necessário. Validação local com -Werror não prova que o aluno implementará a regra sem hardcode; a revisão do código continua pertinente.
- Revisão assistida por IA, sem parecer humano independente. Não atribuímos uma nota de mérito. O portão Cerne real, o navegador Windows e a validação no Mac permanecem pendentes.
