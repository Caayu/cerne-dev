// Fonte de autoria do pacote de demonstração. O artefato é o JSON; o Content Manager nunca executa este arquivo.
// Uso: node examples/content/math-vectors-demo.source.mjs examples/content/math-vectors-demo.cerne-package.json
import { writeFileSync } from 'node:fs';

const out = process.argv[2];
const L = 'math-vectors';
const C1 = 'math-vectors-ops';
const C2 = 'math-vectors-dot';
const C3 = 'math-vectors-cross';
const epic = (slug) => `https://dev.epicgames.com/documentation/en-us/unreal-engine/${slug}?application_version=5.8`;

const vec3 = `struct Vec3 {
    double x;
    double y;
    double z;
};`;

const ex1Starter = `#include <cmath>
#include <iostream>

${vec3}

// Produto escalar: some os produtos componente a componente.
double dot(Vec3 a, Vec3 b) {
    return 0.0;
}

// Comprimento: a raiz do produto escalar do vetor com ele mesmo.
double length(Vec3 v) {
    return 0.0;
}

int main() {
    double cosHalf{};
    Vec3 forward{};
    int count{};
    std::cin >> cosHalf >> forward.x >> forward.y >> forward.z >> count;
    for (int i = 0; i < count; ++i) {
        Vec3 target{};
        std::cin >> target.x >> target.y >> target.z;
        // Alvo na mesma posição do observador: não há direção; imprima "sobreposto" e passe ao próximo.

        // Normalize a direção até o alvo e compare com forward pelo produto escalar.

        // Escreva o lado (frente, lateral ou atras) e, separado por espaço, "no cone" ou "fora do cone".
    }
    return 0;
}
`;

const ex1Solution = `#include <cmath>
#include <iostream>

${vec3}

// Soma dos produtos componente a componente: |a||b|cos(angulo) sem calcular o angulo.
double dot(Vec3 a, Vec3 b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

// sqrt(dot(v, v)): o teorema de Pitagoras em tres eixos.
double length(Vec3 v) {
    return std::sqrt(dot(v, v));
}

int main() {
    double cosHalf{};
    Vec3 forward{};
    int count{};
    std::cin >> cosHalf >> forward.x >> forward.y >> forward.z >> count;
    for (int i = 0; i < count; ++i) {
        Vec3 target{};
        std::cin >> target.x >> target.y >> target.z;
        const double len = length(target);
        // Sem comprimento nao ha direcao: dividir por zero produziria NaN ou infinito.
        if (len < 1e-9) {
            std::cout << "sobreposto\\n";
            continue;
        }
        // Dividir pelo comprimento deixa so a direcao; forward ja e unitario.
        const Vec3 dir{target.x / len, target.y / len, target.z / len};
        const double d = dot(forward, dir);
        // O sinal do dot responde frente/atras; o valor, comparado ao cosseno, responde o cone.
        const char* side = d > 0.0 ? "frente" : (d < 0.0 ? "atras" : "lateral");
        std::cout << side << (d >= cosHalf ? " no cone" : " fora do cone") << "\\n";
    }
    return 0;
}
`;

const ex2Starter = `#include <cmath>
#include <iostream>

${vec3}

Vec3 cross(Vec3 a, Vec3 b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}

double dot(Vec3 a, Vec3 b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

Vec3 normalized(Vec3 v) {
    const double len = std::sqrt(dot(v, v));
    return {v.x / len, v.y / len, v.z / len};
}

// Eixos da Unreal: X para a frente, Y para a direita, Z para cima.
const char* side(Vec3 forward, Vec3 toTarget) {
    const Vec3 c = cross(normalized(toTarget), forward);
    if (c.z > 0.0) return "direita";
    if (c.z < 0.0) return "esquerda";
    return "alinhado";
}

int main() {
    Vec3 forward{};
    int count{};
    std::cin >> forward.x >> forward.y >> forward.z >> count;
    for (int i = 0; i < count; ++i) {
        Vec3 t{};
        std::cin >> t.x >> t.y >> t.z;
        std::cout << side(forward, t) << "\\n";
    }
    return 0;
}
`;

const ex2Solution = `#include <cmath>
#include <iostream>

${vec3}

// a x b: perpendicular aos dois; a ordem dos operandos decide o sentido (b x a = -(a x b)).
Vec3 cross(Vec3 a, Vec3 b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}

double dot(Vec3 a, Vec3 b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

// O sinal de cross(...).z nao depende do comprimento, entao nao e preciso normalizar:
// isso elimina a divisao por zero quando o alvo esta exatamente sobre o observador.
const char* side(Vec3 forward, Vec3 toTarget) {
    if (dot(toTarget, toTarget) < 1e-18) return "sobreposto";
    // forward x toTarget: com X frente, Y direita e Z para cima, z > 0 quando o alvo esta a direita.
    const Vec3 c = cross(forward, toTarget);
    if (c.z > 0.0) return "direita";
    if (c.z < 0.0) return "esquerda";
    return "alinhado";
}

int main() {
    Vec3 forward{};
    int count{};
    std::cin >> forward.x >> forward.y >> forward.z >> count;
    for (int i = 0; i < count; ++i) {
        Vec3 t{};
        std::cin >> t.x >> t.y >> t.z;
        std::cout << side(forward, t) << "\\n";
    }
    return 0;
}
`;

const traceDot = `#include <iostream>

struct Vec3 { double x, y, z; };

double dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }

int main() {
    const Vec3 forward{1, 0, 0};
    const Vec3 ahead{3, 4, 0};
    const Vec3 behind{-2, 1, 0};
    std::cout << dot(forward, ahead) << " " << dot(forward, behind) << "\\n";
    return 0;
}
`;

const traceCross = `#include <iostream>

struct Vec3 { double x, y, z; };

Vec3 cross(Vec3 a, Vec3 b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}

int main() {
    const Vec3 forward{1, 0, 0};
    const Vec3 right{0, 1, 0};
    const Vec3 a = cross(forward, right);
    const Vec3 b = cross(right, forward);
    std::cout << a.z << " " << b.z << "\\n";
    return 0;
}
`;

const traceNorm = `#include <cmath>
#include <iostream>

struct Vec3 { double x, y, z; };

double length(Vec3 v) { return std::sqrt(v.x * v.x + v.y * v.y + v.z * v.z); }

int main() {
    const Vec3 toTarget{3, 4, 0};
    const double len = length(toTarget);
    const Vec3 dir{toTarget.x / len, toTarget.y / len, toTarget.z / len};
    std::cout << len << " " << dir.x << " " << dir.y << " " << length(dir) << "\\n";
    return 0;
}
`;

const q = (o) => o;

