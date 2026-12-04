/**
 * Fonte da revisão de demonstração: `node examples/content/cpp-copy-move.source.mjs` gera o
 * cpp-copy-move.cerne-revision.json ao lado. O `.mjs` existe só para escrever código C++ em várias linhas; quem produz uma
 * revisão pode entregar o JSON direto.
 *
 * Fatos conferidos antes de escrever (2026-12-04):
 *  - TArray: a cópia é profunda e, depois de um movimento, a origem fica vazia (documentação da Epic, versão 5.8);
 *  - MoveTemp: não compila com rvalue nem com objeto const (Engine/Source/Runtime/Core/Public/Templates/UnrealTemplate.h, UE 5.8.4);
 *  - std::move produz um xvalue; objeto movido da biblioteca padrão fica válido com estado não especificado (cppreference);
 *  - construtor de movimento implícito não é declarado se houver cópia, atribuição ou destrutor declarados (cppreference);
 *  - elisão obrigatória para prvalue desde C++17; NRVO é permitida, não obrigatória (cppreference).
 * Os `expects` são os hashes de `content export cpp-copy-move` no commit em que a revisão foi escrita.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cpp = String.raw;
const sample = (title, code, notes, extra = {}) => ({ type: 'code', context: 'cpp-standard', title, code, ...(notes ? { notes } : {}), ...extra });
const output = (title, code) => ({ type: 'code', context: 'output', title, code });
const p = (text) => ({ type: 'p', text });

const tracer = cpp`#include <iostream>
#include <utility>

struct Tracer {
    Tracer() = default;
    Tracer(const Tracer&) { std::cout << "copia\n"; }
    Tracer(Tracer&&) noexcept { std::cout << "movimento\n"; }
};

int main() {
    Tracer a;
    [[maybe_unused]] Tracer b = a;
    [[maybe_unused]] Tracer c = std::move(a);
    const Tracer d{};
    [[maybe_unused]] Tracer e = std::move(d);
}
`;

const copyVector = cpp`#include <iostream>
#include <vector>

int main() {
    std::vector<int> a{10,20};
    std::vector<int> b=a;
    b[0]=99;
    std::cout<<a[0]<<" "<<b[0]<<"\n";
    return 0;
}`;

const transfer = cpp`#include <iostream>
#include <vector>
#include <utility>

int main() {
    std::vector<int> a{7,8};
    std::vector<int> b=std::move(a);
    std::cout<<b[0]<<" "<<b[1]<<"\n";
    return 0;
}`;

const reuse = cpp`#include <iostream>
#include <vector>
#include <utility>

int main() {
    std::vector<int> a{7};
    std::vector<int> b=std::move(a);
    a={9};
    std::cout<<a[0]<<" "<<b[0]<<"\n";
    return 0;
}`;

const inventory = cpp`#include <iostream>
#include <vector>
#include <utility>
struct Inventory {
    std::vector<int> items;
};
int main() {
    Inventory a{{2,4}};
    Inventory b=a;
    b.items[0]=9;
    Inventory c=std::move(b);
    std::cout<<a.items[0]<<" "<<c.items[0]<<"\n";
}
`;

const lootStarter = cpp`#include <iostream>
#include <utility>
#include <vector>

// Conta quantas vezes um Loot foi construído por cópia.
int copies = 0;

struct Loot {
    std::vector<int> items;
    Loot() = default;
    Loot(const Loot& other) : items(other.items) { ++copies; }
    Loot(Loot&& other) noexcept : items(std::move(other.items)) {}
};

int main() {
    int n{};
    if (!(std::cin >> n) || n < 0) return 1;
    Loot dropped;
    for (int i = 0; i < n; ++i) {
        int value{};
        if (!(std::cin >> value)) return 1;
        dropped.items.push_back(value);
    }

    // Daqui em diante ninguém mais usa dropped. Faça stored ficar com os itens sem
    // que o construtor de cópia seja chamado. Não mude o contador nem a saída.
    Loot stored = dropped;

    int total = 0;
    for (int value : stored.items) total += value;
    std::cout << stored.items.size() << " " << total << " " << copies << "\n";
}
`;

const lootSolution = cpp`#include <iostream>
#include <utility>
#include <vector>

// Instrumento de diagnóstico: cada construção por cópia deixa um rastro observável.
int copies = 0;

struct Loot {
    std::vector<int> items;
    Loot() = default;
    // Cópia: duplica os elementos (custo proporcional à quantidade) e conta o evento.
    Loot(const Loot& other) : items(other.items) { ++copies; }
    // Movimento: repassa o buffer do vector. O membro tem nome, então é preciso
    // std::move para selecionar o construtor de movimento do vector.
    Loot(Loot&& other) noexcept : items(std::move(other.items)) {}
};

int main() {
    int n{};
    // Recusa entrada ausente ou quantidade negativa antes de ler os itens.
    if (!(std::cin >> n) || n < 0) return 1;
    Loot dropped;
    for (int i = 0; i < n; ++i) {
        int value{};
        if (!(std::cin >> value)) return 1;
        // Acrescenta ao fim; o vector cresce quando precisa.
        dropped.items.push_back(value);
    }

    // dropped não será mais lido: std::move permite escolher o construtor de movimento.
    Loot stored = std::move(dropped);

    int total = 0;
    // Percorre só o destino, cujo conteúdo é conhecido.
    for (int value : stored.items) total += value;
    // Quantidade, soma e número de cópias: o zero final é a evidência.
    std::cout << stored.items.size() << " " << total << " " << copies << "\n";
}
`;

const revision = {
  format: 'cerne-content-revision',
  version: 1,
  id: 'cpp-copy-move-revisao',
  release: '1.0.0',
  title: 'Copy e move: verificações, ponte, rastro de cópias e TArray',
  summary: 'Revisão de demonstração: verificações dentro das seções, onde a analogia com TypeScript quebra, programa que mostra qual construtor é escolhido, MoveTemp e TArray na Unreal, exercício contra cópia acidental.',
  authors: ['Cerne (revisão de demonstração, Etapa 8C)'],
  lessons: [
    {
      lessonId: 'cpp-copy-move',
      reason: 'Faltas apontadas pela auditoria estrutural da Fase 7: sem verificação rápida, ponte, vocabulário nem código de Unreal.',
      expects: {
        duration: 'f369cb89fc627e66',
        layers: '6f287a982ee0cb38',
        mistakes: '8f9da91cd5fb49ff',
        summary: 'e1498c24f0710040',
        references: '748155089fb64695',
        'sections/intuition': 'd31ae3ac43f9b31f',
        'sections/model': 'e0b1d86cc4cff92f',
        'sections/operations': 'a305fb28936dec64',
        'sections/cpp': '277cda11a6088956',
        'sections/unreal': '1f3ce40eb93ed327',
        'comprehension/q1': 'ff083f504b569a58',
        'comprehension/q3': '7333591c8ab6f34f',
        'mastery/m-predict-1': 'e66aededf36ed76d',
        'unrealTasks/field-unreal': 'bfbaf2695e82b51e',
      },
      duration: 95,
      layers: ['fundamentos', 'cpp-padrao', 'unreal', 'custos', 'tradeoffs'],

      sections: [
        {
          id: 'intuition',
          title: 'Leia os conceitos antes do código',
          kind: 'intuition',
          blocks: [
            p('Um construtor de cópia cria novo objeto a partir de outro; a semântica depende do tipo. Com std::vector de valores, copiar cria uma sequência independente. Alterar um elemento da cópia não altera o original. Um construtor de movimento pode adquirir recursos do objeto de origem em vez de copiá-los, se o tipo foi projetado para isso. Nos exemplos, #include <vector> disponibiliza std::vector<int>, uma sequência de inteiros com tamanho variável. <int> informa o tipo de elemento; as chaves {10,20} inicializam dois elementos e [0] acessa o primeiro. Não precisamos implementar nem conhecer toda a biblioteca de containers nesta aula.'),
            {
              type: 'callout',
              tone: 'bridge',
              title: 'Onde o hábito de TypeScript engana',
              text: 'Em TypeScript, `const b = a` com um array não duplica nada: os dois nomes alcançam o mesmo array. Em C++, `std::vector<int> b = a;` constrói **outro** vector. A analogia com `structuredClone` também quebra: quem decide o que a cópia duplica é o tipo. Copiar um `std::vector<int*>` duplica os ponteiros, não os inteiros apontados. E não existe em TypeScript um gesto equivalente a movimento: lá o coletor de lixo cuida de quem ainda usa o objeto; aqui o tipo é que passa o recurso adiante.',
            },
            {
              type: 'table',
              head: ['Termo (inglês)', 'Significado nesta aula'],
              rows: [
                ['Copy construction', 'Criação de um objeto a partir de outro por operação de cópia.'],
                ['Move construction', 'Criação a partir de origem elegível para transferência ou movimento de recursos.'],
                ['Move assignment', 'Atribuição que seleciona uma operação de movimento quando disponível.'],
                ['Xvalue', 'Categoria de expressão que permite tratar objeto como origem de recursos reutilizáveis.'],
                ['Moved-from state', 'Estado de um objeto após operação de movimento, sujeito ao contrato do tipo.'],
                ['Copy elision', 'Construção direta que pode ou deve evitar objetos intermediários em contextos previstos.'],
                ['Special member function', 'Operação especial como construtor, destrutor ou atribuição de cópia/movimento.'],
                ['Value semantics', 'Semântica em que valores copiados são independentes quando o tipo assim define.'],
              ],
            },
            {
              type: 'callout',
              tone: 'english',
              title: 'Como isso se diz em um code review',
              text: 'Frases que um revisor escreve:',
              items: [
                '*“This makes a deep copy of the whole inventory on every call.”* — isto faz uma cópia profunda do inventário inteiro a cada chamada.',
                '*“Move it, we don’t use it afterwards.”* — mova, não usamos depois.',
                '*“Don’t rely on the moved-from state.”* — não dependa do estado da origem depois do movimento.',
                '*“Prefer the rule of zero here.”* — prefira a regra de zero aqui.',
              ],
            },
          ],
        },
        {
          id: 'model',
          title: 'Modelo mental e primeiro exemplo',
          kind: 'model',
          blocks: [
            p('std::move(x) converte a expressão para uma categoria que permite selecionar operações de movimento (o termo técnico é xvalue). Não executa transferência sozinho. Após mover um objeto da biblioteca padrão, em geral ele fica válido mas com estado não especificado, salvo garantias particulares. É possível atribuir um novo valor ou usar operações cujas pré-condições estejam satisfeitas; não presuma que ficou vazio.'),
            { type: 'figure', keep: 'model#1' },
            sample('Cópia de vector', copyVector, [{ line: 6, text: 'Inicialização por cópia: b ganha o próprio buffer; o custo cresce com o número de elementos.' }, { line: 8, text: 'A independência é garantida pelo tipo vector de inteiros.' }]),
            output('Saída esperada do exemplo', '10 99'),
            {
              type: 'check',
              question: {
                id: 'check-copy-pointers',
                concepts: ['cpp-copy-move-c1'],
                skill: 'trace',
                kind: 'choice',
                prompt: '`std::vector<int*> b = a;` copia o vector. O que `*b[0] = 5;` altera?',
                explanation: 'A cópia do vector copia cada elemento, e o elemento é um ponteiro: os dois vectors apontam para o mesmo inteiro.',
                options: [
                  { text: 'Só um inteiro exclusivo de b', why: 'A cópia do vector não aloca novos inteiros: copiar um ponteiro copia o endereço.' },
                  { text: 'O inteiro que a[0] também aponta', correct: true, why: 'Os ponteiros são independentes entre si, o objeto apontado não.' },
                  { text: 'Nada: a linha não compila', why: 'b[0] é um int*, e atribuir através dele é válido.' },
                ],
              },
            },
          ],
        },
        {
          id: 'operations',
          title: 'As cinco operações e uma alternativa mais segura',
          kind: 'deep',
          blocks: [
            p('Regra de cinco: quando um tipo possui recurso manual e precisa de comportamento especial, revise destrutor, construtor de cópia, atribuição de cópia, construtor de movimento e atribuição de movimento. `T(const T&)` constrói novo T por cópia; `T& operator=(const T&)` altera T existente. `T(T&&)` constrói a partir de origem elegível; `T& operator=(T&&)` altera destino existente. O `&&` em um tipo de parâmetro é referência rvalue; a aula de categorias explica por que a expressão nomeada do parâmetro é lvalue.'),
            p('Para **ver** qual operação o compilador escolhe, um tipo de diagnóstico imprime dentro de cada construtor. `= default` pede o construtor que o compilador geraria; `noexcept` declara que a função não lança exceções (tratamento de erros tem aula própria; aqui basta saber que é o costume em construtores de movimento).'),
            sample('Quem é chamado', tracer, [
              { line: 6, text: 'Construtor de cópia: recebe a origem por referência const, e por isso aceita qualquer Tracer, inclusive const.' },
              { line: 7, text: 'Construtor de movimento: só aceita uma origem não const tratada como descartável.' },
              { line: 12, text: 'b, c e e existem só para provocar a construção. `[[maybe_unused]]` diz ao compilador que não lê-las é intencional, sem mudar o comportamento.' },
              { line: 13, text: 'std::move muda a categoria da expressão; é a resolução de sobrecarga que então escolhe o construtor de movimento.' },
              { line: 15, text: 'd é const: o resultado de std::move(d) não serve ao construtor de movimento, e a cópia é escolhida sem nenhum aviso.' },
            ]),
            output('Saída esperada', 'copia\nmovimento\ncopia'),
            {
              type: 'check',
              question: {
                id: 'check-move-const',
                concepts: ['cpp-copy-move-c2'],
                skill: 'read',
                kind: 'predict',
                prompt: 'No programa acima, trocando `const Tracer d{};` por `Tracer d{};`, o que a última linha de `main` imprime?',
                explanation: 'Sem o const, std::move(d) pode ligar-se ao construtor de movimento, e a saída passa a ser `movimento`.',
                accept: ['movimento'],
                placeholder: 'palavra impressa',
              },
            },
            p('A regra de zero evita escrever essas funções quando os membros já implementam semântica correta. Um `struct Inventory{std::vector<int> items;};` normalmente usa cópia e movimento gerados de acordo com membros. Um tipo de posse exclusiva pode explicitamente apagar cópia e definir movimento. O construtor de movimento implícito **não é declarado** quando a classe declara um construtor de cópia, uma atribuição de cópia ou de movimento, ou um destrutor: um destrutor escrito só para imprimir log faz o tipo passar a copiar onde antes movia.'),
            {
              type: 'check',
              question: {
                id: 'check-rule-zero',
                concepts: ['cpp-copy-move-c3'],
                skill: 'review',
                kind: 'choice',
                prompt: 'Um colega acrescentou `~Inventory() { log(); }` a uma struct cujo único membro é um vector. O que revisar?',
                explanation: 'Declarar o destrutor impede a declaração implícita do construtor de movimento; uma origem que antes era movida passa a ser copiada.',
                options: [
                  { text: 'Nada: o destrutor não afeta outras operações', why: 'Afeta: as operações de movimento implícitas deixam de ser declaradas.' },
                  { text: 'Os movimentos que viraram cópias sem erro de compilação', correct: true, why: 'A cópia continua disponível e é escolhida no lugar do movimento.' },
                  { text: 'O vector deixará de liberar sua memória', why: 'O destrutor do membro continua sendo chamado depois do corpo do destrutor.' },
                ],
              },
            },
            p('Um movimento manual precisa deixar origem em estado válido segundo seu contrato e tratar atribuição sobre destino já ocupado, inclusive autoatribuição quando relevante. Para ver custo, instrumente construtores em tipo de diagnóstico e compare contadores; otimizações e copy elision mudam eventos. Não deduza custo em bytes do número de `std::move`.'),
          ],
        },
        {
          id: 'cpp',
          title: 'Experimentos em C++ padrão',
          kind: 'cpp',
          blocks: [
            sample('Transferir conteúdo', transfer, [{ line: 8, text: 'Observe destino; não dependa do estado não especificado da origem.' }]),
            output('Saída esperada', '7 8'),
            sample('Reutilizar origem', reuse, [{ line: 9, text: 'A origem válida pode receber novo valor.' }]),
            output('Saída esperada', '9 7'),
            sample('Regra de zero em inventário', inventory, [
              { line: 5, text: 'Um membro que já sabe copiar e mover dispensa escrever operações especiais na struct.' },
              { line: 9, text: 'Cópia gerada: copia membro a membro, e o vector duplica os elementos.' },
              { line: 11, text: 'Movimento gerado: o vector de b entrega o buffer a c.' },
              { line: 12, text: 'Só a e c são lidos: nenhum contrato de b depois do movimento é usado.' },
            ]),
            output('Saída esperada', '2 9'),
          ],
        },
        {
          id: 'unreal',
          title: 'Aplicação na Unreal Engine',
          kind: 'unreal',
          blocks: [
            p('`TArray<T>` é a sequência dinâmica da Unreal (o papel de `std::vector<T>`), e `int32` é o inteiro de 32 bits com o nome usado pela engine. Copiar um `TArray` cria elementos próprios. `MoveTemp(x)` é o equivalente da engine a `std::move`, com uma diferença deliberada: ele **não compila** quando recebe um objeto `const` ou um valor temporário, em vez de deixar a cópia acontecer calada.'),
            {
              type: 'code',
              context: 'unreal',
              title: 'Cópia e movimento de TArray (trecho dentro de uma função; a plataforma não o compila)',
              code: cpp`TArray<int32> Original = {10, 20};

TArray<int32> Copia = Original;
Copia[0] = 99;

TArray<int32> Destino = MoveTemp(Original);

check(Original.Num() == 0);
check(Destino.Num() == 2 && Destino[0] == 10);`,
              notes: [
                { line: 3, text: 'Cópia profunda: alterar Copia na linha seguinte não alcança Original.' },
                { line: 6, text: 'MoveTemp só converte; quem transfere o buffer é o construtor de movimento de TArray.' },
                { line: 8, text: 'A documentação de TArray garante que a origem fica vazia depois do movimento — uma garantia deste container, mais forte que a de std::vector. `check` é a asserção da Unreal: interrompe se a condição for falsa; `Num` é a quantidade de elementos.' },
              ],
            },
            {
              type: 'compare',
              left: { label: 'C++ padrão', code: 'const std::vector<int> Source{1};\nstd::vector<int> Dest = std::move(Source); // compila e COPIA', lang: 'cpp', context: 'cpp-standard' },
              right: { label: 'Unreal', code: 'const TArray<int32> Source{1};\nTArray<int32> Dest = MoveTemp(Source); // não compila', lang: 'cpp', context: 'unreal' },
              note: 'O erro de compilação vem de um `static_assert` na própria definição de `MoveTemp` (UE 5.8, `Templates/UnrealTemplate.h`). Existe também `MoveTempIfPossible`, sem essa verificação, para templates.',
            },
            { type: 'callout', tone: 'unreal', text: 'A garantia de origem vazia é de `TArray`. Não a estenda a todo tipo da engine: confira o contrato do tipo que você está movendo.' },
          ],
        },
        {
          id: 'debug',
          title: 'Investigue: onde está a cópia que ninguém pediu',
          kind: 'debug',
          after: 'unreal',
          blocks: [
            p('Uma cópia acidental não dá erro nem muda a saída: só custa. Três lugares onde procurar em uma revisão: parâmetro passado por valor que a função só lê; variável de laço `for (auto item : items)` sem `&`; e `std::move` sobre algo `const`. Para confirmar, conte as chamadas num tipo de diagnóstico ou pare no construtor de cópia com um breakpoint e leia a pilha de chamadas.'),
            { type: 'activity', kind: 'workbench', id: 'memoria/ponteiros', text: 'Compare o que muda quando um nome é cópia e quando é referência ou ponteiro. Antes de cada passo, escreva quantos objetos independentes existem.' },
            { type: 'callout', tone: 'cost', text: 'Copiar um vector de N elementos percorre os N elementos e aloca um buffer novo. Mover um vector com o mesmo allocator é de custo constante. Em outros tipos, o custo do movimento depende dos membros: um `std::array` grande, por exemplo, move elemento a elemento.' },
          ],
        },
      ],

      mistakes: [
        { title: 'Cópia acidental', symptom: 'Buffer duplicado desnecessariamente.', cause: 'Operação por valor quando se queria transferir.', fix: 'Expresse a intenção e meça.' },
        { title: 'Uso pós-move errado', symptom: 'Índice não tem validade comprovada.', cause: 'Presumiu conteúdo da origem.', fix: 'Reatribua ou confira pré-condições.' },
        { title: 'Alias confundido com cópia', symptom: 'Original mudou.', cause: 'Usou referência.', fix: 'Crie valor independente.' },
        { title: 'Destructor e cópia inconsistentes', symptom: 'Dupla liberação.', cause: 'Ownership manual sem operações corretas.', fix: 'Componha tipos RAII.' },
        {
          title: 'std::move em objeto const',
          symptom: 'O código “move”, compila sem aviso e continua copiando.',
          cause: 'O resultado de std::move sobre um const não pode ligar-se ao parâmetro do construtor de movimento.',
          fix: 'Tire o const da origem que será transferida; na Unreal, MoveTemp acusa o caso na compilação.',
          code: { code: 'const std::vector<int> source{1, 2};\nstd::vector<int> dest = std::move(source); // cópia', lang: 'cpp', context: 'cpp-standard' },
        },
      ],

      comprehension: [
        {
          id: 'q1',
          concepts: ['cpp-copy-move-c1'],
          skill: 'explain',
          kind: 'choice',
          prompt: 'O que std::move faz por si só?',
          explanation: 'É só uma conversão de categoria; a operação selecionada pela sobrecarga é que transfere, ou não.',
          options: [
            { text: 'Converte a expressão para permitir seleção de movimento', correct: true, why: 'É uma conversão para referência rvalue; nenhum byte é tocado por ela.' },
            { text: 'Transfere obrigatoriamente todos os bytes', why: 'Sozinha ela não gera transferência: `std::move(x);` como instrução não muda x.' },
            { text: 'Destrói origem', why: 'A origem continua viva e será destruída normalmente no fim do seu escopo.' },
          ],
        },
        {
          id: 'q3',
          concepts: ['cpp-copy-move-c3'],
          skill: 'read',
          kind: 'choice',
          prompt: 'Pode presumir origem vazia após mover todo tipo padrão?',
          explanation: 'Em geral o estado é válido porém não especificado; garantias de vazio existem só onde o tipo as declara.',
          options: [
            { text: 'Somente em Debug', why: 'A configuração de build não muda o contrato do tipo.' },
            { text: 'Não', correct: true, why: 'Reatribua ou use apenas operações sem pré-condição.' },
            { text: 'Sim', why: 'Muitas implementações deixam o vector vazio, mas observar não é garantir.' },
          ],
        },
        {
          id: 'q-loop-copy',
          concepts: ['cpp-copy-move-c1'],
          skill: 'review',
          kind: 'choice',
          prompt: '`for (auto item : items) total += item.value;` sobre um vector de structs grandes. Qual é o problema?',
          explanation: 'A variável do laço declarada por valor é uma cópia de cada elemento; `const auto&` apenas observa.',
          options: [
            { text: 'Cada volta constrói uma cópia do elemento', correct: true, why: '`auto` sem `&` declara um objeto novo a cada iteração.' },
            { text: 'O laço altera o vector original', why: 'Alterar a cópia não alcançaria o original, e aqui nada é escrito no elemento.' },
            { text: 'auto transforma o elemento em ponteiro', why: 'auto deduz o tipo do elemento, não um ponteiro para ele.' },
          ],
        },
      ],

      mastery: [
        {
          id: 'm-predict-1',
          concepts: ['cpp-copy-move-c1'],
          skill: 'trace',
          kind: 'predict',
          prompt: 'a[0]=5 e b=a por cópia de vector; b[0]=7. Qual a[0]?',
          explanation: 'b tem os próprios elementos: a escrita em b[0] não alcança a, que continua valendo 5.',
          accept: ['5'],
          placeholder: 'resultado',
        },
        {
          id: 'm-lines-const',
          concepts: ['cpp-copy-move-c2'],
          skill: 'debug',
          kind: 'lines',
          prompt: 'A intenção é transferir a lista sem copiar. Marque a linha que impede isso.',
          explanation: 'Declarar a origem como const faz a linha com std::move escolher a cópia: o defeito está na declaração.',
          code: { context: 'cpp-standard', title: 'Trecho para revisão', code: 'std::vector<int> build() { return {1, 2, 3}; }\nconst std::vector<int> loot = build();\nstd::vector<int> stored = std::move(loot);' },
          correctLines: [2],
        },
      ],

      exercises: [
        {
          id: 'ex-loot-no-copy',
          title: 'Entregar o loot sem copiar',
          kind: 'refactor',
          target: 'cpp',
          concepts: ['cpp-copy-move-c2', 'cpp-copy-move-c3'],
          prompt: 'Leia uma quantidade `n` e `n` inteiros. O programa guarda o loot em outro objeto e imprime quantidade, soma e quantas cópias aconteceram. Faça o número de cópias chegar a zero sem mudar o contador.',
          requirements: ['O terceiro número impresso é 0 porque nenhum Loot é construído por cópia, não porque o contador foi alterado.', 'Quantidade e soma vêm do objeto de destino; a origem não é lida depois da transferência.'],
          starter: lootStarter,
          expectedStdout: '2 30 0\n',
          testCases: [
            { label: 'Dois itens', stdin: '2\n10 20\n', expectedStdout: '2 30 0\n' },
            { label: 'Lista vazia', stdin: '0\n', expectedStdout: '0 0 0\n' },
            { label: 'Soma zero', stdin: '3\n-1 4 -3\n', expectedStdout: '3 0 0\n' },
          ],
          hints: ['Qual dos dois construtores a declaração atual de stored escolhe, e por quê?', 'A origem tem nome, portanto é um lvalue. O que permite tratá-la como descartável?'],
          solution: {
            code: lootSolution,
            explanation: 'stored é construído por movimento porque std::move(dropped) permite que a sobrecarga que recebe Loot&& seja escolhida. O vector repassa o buffer sem copiar elementos, e o contador de cópias permanece zero em qualquer quantidade, inclusive na lista vazia.',
          },
        },
      ],

      unrealTasks: [
        {
          id: 'field-unreal',
          title: 'Transferir o conceito para a Unreal',
          env: 'unreal',
          goal: 'Distinguir cópia independente, movimento e estado válido após move.',
          steps: [
            'Escolha um container de C++ da Unreal e leia seu contrato de cópia e movimento na documentação da versão.',
            'Em projeto descartável, copie sequência de inteiros e altere o destino.',
            'Registre os valores antes/depois; não leia uma origem movida sem estabelecer pré-condições.',
          ],
          evidence: ['Registrei o projeto/asset e a versão da engine utilizados.', 'Registrei o resultado observável dos passos e a relação com o conceito estudado.'],
          optional: true,
        },
        {
          id: 'field-tarray-movetemp',
          title: 'TArray: cópia, MoveTemp e o erro que protege',
          env: 'unreal',
          goal: 'Observar em um projeto C++ a cópia independente, a origem vazia após o movimento e a recusa de MoveTemp sobre um objeto const.',
          steps: [
            'Em um projeto C++ descartável, crie um Actor e, no BeginPlay, escreva o trecho de TArray da aula.',
            'Depois de cada operação, escreva no Output Log a quantidade de elementos e o primeiro valor de cada array que ainda tiver elementos.',
            'Declare uma origem como const, passe-a a MoveTemp, compile e copie a mensagem de erro. Desfaça a alteração.',
          ],
          evidence: ['O Output Log mostra Original com zero elementos depois do MoveTemp e Destino com dois.', 'Tenho o texto do erro de compilação causado por MoveTemp sobre um objeto const.', 'Anotei a versão da engine usada.'],
        },
      ],

      flashcards: [
        { id: 'f-const-move', front: 'O que acontece com `std::move` sobre um objeto const? E com `MoveTemp`?', back: 'std::move compila e a cópia é escolhida; MoveTemp não compila.', concepts: ['cpp-copy-move-c2'] },
        { id: 'f-tarray-move', front: 'Depois de mover um TArray, o que a documentação garante sobre a origem?', back: 'Que ela fica vazia — garantia de TArray, não de todo tipo.', concepts: ['cpp-copy-move-c3'] },
      ],

      glossary: [
        { id: 'move-temp', term: 'MoveTemp', definition: 'Conversão da Unreal equivalente a std::move, que recusa na compilação um objeto const ou um valor temporário.', usage: 'Use MoveTemp to hand the array over without copying it.' },
      ],

      summary: [
        'Copiar um vector de inteiros cria elementos independentes; copiar um vector de ponteiros duplica endereços.',
        'std::move só converte a expressão; quem transfere é o construtor ou a atribuição de movimento escolhidos.',
        'Sobre um objeto const, std::move acaba em cópia, sem aviso; MoveTemp não compila.',
        'Depois de mover um tipo da biblioteca padrão, não presuma o conteúdo da origem: reatribua antes de ler.',
        'Declarar destrutor ou cópia remove o movimento implícito: prefira a regra de zero.',
        'TArray garante origem vazia após o movimento; a garantia é do container, não da linguagem.',
      ],

      references: [
        { title: 'Copy constructor', url: 'https://en.cppreference.com/w/cpp/language/copy_constructor', source: 'cppreference' },
        { title: 'Move constructor', url: 'https://en.cppreference.com/w/cpp/language/move_constructor', source: 'cppreference' },
        { title: 'std::move', url: 'https://en.cppreference.com/w/cpp/utility/move', source: 'cppreference' },
        { title: 'Copy elision', url: 'https://en.cppreference.com/w/cpp/language/copy_elision', source: 'cppreference' },
        { title: 'Rule of zero', url: 'https://en.cppreference.com/w/cpp/language/rule_of_three', source: 'cppreference' },
        { title: 'std::vector constructors', url: 'https://en.cppreference.com/w/cpp/container/vector/vector', source: 'cppreference' },
        { title: 'TArray', url: 'https://dev.epicgames.com/documentation/en-us/unreal-engine/array-containers-in-unreal-engine?application_version=5.8', source: 'Epic' },
      ],
    },
  ],
  examples: [{ lessonId: 'cpp-copy-move', title: 'Quem é chamado', code: tracer, stdout: 'copia\nmovimento\ncopia\n' }],
};

writeFileSync(fileURLToPath(new URL('./cpp-copy-move.cerne-revision.json', import.meta.url)), `${JSON.stringify(revision, null, 2)}\n`);
