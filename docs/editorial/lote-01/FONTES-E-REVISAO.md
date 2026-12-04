# Registro editorial e fontes consultadas

Consultas realizadas nesta revisão: documentação Epic 5.8 e páginas de referência C++ (usar as regras aplicáveis a C++20, não novidades C++26). Texto original em português, sem copiar passagens das fontes. Autoria: ChatGPT; revisão humana independente não realizada.

| Aula | Afirmações novas ou esclarecidas | Referência consultada |
|---|---|---|
| Primeiro programa | main é entrada designada em ambiente hospedado; seu retorno comunica status, não texto; instruções em bloco; stdin é fluxo de entrada | https://en.cppreference.com/cpp/language/main_function ; https://en.cppreference.com/cpp/language/return ; https://en.cppreference.com/cpp/language/statements ; https://en.cppreference.com/cpp/io/cin ; https://en.cppreference.com/cpp/header/iostream |
| Tipos | quociente inteiro trunca rumo a zero; resto complementa a divisão; converter depois não recupera a fração; não dividir inteiro por zero; inicialização por chaves recusa narrowing; precedência não determina ordem geral de avaliação | https://en.cppreference.com/cpp/language/operator_arithmetic ; https://en.cppreference.com/cpp/language/list_initialization ; https://en.cppreference.com/cpp/language/operator_precedence ; https://en.cppreference.com/cpp/language/eval_order |
| Tipos e ponte web | number de TypeScript corresponde ao número de JavaScript, não ao int de C++ | https://www.typescriptlang.org/docs/handbook/2/everyday-types.html |
| Condições | operadores lógicos embutidos resultam em bool; && e || fazem curto-circuito; teste anterior à divisão pode evitar operação inválida; if/else escolhe ramo | https://en.cppreference.com/cpp/language/operator_logical ; https://en.cppreference.com/cpp/language/if ; https://en.cppreference.com/cpp/language/operator_comparison |
| Condições e ponte web | && e || de JavaScript podem devolver operandos, não necessariamente booleanos | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_AND ; https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_OR |
| Laços | for inicializa uma vez; testa antes do corpo, atualiza depois; while pode executar zero vezes; continue de for passa pela atualização, continue de while volta ao teste | https://en.cppreference.com/cpp/language/for ; https://en.cppreference.com/cpp/language/while ; https://en.cppreference.com/cpp/language/operator_arithmetic |
| Unreal, todas | UE_LOG recebe categoria, nível e formato; Display escreve no log; Output Log permite observar mensagens; TEXT usado nos exemplos da engine; Branch e ForLoop possuem controle de fluxo e índices inicial/final | https://dev.epicgames.com/documentation/unreal-engine/logging-in-unreal-engine?application_version=5.8 ; https://dev.epicgames.com/documentation/unreal-engine/fstring-in-unreal-engine?application_version=5.8 ; https://dev.epicgames.com/documentation/unreal-engine/flow-control-in-unreal-engine?application_version=5.8 |

## Limitações e decisões

- Os exemplos de gameplay são regras educacionais isoladas, não reconstruções de jogos comerciais.
- Não foram introduzidas medições de desempenho, previsões de ciclos, layout de hardware ou afirmações de implementação de jogos comerciais.
- O comportamento do debugger foi referenciado pelas atividades dos dossiês; a navegação e o estado real devem ser verificados pelo mantenedor.
- A proteção de entrada com if e std::cin na primeira aula é uma antecipação explicitamente rotulada, não domínio exigido de condições antes da terceira aula.
- As referências originais foram preservadas salvo adições. Não foi executada uma auditoria exaustiva de disponibilidade de todos os links antigos. As fontes listadas conferem os pontos novos centrais.
- Os trechos UE_LOG foram conferidos documentalmente, não compilados; a ponte Unreal não comprova esses trechos específicos. Não presumir curto-circuito dos nós pure de Blueprint.
- O formato não permite alterar conceitos definidos, laboratórios, questões de entrevista ou currículo. Não alterei nenhum deles. Foram ajustados alguns vínculos de instrumentos de avaliação aos conceitos já existentes. Não foi feita migração retroativa de tentativas.
- O conteúdo anterior não foi reescrito integralmente: mantive o que continuava útil e corrigi pontos identificados. A rubrica oficial e a validação de mérito por humano ainda não rodaram.