const lesson = {
  id: L,
  areaId: 'math-3d',
  title: 'Vetores, dot e cross',
  subtitle: 'Três perguntas de gameplay — está na frente? quão alinhado? para que lado? — respondidas com duas operações',
  tier: 'fundamental',
  layers: ['fundamentos', 'cpp-padrao', 'unreal'],
  duration: 75,
  objectives: [
    'Representar posições e direções como vetores 3D e calcular soma, diferença, escala e comprimento.',
    'Usar o produto escalar (dot) para decidir frente/atrás e se um alvo está dentro de um cone de visão, sem calcular ângulos.',
    'Usar o produto vetorial (cross) para obter uma perpendicular e decidir esquerda/direita, sabendo por que a ordem dos operandos importa.',
    'Normalizar com segurança, tratando o vetor nulo, e reconhecer o custo de sqrt e acos.',
    'Encontrar as mesmas operações em `FVector` e nos nós de Blueprint da Unreal.',
  ],
  prerequisites: [{ lessonId: 'cpp-types-memory', text: 'Tipos de ponto flutuante (`double`), conversões e por que comparações exatas com float são frágeis.' }],
  concepts: [C1, C2, C3],
  sections: [
    {
      id: 'problema',
      title: 'O problema: o NPC precisa saber onde você está',
      kind: 'problem',
      blocks: [
        { type: 'p', text: 'Um guarda patrulha um corredor. Três perguntas decidem o que ele faz a cada frame: o jogador está **na frente** dele ou atrás? Está **dentro do cone de visão** de 60°? E, se ele precisa virar, vira **para a esquerda ou para a direita**?' },
        { type: 'p', text: 'A tentação é calcular ângulos com `atan2` e `acos` e comparar graus. Funciona, mas é caro, cheio de casos especiais (o que é -179° contra 181°?) e frágil perto dos limites. Duas operações sobre vetores respondem às três perguntas com multiplicações e somas: o **produto escalar** e o **produto vetorial**.' },
        { type: 'callout', tone: 'insight', title: 'A ideia que organiza a aula', text: 'O *sinal* de um dot responde "frente ou atrás"; o *valor* de um dot entre vetores unitários é um cosseno e responde "quão alinhado"; o *sinal* de um componente do cross responde "de que lado".' },
      ],
    },
    {
      id: 'intuicao',
      title: 'Intuição: setas, não pontos',
      kind: 'intuition',
      blocks: [
        { type: 'p', text: 'Um vetor 3D é uma tripla `(x, y, z)`. A mesma tripla pode ser uma **posição** (onde algo está) ou uma **direção com tamanho** (para onde e quanto). A diferença entre duas posições, `alvo - observador`, é a seta que sai do observador e chega ao alvo.' },
        { type: 'list', items: ['**Soma** encadeia deslocamentos: andar `a` e depois `b` é andar `a + b`.', '**Escala** muda o tamanho sem mudar a direção (com fator negativo, inverte o sentido).', '**Comprimento** é `sqrt(x² + y² + z²)`: Pitágoras em três eixos.', '**Normalizar** é dividir pelo comprimento: sobra só a direção, com comprimento 1 (um *vetor unitário*).'] },
        { type: 'callout', tone: 'bridge', title: 'De TypeScript para C++', text: 'Em TypeScript você escreveria `{ x, y, z }` e funções puras como `dot(a, b)`. Em C++ a ideia é a mesma, com uma diferença que importa em jogos: um `struct Vec3 { double x, y, z; }` é um valor contíguo de 24 bytes, copiado por valor e sem alocação no heap — um array de mil vetores é um bloco único de memória. Onde a analogia quebra: em TS todo `number` é double; em C++ você escolhe `float` ou `double`, e a Unreal 5 usa `double` em `FVector` por causa de mundos grandes.' },
        { type: 'check', question: q({ id: 'chk-diff', kind: 'predict', concepts: [C1], skill: 'trace', prompt: 'O observador está em `(2, 1, 0)` e o alvo em `(5, 5, 0)`. Qual o comprimento de `alvo - observador`?', accept: ['5', '5.0'], placeholder: 'um número', explanation: 'A diferença é `(3, 4, 0)`; `sqrt(9 + 16 + 0) = 5`. A ordem importa: `alvo - observador` aponta do observador para o alvo.' }) },
      ],
    },
    {
      id: 'modelo',
      title: 'Modelo mental: projeção e perpendicular',
      kind: 'model',
      blocks: [
        { type: 'p', text: '`dot(a, b) = ax·bx + ay·by + az·bz`, e também `|a|·|b|·cos θ`, onde θ é o ângulo entre as setas. Se as duas são unitárias, o dot **é** o cosseno: 1 quando apontam igual, 0 quando são perpendiculares, -1 quando são opostas. Geometricamente, `dot(a, b̂)` é o tamanho da sombra de `a` projetada sobre a direção `b̂`.' },
        { type: 'p', text: '`cross(a, b) = (ay·bz - az·by, az·bx - ax·bz, ax·by - ay·bx)` é um vetor perpendicular a `a` e a `b`, de comprimento `|a|·|b|·sin θ`. A fórmula é sempre a mesma; o que muda entre engines é como se *desenha* o resultado, porque isso depende de qual eixo é "para cima" e de o sistema ser de mão esquerda ou direita.' },
        {
          type: 'figure',
          figure: {
            kind: 'diagram',
            width: 640,
            height: 250,
            label: 'Vista de cima: o guarda olha para +X. O dot com a direção do alvo decide frente ou atrás; o sinal do componente Z do cross decide esquerda ou direita.',
            boxes: [
              { x: 250, y: 105, w: 90, h: 40, title: 'guarda', sub: 'origem', tone: 'accent' },
              { x: 470, y: 20, w: 150, h: 46, title: 'alvo A', sub: 'dot > 0, cross.z < 0', tone: 'info', mono: true },
              { x: 470, y: 184, w: 150, h: 46, title: 'alvo B', sub: 'dot > 0, cross.z > 0', tone: 'info', mono: true },
              { x: 20, y: 105, w: 150, h: 46, title: 'alvo C', sub: 'dot < 0', tone: 'danger', mono: true },
            ],
            arrows: [
              { from: [340, 125], to: [460, 125], tone: 'accent', label: 'forward (+X)' },
              { from: [330, 108], to: [468, 50], tone: 'info', dashed: true },
              { from: [330, 142], to: [468, 200], tone: 'info', dashed: true },
              { from: [250, 125], to: [172, 128], tone: 'danger', dashed: true },
            ],
            labels: [
              { x: 300, y: 30, text: '−Y (esquerda)', size: 11, anchor: 'middle' },
              { x: 300, y: 235, text: '+Y (direita)', size: 11, anchor: 'middle' },
            ],
          },
          caption: 'Vista de cima, com os eixos da Unreal: X para a frente, Y para a direita, Z saindo da tela para cima. Um alvo à frente tem dot positivo; atrás, negativo.',
          simplified: 'Desenho em 2D (plano XY) com Z apontando para fora da tela; o caso 3D só acrescenta altura, e as regras de sinal são as mesmas.',
        },
        { type: 'table', head: ['Pergunta', 'Operação', 'O que olhar'], rows: [['Está na frente?', '`dot(forward, alvo - eu)`', 'sinal: > 0 frente, < 0 atrás, 0 exatamente ao lado'], ['Está no cone de meia-abertura α?', '`dot(forward, normalize(alvo - eu))`', 'valor ≥ `cos α` (calcule `cos α` uma vez, fora do laço)'], ['Esquerda ou direita?', '`cross(forward, alvo - eu).z` (Z para cima)', 'sinal: > 0 direita na Unreal; ou `dot(right, alvo - eu)`']] },
        { type: 'callout', tone: 'english', title: 'Vocabulário', text: 'Em code review e entrevista: *dot product*, *cross product*, *unit vector*, *normalize*, *magnitude* (ou *length*), *projection*, *handedness*. "Is the target in front?" vira "check the sign of the dot product between the forward vector and the direction to the target".' },
        { type: 'check', question: q({ id: 'chk-cos', kind: 'choice', concepts: [C2], skill: 'explain', prompt: 'Dois vetores unitários têm dot igual a 0,5. O que isso diz sobre eles?', options: [{ text: 'O ângulo entre eles é de 60°.', correct: true, why: 'Para vetores unitários, dot = cos θ, e cos 60° = 0,5.' }, { text: 'O ângulo entre eles é de 30°.', why: 'cos 30° ≈ 0,866, não 0,5.' }, { text: 'Um deles tem a metade do comprimento do outro.', why: 'Os dois são unitários; o dot aqui mede alinhamento, não tamanho.' }], explanation: 'Com comprimentos 1, o produto escalar é exatamente o cosseno do ângulo; 0,5 corresponde a 60°.' }) },
      ],
    },
    {
      id: 'laboratorio',
      title: 'Laboratório: preveja os sinais',
      kind: 'lab',
      blocks: [
        { type: 'p', text: 'Três programas curtos e completos. Antes de avançar, escreva a saída que você espera; cada passo mostra o estado relevante e o porquê.' },
        { type: 'lab', labId: 'math-vectors-trace' },
        { type: 'activity', kind: 'workbench', id: 'rendering/iluminacao', text: 'A iluminação difusa é um dot: a intensidade acompanha `dot(normal, direção da luz)`, e o que fica de costas para a luz (dot negativo) não recebe luz direta. Gire a luz e observe o mesmo sinal que você usou para "frente ou atrás".' },
      ],
    },
    {
      id: 'cpp',
      title: 'Em C++ padrão',
      kind: 'cpp',
      blocks: [
        { type: 'code', lang: 'cpp', context: 'cpp-standard', title: 'vec3.cpp', code: `#include <cmath>\n\nstruct Vec3 {\n    double x;\n    double y;\n    double z;\n};\n\nVec3 operator-(Vec3 a, Vec3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }\nVec3 operator*(Vec3 v, double s) { return {v.x * s, v.y * s, v.z * s}; }\n\ndouble dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }\n\nVec3 cross(Vec3 a, Vec3 b) {\n    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};\n}\n\ndouble length(Vec3 v) { return std::sqrt(dot(v, v)); }\n`, notes: [{ line: 1, text: '`<cmath>` declara `std::sqrt`. Sem o include, o código pode até compilar por acaso em um compilador e falhar em outro.' }, { line: 9, text: 'Sobrecarga de operador: `alvo - eu` passa a ser legível como na matemática. Recebe por valor porque 24 bytes copiam barato e não há aliasing a temer.' }, { line: 12, text: 'Três multiplicações e duas somas: nenhuma raiz, nenhum trigonométrico. É por isso que o dot é a primeira ferramenta.' }, { line: 18, text: 'O comprimento reaproveita o dot: `|v|² = dot(v, v)`. Quando só precisa comparar distâncias, compare os quadrados e evite a raiz.' }] },
        { type: 'compare', left: { label: 'Com ângulo (caro e frágil)', lang: 'cpp', context: 'cpp-standard', code: `const double angle = std::acos(dot(forward, dir));\nconst bool inCone = angle <= halfAngleRadians;` }, right: { label: 'Com cosseno pré-calculado', lang: 'cpp', context: 'cpp-standard', code: `// calculado uma vez, fora do laço\nconst double cosHalf = std::cos(halfAngleRadians);\nconst bool inCone = dot(forward, dir) >= cosHalf;` }, note: 'Como o cosseno decresce de 0° a 180°, "ângulo ≤ α" equivale a "cos θ ≥ cos α". O lado direito troca um `acos` por alvo por um único `cos`. Atenção: `std::acos` de um valor ligeiramente acima de 1 (erro de arredondamento) devolve NaN.' },
        { type: 'code', lang: 'cpp', context: 'cpp-standard', title: 'normalize seguro', code: `#include <optional>\n\nstd::optional<Vec3> normalized(Vec3 v) {\n    const double len = length(v);\n    if (len < 1e-9) return std::nullopt;\n    return v * (1.0 / len);\n}\n`, notes: [{ line: 3, text: '`std::optional` obriga quem chama a tratar o caso "sem direção" em vez de receber NaN silenciosamente.' }, { line: 5, text: 'A tolerância depende da escala do seu mundo; o importante é nunca dividir por um comprimento zero ou quase zero.' }] },
        { type: 'callout', tone: 'pitfall', title: 'Comparar com zero exato', text: 'Com coordenadas vindas de física e animação, um dot "deveria dar 0" e dá `1e-17`. Para decisões de gameplay, decida o que acontece na fronteira (lateral conta como frente?) e escreva essa decisão no código.' },
      ],
    },
    {
      id: 'unreal',
      title: 'Na Unreal: FVector',
      kind: 'unreal',
      blocks: [
        { type: 'p', text: 'A Unreal usa X para a frente, Y para a direita e Z para cima, em um sistema de mão esquerda (veja a página de sistemas de coordenadas). Na Unreal 5, `FVector` guarda `double`, por causa das *Large World Coordinates*.' },
        { type: 'code', lang: 'cpp', context: 'unreal', title: 'GuardPerception.cpp', code: `bool AGuard::IsInViewCone(const AActor* Target, float HalfAngleDegrees) const\n{\n    if (!Target) { return false; }\n    const FVector ToTarget = Target->GetActorLocation() - GetActorLocation();\n    const FVector Dir = ToTarget.GetSafeNormal();\n    if (Dir.IsZero()) { return false; }\n    const double CosHalf = FMath::Cos(FMath::DegreesToRadians(HalfAngleDegrees));\n    return FVector::DotProduct(GetActorForwardVector(), Dir) >= CosHalf;\n}\n\nbool AGuard::IsOnRight(const AActor* Target) const\n{\n    const FVector ToTarget = Target->GetActorLocation() - GetActorLocation();\n    return FVector::DotProduct(GetActorRightVector(), ToTarget) > 0.0;\n}\n`, notes: [{ line: 5, text: '`GetSafeNormal` devolve o vetor nulo quando o comprimento é pequeno demais, em vez de dividir por zero; por isso a linha seguinte testa `IsZero`.' }, { line: 7, text: '`FMath::Cos` e `FMath::DegreesToRadians` são as funções da engine; o cosseno da meia-abertura pode ir para um membro calculado uma vez.' }, { line: 8, text: '`FVector::DotProduct(A, B)` é o dot. A Unreal também define `A | B` como dot e `A ^ B` como cross; o nome por extenso é mais legível em revisão.' }, { line: 14, text: 'Para esquerda/direita basta o dot com o vetor da direita do ator: mesmo resultado que o sinal de `CrossProduct(Forward, ToTarget).Z` com Z para cima, sem montar o cross.' }] },
        { type: 'callout', tone: 'unreal', title: 'O que verificar na sua versão', text: 'Os nomes `FVector::DotProduct`, `FVector::CrossProduct`, `GetSafeNormal`, `GetActorForwardVector` e `GetActorRightVector` aparecem na referência de API da engine; confira assinaturas e tolerâncias padrão na versão instalada antes de depender de um detalhe.' },
      ],
    },
    {
      id: 'blueprint',
      title: 'Correspondência em Blueprint',
      kind: 'blueprint',
      blocks: [
        { type: 'steps', items: [{ title: 'Direção', text: '`Get Actor Location` do alvo menos o do guarda, depois `Normalize`.' }, { title: 'Alinhamento', text: '`Get Actor Forward Vector` e o nó `Dot Product` com a direção.' }, { title: 'Decisão', text: 'Compare com o cosseno da meia-abertura (`Cos (Degrees)`) usando `>=`, e ligue o resultado a um `Branch`.' }] },
        { type: 'callout', tone: 'cost', title: 'Custo', text: 'Um dot custa poucas operações de ponto flutuante; `sqrt` (dentro do normalize) e `acos` custam bem mais. Em um laço sobre centenas de NPCs por frame, comparar distâncias ao quadrado e cossenos pré-calculados evita esse custo. Meça antes de otimizar além disso.' },
      ],
    },
  ],
  mistakes: [
    { title: 'Diferença na ordem errada', symptom: 'O NPC "vê" quem está atrás e ignora quem está na frente.', cause: '`eu - alvo` aponta do alvo para o observador: o sinal de todo dot inverte.', fix: 'Direção até o alvo é sempre `alvo - eu`. Dê nomes (`ToTarget`) que digam o sentido.' },
    { title: 'Comparar dot com o ângulo em graus', symptom: 'O cone parece não ter efeito ou aceita tudo.', cause: 'O dot de vetores unitários é um cosseno entre -1 e 1; compará-lo com `60` nunca é verdadeiro.', fix: 'Compare com `cos(meia-abertura)`, calculado uma vez.' },
    { title: 'Esquecer de normalizar', symptom: 'O cone fica "maior" para alvos distantes.', cause: 'Sem normalizar, o dot cresce com a distância (`|a|·|b|·cos θ`), e o teste deixa de medir só alinhamento.', fix: 'Normalize a direção (ou divida o dot pelo produto dos comprimentos) antes de comparar com um cosseno.' },
    { title: 'Normalizar o vetor nulo', symptom: 'NaN se espalha: rotações erradas, atores que somem.', cause: 'Alvo na mesma posição do observador: comprimento 0 e divisão por zero.', fix: 'Trate o caso antes (`GetSafeNormal` + `IsZero`, ou `std::optional`).' },
    { title: 'Trocar a ordem do cross', symptom: 'O NPC vira sempre para o lado errado.', cause: '`cross(b, a) = -cross(a, b)`: trocar os operandos inverte o sinal.', fix: 'Fixe a convenção (`cross(forward, toTarget)`) e escreva um teste com um alvo à direita conhecido.' },
  ],
  comprehension: [
    q({ id: 'cmp-len', kind: 'predict', concepts: [C1], skill: 'trace', prompt: 'Qual o comprimento do vetor `(2, 3, 6)`?', accept: ['7', '7.0'], explanation: '`sqrt(4 + 9 + 36) = sqrt(49) = 7`.' }),
    q({ id: 'cmp-normalize', kind: 'choice', concepts: [C1], skill: 'explain', prompt: 'O que normalizar um vetor preserva e o que muda?', options: [{ text: 'Preserva a direção e o sentido; o comprimento passa a ser 1.', correct: true }, { text: 'Preserva o comprimento; a direção passa a apontar para +X.', why: 'Normalizar não gira o vetor.' }, { text: 'Preserva tudo; só converte de double para float.', why: 'Normalizar é dividir pelo comprimento, não mudar o tipo.' }], explanation: 'Dividir cada componente pelo comprimento mantém a seta apontando para o mesmo lado e reduz o tamanho a 1.' }),
    q({ id: 'cmp-front', kind: 'predict', concepts: [C2], skill: 'trace', prompt: 'Forward = `(1, 0, 0)`, direção até o alvo = `(-2, 1, 0)`. Quanto vale o dot?', accept: ['-2', '-2.0'], explanation: '`1·(-2) + 0·1 + 0·0 = -2`: negativo, o alvo está atrás.' }),
    q({ id: 'cmp-cone', kind: 'choice', concepts: [C2], skill: 'explain', prompt: 'Para testar um cone de visão de 90° no total (45° para cada lado), com vetores unitários, qual comparação é correta?', options: [{ text: '`dot(forward, dir) >= cos(45°)`', correct: true }, { text: '`dot(forward, dir) >= 45`', why: 'Um cosseno nunca passa de 1.' }, { text: '`dot(forward, dir) <= cos(45°)`', why: 'O cosseno diminui quando o ângulo aumenta; dentro do cone o dot é maior.' }], explanation: 'Dentro do cone o ângulo é ≤ 45°, logo o cosseno é ≥ cos 45° ≈ 0,707.' }),
    q({ id: 'cmp-cross-perp', kind: 'multi', concepts: [C3], skill: 'explain', prompt: 'Sobre `c = cross(a, b)`, marque o que é sempre verdade (a e b não paralelos).', options: [{ text: '`dot(c, a) = 0`', correct: true }, { text: '`dot(c, b) = 0`', correct: true }, { text: '`cross(b, a) = -c`', correct: true }, { text: '`|c| = |a|·|b|·cos θ`', why: 'O comprimento do cross usa o seno, não o cosseno.' }], explanation: 'O cross é perpendicular aos dois operandos, é anticomutativo e tem comprimento `|a||b|sin θ`.' }),
    q({ id: 'cmp-side', kind: 'predict', concepts: [C3], skill: 'trace', prompt: 'Na Unreal (Z para cima), forward = `(1, 0, 0)` e o alvo está em `(0, 1, 0)`. Quanto vale o componente Z de `cross(forward, alvo)`?', accept: ['1', '1.0'], explanation: '`z = ax·by - ay·bx = 1·1 - 0·0 = 1`: positivo, o alvo está à direita (+Y).' }),
  ],
  exercises: [
    {
      id: 'ex-cone',
      title: 'Frente, atrás e cone de visão',
      kind: 'implement',
      target: 'cpp',
      concepts: [C1, C2],
      prompt: 'A entrada tem o cosseno da meia-abertura do cone, o vetor forward (unitário) do observador, que está na origem, a quantidade de alvos e as coordenadas de cada alvo. Para cada alvo, imprima `sobreposto` se ele estiver na origem; senão, o lado (`frente`, `lateral` ou `atras`, pelo sinal do dot com a direção normalizada) seguido de ` no cone` ou ` fora do cone` (dot ≥ cosseno).',
      requirements: ['Implementar `dot` e `length` sem usar ângulos (`acos`, `atan2`).', 'Tratar o alvo na origem sem dividir por zero.', 'Uma linha de saída por alvo, exatamente no formato pedido.'],
      starter: ex1Starter,
      expectedStdout: 'frente no cone\nfrente fora do cone\natras fora do cone\nlateral fora do cone\n',
      testCases: [
        { label: 'quatro direções', stdin: '0.5\n1 0 0\n4\n10 0 0\n1 5 0\n-3 1 0\n0 7 0\n', expectedStdout: 'frente no cone\nfrente fora do cone\natras fora do cone\nlateral fora do cone\n' },
        { label: 'alvo sobre o observador e fronteira do cone', stdin: '0.6\n0 1 0\n3\n0 0 0\n4 3 0\n-4 3 0\n', expectedStdout: 'sobreposto\nfrente no cone\nfrente no cone\n' },
        { label: 'forward vertical', stdin: '0.9\n0 0 1\n2\n0 0 -2\n1 0 1\n', expectedStdout: 'atras fora do cone\nfrente fora do cone\n' },
      ],
      hints: ['O lado só depende do sinal; o cone depende do valor do dot entre vetores unitários.', 'Calcule `len = length(alvo)`; se for menor que uma tolerância pequena, imprima `sobreposto` e use `continue`.', 'Divida cada componente por `len` e compare `dot(forward, dir)` com `0.0` (lado) e com `cosHalf` (cone).'],
      solution: { code: ex1Solution, explanation: 'O dot entre o forward unitário e a direção normalizada é o cosseno do ângulo até o alvo: o sinal separa frente de atrás, e a comparação com o cosseno da meia-abertura substitui um `acos` por alvo. O caso na origem é tratado antes da divisão, porque um vetor nulo não tem direção. Na fronteira do segundo caso, `(4, 3, 0)` normalizado dá `(0.8, 0.6, 0)` e dot exatamente 0,6 com `(0, 1, 0)`: o `>=` decide que a borda conta como dentro.', notes: [{ line: 16, text: 'Pitágoras em três eixos, reaproveitando o dot.' }, { line: 30, text: 'Tolerância antes da divisão: sem ela, `0/0` produz NaN e as comparações seguintes ficam todas falsas.' }, { line: 36, text: 'Um único dot responde as duas perguntas: o sinal (lado) e o valor (cone).' }] },
    },
    {
      id: 'ex-side',
      title: 'Para que lado virar',
      kind: 'debug',
      target: 'cpp',
      concepts: [C3],
      prompt: 'O programa deveria imprimir `direita`, `esquerda` ou `alinhado` para cada alvo, com os eixos da Unreal (X frente, Y direita, Z para cima), e `sobreposto` quando o alvo está sobre o observador. Os testes mostram respostas trocadas e uma saída estranha. Encontre os defeitos e corrija.',
      requirements: ['Um alvo em +Y, com forward +X, sai `direita`.', 'Um alvo na origem sai `sobreposto`, sem NaN.', 'Manter a decisão por produto vetorial.'],
      starter: ex2Starter,
      expectedStdout: 'direita\nesquerda\nalinhado\n',
      testCases: [
        { label: 'direita, esquerda, à frente', stdin: '1 0 0\n3\n0 1 0\n2 -3 0\n5 0 0\n', expectedStdout: 'direita\nesquerda\nalinhado\n' },
        { label: 'alvo sobre o observador', stdin: '1 0 0\n2\n0 0 0\n-1 2 0\n', expectedStdout: 'sobreposto\ndireita\n' },
        { label: 'forward para +Y', stdin: '0 1 0\n2\n1 0 0\n-1 0 0\n', expectedStdout: 'esquerda\ndireita\n' },
      ],
      hints: ['Calcule à mão `cross((1,0,0), (0,1,0))` e compare com o que o programa calcula.', 'O que `normalized` devolve para `(0, 0, 0)`? E o sinal de um componente de um cross depende do comprimento dos operandos?', 'A ordem dos operandos do cross inverte o sinal; e o teste de lado não precisa de normalização.'],
      solution: { code: ex2Solution, explanation: 'Havia dois defeitos. Primeiro, `cross(toTarget, forward)` tem o sinal oposto de `cross(forward, toTarget)`, então direita e esquerda saíam trocadas. Segundo, normalizar o vetor nulo divide por zero e produz NaN: toda comparação com NaN é falsa, e o programa imprimia `alinhado` para um alvo que não tem direção. Como o sinal do componente Z não depende dos comprimentos, a normalização era desnecessária; removê-la e testar o vetor nulo antes resolve os dois.', notes: [{ line: 11, text: 'A fórmula do cross é a mesma em qualquer engine; o que muda é a leitura do resultado.' }, { line: 22, text: 'Comparar o quadrado do comprimento evita a raiz.' }, { line: 24, text: 'Ordem fixa: forward primeiro.' }] },
    },
    {
      id: 'ex-unreal-cone',
      title: 'Cone de visão em um Actor',
      kind: 'implement',
      target: 'unreal',
      concepts: [C2],
      prompt: 'Em um Actor C++ de teste, declare uma `UFUNCTION(BlueprintPure)` `IsInViewCone(const AActor* Target, float HalfAngleDegrees) const` e implemente-a com `FVector::DotProduct` e `GetSafeNormal`, sem `acos`.',
      requirements: ['Retorna falso para alvo nulo ou sobreposto.', 'Usa o cosseno da meia-abertura, não ângulos.', 'Exposta ao Blueprint como função pura.'],
      starter: `// GuardActor.h — dentro da classe AGuardActor\nUFUNCTION(BlueprintPure, Category = "Perception")\nbool IsInViewCone(const AActor* Target, float HalfAngleDegrees) const;\n\n// GuardActor.cpp\nbool AGuardActor::IsInViewCone(const AActor* Target, float HalfAngleDegrees) const\n{\n    // Direção do guarda até o alvo, normalizada com segurança.\n\n    // Alinhamento com o forward do ator comparado ao cosseno da meia-abertura.\n    return false;\n}\n`,
      hints: ['`Target->GetActorLocation() - GetActorLocation()` é a seta até o alvo.', '`GetSafeNormal()` devolve o vetor nulo quando não há direção; teste com `IsZero()`.'],
      solution: { code: `bool AGuardActor::IsInViewCone(const AActor* Target, float HalfAngleDegrees) const\n{\n    // Sem alvo não há pergunta a responder.\n    if (!Target) { return false; }\n    // Seta do guarda até o alvo; GetSafeNormal evita dividir por zero.\n    const FVector Dir = (Target->GetActorLocation() - GetActorLocation()).GetSafeNormal();\n    if (Dir.IsZero()) { return false; }\n    // Dentro do cone o ângulo é menor, logo o cosseno é maior.\n    const double CosHalf = FMath::Cos(FMath::DegreesToRadians(HalfAngleDegrees));\n    return FVector::DotProduct(GetActorForwardVector(), Dir) >= CosHalf;\n}\n`, explanation: 'A função compara o cosseno do ângulo até o alvo com o cosseno da meia-abertura, o que evita `acos` e seus NaN perto de ±1. `BlueprintPure` faz o nó aparecer sem pino de execução, adequado a uma consulta sem efeitos colaterais; o `const` documenta e garante que nada do ator muda.' },
    },
  ],
  unrealTasks: [
    { id: 'campo-cone', title: 'Ver o cone funcionar no editor', env: 'unreal', goal: 'Confirmar no editor que `IsInViewCone` responde conforme o alvo se move ao redor do guarda.', steps: ['Compile o Actor com `IsInViewCone` e coloque um guarda e um alvo (qualquer Actor) no nível.', 'No Blueprint do guarda, chame `IsInViewCone` no Tick e mostre o resultado com `Print String` ou mude a cor de um componente.', 'Mova o alvo, com o jogo rodando em Simulate, para a frente, para os lados e para trás do guarda.', 'Desenhe o forward com `Draw Debug Line` para ver o eixo de referência.'], evidence: ['O resultado é verdadeiro só quando o alvo está dentro da abertura configurada.', 'Com o alvo exatamente sobre o guarda, o resultado é falso e nada quebra.', 'Mudar `HalfAngleDegrees` alarga ou estreita a região observada.'] },
    { id: 'campo-toolchain', title: 'Conferir os sinais com o compilador', env: 'toolchain', goal: 'Compilar a solução do exercício de cone no seu toolchain e conferir os casos de fronteira.', steps: ['Compile a sua solução de `ex-cone` com C++20 e warnings ligados.', 'Execute com a entrada do caso "alvo sobre o observador e fronteira do cone".', 'Troque o `>=` por `>` e execute de novo.'], evidence: ['Com `>=`, as duas últimas linhas saem `frente no cone`.', 'Com `>`, a saída muda ou não muda — e você sabe explicar por quê com o valor do dot calculado em double.'] },
  ],
  challenges: [
    { id: 'des-prioridade', title: 'Quem o guarda olha primeiro', text: 'Com vários alvos no cone, escolha um critério que combine alinhamento (dot) e distância, implemente-o em C++ padrão com testes de fronteira e justifique por que ele não troca de alvo a cada frame quando dois candidatos empatam.' },
    { id: 'des-lockon', title: 'Lock-on de terceira pessoa', text: 'Projete a seleção de alvo de um lock-on: cone em torno da câmera, preferência por alvos perto do centro da tela, troca para a esquerda ou direita com o analógico. Defina as operações vetoriais, os casos degenerados (alvo sobre o jogador, câmera vertical) e os testes geométricos que provam o comportamento. Não use IA para projetar ou implementar.', open: true },
  ],
  mastery: [
    q({ id: 'dom-diff', kind: 'predict', concepts: [C1], skill: 'trace', prompt: 'Um NPC em `(1, 2, 0)` olha para um item em `(4, 6, 0)`. Qual o comprimento da seta do NPC até o item?', accept: ['5', '5.0'], explanation: '`(4,6,0) - (1,2,0) = (3,4,0)`, de comprimento 5.' }),
    q({ id: 'dom-norm-zero', kind: 'choice', concepts: [C1], skill: 'debug', prompt: 'Um ator some da tela depois de ser empurrado para a posição exata de outro. O código calcula `dir = (b - a) / length(b - a)` e usa `dir` para girar. Qual a causa mais provável?', options: [{ text: 'Divisão por zero: o vetor nulo vira NaN e contamina a rotação.', correct: true }, { text: 'O comprimento ficou negativo.', why: 'Um comprimento nunca é negativo.' }, { text: 'O dot entre `a` e `b` passou de 1.', why: 'Não há dot neste cálculo.' }], explanation: 'Com `a == b`, o comprimento é 0 e cada componente vira `0/0 = NaN`; qualquer transform calculado a partir disso fica inválido.' }),
    q({ id: 'dom-order', kind: 'order', concepts: [C2], skill: 'design', prompt: 'Ordene os passos de um teste de cone eficiente, executado para muitos alvos por frame.', items: ['Calcular `cos(meia-abertura)` uma vez, fora do laço', 'Calcular a seta `alvo - observador`', 'Descartar alvos sobrepostos (comprimento quase zero)', 'Normalizar a seta', 'Comparar `dot(forward, dir)` com o cosseno'], explanation: 'O cosseno é invariante no laço; a seta precisa existir antes de ser testada e normalizada; a comparação vem por último.' }),
    q({ id: 'dom-lines', kind: 'lines', concepts: [C2], skill: 'review', prompt: 'Em revisão de código, marque as linhas que tornam este teste de visão incorreto.', code: { lang: 'cpp', code: 'bool sees(Vec3 eye, Vec3 forward, Vec3 target) {\n    const Vec3 to = eye - target;\n    const double d = dot(forward, to);\n    return d >= 60.0;\n}' }, correctLines: [2, 4], explanation: 'A linha 2 calcula a seta ao contrário (do alvo para o olho), invertendo o sinal; a linha 4 compara um dot (sem normalizar, e no melhor caso um cosseno) com graus.' }),
    q({ id: 'dom-dist2', kind: 'multi', concepts: [C1, C2], skill: 'explain', prompt: 'Para decidir se um alvo está a menos de 10 m, quais formas são corretas e evitam `sqrt`?', options: [{ text: '`dot(to, to) < 100`', correct: true }, { text: '`length(to) < 10`', why: 'Correta, mas usa sqrt.' }, { text: '`dot(to, to) < 10`', why: 'Compara a distância ao quadrado com 10, não com 100.' }, { text: '`to.x*to.x + to.y*to.y + to.z*to.z < 100`', correct: true }], explanation: 'O quadrado da distância é `dot(to, to)`; comparar com o quadrado do limite preserva a ordem para valores não negativos.' }),
    q({ id: 'dom-cross-sign', kind: 'predict', concepts: [C3], skill: 'trace', prompt: 'Com Z para cima, quanto vale o componente Z de `cross((0, 1, 0), (1, 0, 0))`?', accept: ['-1', '-1.0'], explanation: '`z = ax·by - ay·bx = 0·0 - 1·1 = -1`. É o oposto de `cross((1,0,0),(0,1,0)).z`, porque o cross é anticomutativo.' }),
    q({ id: 'dom-cross-len', kind: 'choice', concepts: [C3], skill: 'explain', prompt: 'Dois vetores não nulos têm `cross(a, b) = (0, 0, 0)`. O que se conclui?', options: [{ text: 'São paralelos (mesmo sentido ou opostos).', correct: true }, { text: 'São perpendiculares.', why: 'Perpendiculares dão o maior comprimento de cross, não zero.' }, { text: 'Têm o mesmo comprimento.', why: 'O comprimento dos operandos não anula o cross; o ângulo sim.' }], explanation: '`|a × b| = |a||b| sin θ`; com a e b não nulos, só zera quando sin θ = 0, isto é, θ = 0° ou 180°.' }),
    q({ id: 'dom-open', kind: 'open', concepts: [C2, C3], skill: 'design', prompt: 'Um designer pede que o guarda "perceba o jogador pelo canto do olho": um cone estreito de visão nítida e um cone largo de visão periférica, que só detecta movimento, e que o guarda vire para o lado certo. Descreva as operações vetoriais, os valores pré-calculados, os casos degenerados e os testes que você escreveria.', rubric: ['Usa dois cossenos pré-calculados (estreito e largo) comparados com o dot da direção normalizada.', 'Decide o lado com dot no vetor da direita ou sinal do cross com convenção de eixos explícita.', 'Trata alvo sobreposto e evita acos.', 'Propõe testes com alvos em posições conhecidas, incluindo as fronteiras dos dois cones.'], modelAnswer: 'Calcular uma vez cos(α_nítido) e cos(α_periférico). Por frame: to = alvo − guarda; se |to|² for quase zero, não decidir; dir = to/|to|; d = dot(forward, dir). Se d ≥ cos(α_nítido), vê; se d ≥ cos(α_periférico), só detecta se o alvo se moveu além de um limiar. Para virar: sinal de dot(right, to) (ou de cross(forward, to).z com Z para cima). Testes: alvos em +X, ±Y, −X, exatamente nas duas fronteiras, e sobreposto.', explanation: 'Dois cones são dois limiares sobre o mesmo dot: o cosseno de cada abertura é calculado uma vez, e o lado vem de um segundo dot (ou do sinal do cross) com a convenção de eixos escrita. Os testes de fronteira provam a decisão sobre >= e evitam regressões silenciosas.' }),
    q({ id: 'dom-investigate', kind: 'choice', concepts: [C2], skill: 'investigate', prompt: 'Um teste de cone aceita alvos cada vez mais fora do ângulo à medida que eles se afastam. Que hipótese explica isso e como confirmá-la?', options: [{ text: 'A direção não está normalizada; imprimir o dot para o mesmo ângulo a distâncias diferentes deve mostrar valores crescentes.', correct: true }, { text: 'O `cos` foi calculado em graus; trocar para radianos resolve.', why: 'Um erro de unidade daria um limiar errado, mas constante com a distância.' }, { text: 'Erro de ponto flutuante acumulado; usar float resolve.', why: 'O efeito cresce sistematicamente com a distância, não é ruído; e float tem menos precisão que double.' }], explanation: 'Sem normalização, dot = |a||b|cos θ cresce com |b|; o experimento que varia só a distância isola a causa.' }),
  ],
  summary: [
    'Vetores representam posições e direções; `alvo - eu` é a seta que sai de mim e chega ao alvo.',
    'O dot é barato: o sinal decide frente/atrás e, com vetores unitários, o valor é o cosseno do ângulo.',
    'Cones de visão comparam o dot com o cosseno da meia-abertura, calculado uma vez: sem `acos` por alvo.',
    'O cross é perpendicular aos operandos e anticomutativo; o sinal de um componente decide o lado, conforme a convenção de eixos.',
    'Normalize só quando precisa de direção, e nunca o vetor nulo: `GetSafeNormal` e `std::optional` tornam o caso explícito.',
    'Na Unreal: X frente, Y direita, Z para cima; `FVector` usa double; `DotProduct`, `CrossProduct` e os nós de Blueprint correspondentes.',
  ],
  flashcards: [
    { id: 'fc-dot-def', front: 'Fórmula do produto escalar de `a` e `b` em 3D.', back: '`ax·bx + ay·by + az·bz` = `|a|·|b|·cos θ`.', concepts: [C2] },
    { id: 'fc-dot-sign', front: 'O que o sinal de `dot(forward, alvo - eu)` diz?', back: 'Positivo: na frente. Negativo: atrás. Zero: exatamente ao lado.', concepts: [C2] },
    { id: 'fc-cone', front: 'Como testar um cone de meia-abertura α sem `acos`?', back: '`dot(forward, normalize(alvo - eu)) >= cos(α)`, com `cos(α)` pré-calculado.', concepts: [C2] },
    { id: 'fc-cross-def', front: 'Fórmula do produto vetorial `a × b`.', back: '`(ay·bz − az·by, az·bx − ax·bz, ax·by − ay·bx)`.', concepts: [C3] },
    { id: 'fc-cross-anti', front: 'Quanto vale `b × a` em função de `a × b`?', back: '`−(a × b)`: trocar a ordem inverte o sentido.', concepts: [C3] },
    { id: 'fc-side-ue', front: 'Na Unreal, como saber se o alvo está à direita?', back: '`dot(GetActorRightVector(), alvo − eu) > 0`, equivalente a `cross(forward, alvo − eu).Z > 0` com Z para cima.', concepts: [C3] },
    { id: 'fc-length', front: 'Como comparar distâncias sem `sqrt`?', back: 'Compare quadrados: `dot(to, to) < limite²`.', concepts: [C1] },
    { id: 'fc-normalize-zero', front: 'O que acontece ao normalizar o vetor nulo dividindo pelo comprimento?', back: '`0/0` = NaN em cada componente; trate antes (`GetSafeNormal` + `IsZero`).', concepts: [C1] },
  ],
  glossary: [
    { id: 'vector-3d', term: 'vector', pt: 'vetor', definition: 'Tripla de números (x, y, z) que representa uma posição ou uma direção com tamanho; na Unreal, `FVector`.', usage: 'Subtract the two locations to get the vector from the guard to the target.' },
    { id: 'dot-product', term: 'dot product', pt: 'produto escalar', definition: 'Soma dos produtos componente a componente; igual a |a||b|cos θ, e por isso mede alinhamento entre direções.', usage: 'Check the sign of the dot product to know whether the target is in front.', aliases: ['scalar product'] },
    { id: 'cross-product', term: 'cross product', pt: 'produto vetorial', definition: 'Vetor perpendicular aos dois operandos, de comprimento |a||b|sin θ, cujo sentido depende da ordem dos operandos.', usage: 'Use the cross product to build a perpendicular axis or to tell left from right.', aliases: ['vector product'] },
    { id: 'unit-vector', term: 'unit vector', pt: 'vetor unitário', definition: 'Vetor de comprimento 1; guarda só direção e sentido. O dot entre dois deles é o cosseno do ângulo.', usage: 'Both vectors must be unit vectors before you compare the dot product with a cosine.' },
    { id: 'normalize-vector', term: 'normalize', pt: 'normalizar', definition: 'Dividir um vetor pelo seu comprimento para obter um vetor unitário; indefinido para o vetor nulo.', usage: 'Normalize the direction, but guard against a zero-length vector first.', see: ['unit-vector'] },
    { id: 'vector-magnitude', term: 'magnitude', pt: 'comprimento (norma)', definition: 'Tamanho de um vetor, sqrt(x² + y² + z²); compare quadrados quando só a ordem importa.', usage: 'Compare squared magnitudes to avoid a square root in the hot loop.', aliases: ['length'] },
    { id: 'vector-projection', term: 'projection', pt: 'projeção', definition: 'Componente de um vetor ao longo de uma direção unitária, dada pelo dot com essa direção.', usage: 'The projection of the velocity onto the forward vector tells how fast the character moves ahead.' },
    { id: 'handedness', term: 'handedness', pt: 'orientação do sistema (mão esquerda ou direita)', definition: 'Convenção que fixa como os eixos se relacionam e, com ela, como se lê o sentido do produto vetorial; a Unreal usa um sistema de mão esquerda com Z para cima.', usage: 'Handedness explains why the same cross product formula points the other way in another engine.' },
  ],
  references: [
    { title: 'Coordinate System and Spaces in Unreal Engine', url: epic('coordinate-system-and-spaces-in-unreal-engine'), source: 'Epic', note: 'Eixos, orientação e espaços da engine.' },
    { title: 'Large World Coordinates in Unreal Engine 5', url: epic('large-world-coordinates-in-unreal-engine-5'), source: 'Epic', note: 'Por que os tipos de vetor da engine usam double.' },
    { title: 'Exposing C++ to Blueprints Visual Scripting', url: epic('exposing-cplusplus-to-blueprints-visual-scripting-in-unreal-engine'), source: 'Epic', note: 'UFUNCTION(BlueprintPure) usada no exercício de Unreal.' },
    { title: 'std::sqrt', url: 'https://en.cppreference.com/w/cpp/numeric/math/sqrt', source: 'cppreference' },
    { title: 'std::acos', url: 'https://en.cppreference.com/w/cpp/numeric/math/acos', source: 'cppreference', note: 'Domínio [-1, 1]; fora dele o resultado é NaN (erro de domínio).' },
    { title: 'std::optional', url: 'https://en.cppreference.com/w/cpp/utility/optional', source: 'cppreference' },
  ],
};

const lab = {
  kind: 'guided-trace',
  id: 'math-vectors-trace',
  title: 'Bancada de rastreamento — sinais do dot e do cross',
  lessonId: L,
  objective: 'Prever o sinal e o valor do produto escalar e do produto vetorial em casos pequenos, e ver a normalização produzir um vetor de comprimento 1.',
  simplification: 'Rastreamento guiado de três programas finitos, com estados e saídas escritos à mão e conferidos por compilação real no import do pacote. Não interpreta C++ nem desenha em 3D; os vetores ficam no plano XY.',
  experiments: [
    { do: 'Selecione "Dot: frente e atrás". Preveja os dois números antes de avançar.', observe: 'Saída `3 -2`: o alvo à frente tem dot positivo e o de trás, negativo.' },
    { do: 'Selecione "Cross: a ordem importa". Preveja os dois componentes Z.', observe: 'Saída `1 -1`: trocar os operandos inverte o sinal.' },
    { do: 'Selecione "Normalizar (3, 4, 0)". Preveja o comprimento antes e depois.', observe: 'Saída `5 0.6 0.8 1`: a direção é mantida e o comprimento passa a 1.' },
  ],
  cases: [
    { title: 'Dot: frente e atrás', code: traceDot, steps: [['forward = (1, 0, 0)', 'O observador olha para +X.'], ['dot(forward, (3, 4, 0)) = 3', 'Só o componente X sobrevive: 1·3 + 0·4 + 0·0.'], ['dot(forward, (-2, 1, 0)) = -2', 'Negativo: o alvo está atrás.']], output: '3 -2\n' },
    { title: 'Cross: a ordem importa', code: traceCross, steps: [['a = cross((1,0,0), (0,1,0))', 'z = 1·1 − 0·0 = 1.'], ['b = cross((0,1,0), (1,0,0))', 'z = 0·0 − 1·1 = −1.'], ['a.z = 1, b.z = -1', 'O cross é anticomutativo.']], output: '1 -1\n' },
    { title: 'Normalizar (3, 4, 0)', code: traceNorm, steps: [['len = 5', 'sqrt(9 + 16 + 0).'], ['dir = (0.6, 0.8, 0)', 'Cada componente dividido por 5.'], ['length(dir) = 1', 'Sobra só a direção.']], output: '5 0.6 0.8 1\n' },
  ],
};

const pkg = {
  format: 'cerne-content-package',
  version: 1,
  id: 'math-vectors-demo',
  release: '1.0.0',
  title: 'Demonstração do Content Manager: Vetores, dot e cross',
  summary: 'Pacote de demonstração do formato 1: produz a aula planejada math-vectors (área 4) com um laboratório de rastreamento guiado. Não é instalado na plataforma sem revisão editorial do responsável.',
  authors: ['Cerne (rascunho gerado para demonstração; revisão editorial humana pendente)'],
  concepts: [
    { id: C1, name: 'Operações com vetores', summary: 'Somar, subtrair, escalar, medir e normalizar vetores 3D com segurança.', lessonId: L, requires: ['floating-point'] },
    { id: C2, name: 'Produto escalar', summary: 'Decidir frente/atrás e cones de visão pelo sinal e pelo valor do dot.', lessonId: L, requires: [C1] },
    { id: C3, name: 'Produto vetorial', summary: 'Obter perpendiculares e decidir esquerda/direita pelo sinal do cross.', lessonId: L, requires: [C2] },
  ],
  lessons: [lesson],
  labs: [lab],
  interview: [
    {
      id: 'math-interview-dot-cross',
      category: 'math',
      question: 'How would you check whether a target is inside an NPC field of view, and on which side it is?',
      concepts: [C2, C3, C1],
      lessonId: L,
      outline: ['Direção até o alvo com `alvo - eu`, tratando o vetor nulo.', 'Dot com o forward contra o cosseno da meia-abertura, pré-calculado: sem `acos` por alvo.', 'Lado pelo dot com o vetor da direita, ou pelo sinal do cross com a convenção de eixos explícita.'],
      modelAnswer: 'Calculo a seta do NPC até o alvo (`alvo - eu`) e, se o comprimento for quase zero, não decido nada, porque não há direção. Normalizo a seta e comparo `dot(forward, dir)` com o cosseno da meia-abertura, calculado uma vez: dentro do cone o ângulo é menor, então o cosseno é maior, e evito `acos` e seus NaN perto de ±1. Para o lado, uso o dot com o vetor da direita do ator, ou o sinal de `cross(forward, dir).z` com Z para cima, deixando a convenção de eixos escrita. Para distância, comparo quadrados. Testo com alvos em posições conhecidas, nas fronteiras e sobrepostos.',
      sayIt: 'I compare the dot product with a precomputed cosine, so there is no acos per target.',
      followUps: ['What changes if the forward vector is not normalized?'],
    },
  ],
  removals: [],
};

writeFileSync(out, `${JSON.stringify(pkg, null, 2)}\n`);
console.log('ok', out);
