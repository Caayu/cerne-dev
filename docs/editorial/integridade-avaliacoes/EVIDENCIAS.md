# Etapa 08.1 — evidências antes da alteração

Registro feito sobre a `main` `fdb69d9bab1464ed0a8c68b57da3a96264259e2f`, antes de qualquer mudança de conteúdo. As dez aulas foram materializadas como a plataforma as monta (aula em TypeScript mais revisão instalada) e lidas por inteiro; uma triagem mecânica (frases e sequências de seis palavras das respostas) serviu só para apontar onde olhar. A classificação é por leitura. Cada trecho abaixo foi conferido contra o conteúdo materializado na geração deste arquivo.

Ordem da página: seções, Erros comuns, Compreensão, Prática, Avaliação de domínio, Resumo. O resumo fica abaixo da avaliação, mas é visível o tempo todo, sem bloqueio; por isso conta como exposição.

## Critérios

- **A**: ensino legítimo da regra, definição ou API que o aluno precisa aplicar.
- **B**: cópia literal (frase inteira) de modelo, explicação ou alternativa correta de uma questão de domínio, em um lugar cuja função não é ensinar o conceito pela primeira vez.
- **C**: resposta pronta, quase literal ou resolvida para o mesmo cenário (comparação, desenho de experimento, diagnóstico), além de enunciar a regra.
- **D**: repetição formativa (verificação, exercício, compreensão, erro comum) aceitável para compreensão.

## Inventário B e C

| Aula | B | C | Total |
|---|---|---|---|
| cpp-templates | 3 | 4 | 7 |
| cpp-lambdas-callables | 3 | 3 | 6 |
| cpp-value-categories | 3 | 3 | 6 |
| cpp-error-handling | 3 | 3 | 6 |
| cpp-generic-design | 4 | 7 | 11 |
| cpp-metaprogramming | 3 | 5 | 8 |
| cpp-memory-layout | 4 | 3 | 7 |
| cpp-allocators | 3 | 0 | 3 |
| cpp-data-oriented | 3 | 0 | 3 |
| cpp-concurrency | 3 | 0 | 3 |
| **Total** | **32** | **28** | **60** |

## cpp-templates

| Local | Trecho antes | Questão | Classe | Ação |
|---|---|---|---|---|
| seção debug, bloco 1 | `Um Bag<T,N> usa N positivo e verifica índice menor que N; testa as capacidades 1 e 4 com dois tipos. A definição fica no header ou as especializações permitidas são in...` | m-open | B | Substituir o bloco inteiro por uma investigação em outro problema, só com perguntas. |
| resumo 4 | `Argumentos de template podem ser escritos entre < e >.` | m-choice-1 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| resumo 5 | `O compilador precisa distinguir categorias de nomes dependentes.` | m-choice-2 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| erro comum 3 | `Uma função virtual \| O que typename T::value_type indica? \| A interpretação “Uma função virtual” não corresponde ao contrato. \| O compilador precisa distinguir categor...` | m-choice-2 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| erro comum 4 | `Instanciar todo tipo existente \| Qual estratégia para só int e float em biblioteca fechada? \| A interpretação “Instanciar todo tipo existente” não corresponde ao contr...` | m-choice-3 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| seção debug, bloco 0 | `Se o conjunto de tipos é fechado, ele pode permitir centralizar as instanciações.` | m-choice-3 | C | Manter as duas primeiras perguntas de revisão e retirar só a terceira frase. |
| seção cpp, bloco 2 | `twice<double>(3)` | m-choice-1 | C | Manter o exemplo de argumento explícito com outra função e outro valor. |

Respostas afetadas:

- `m-open` — Projete um template de inventário com capacidade fixa e tipos diferentes. Explique como testar N=1, N=4 e a separação em arquivos. Explicação: Um Bag&lt;T,N&gt; usa N positivo e verifica índice menor que N; testa as capacidades 1 e 4 com dois tipos. A definição fica no header ou as especializações permitidas são in...
- `m-choice-1` — Como escolher double explicitamente em twice(3)? Correta: twice&lt;double&gt;(3). Explicação: Argumentos de template podem ser escritos entre &lt; e &gt;.
- `m-choice-2` — O que typename T::value_type indica? Correta: O nome dependente representa um tipo. Explicação: O compilador precisa distinguir categorias de nomes dependentes.
- `m-choice-3` — Qual estratégia para só int e float em biblioteca fechada? Correta: Considerar instanciação explícita e testar linking. Explicação: O conjunto fechado pode permitir centralizar instanciações.

## cpp-lambdas-callables

| Local | Trecho antes | Questão | Classe | Ação |
|---|---|---|---|---|
| seção debug, bloco 1 | `Para o filtro síncrono posso referenciar dados garantidamente vivos. Para o callback armazenado copio parâmetros pequenos e uso um mecanismo de validade/propriedade pa...` | m-open | B | Substituir o bloco inteiro por uma investigação em outro problema, só com perguntas. |
| resumo 4 | `std::function pode estar vazio.` | m-choice-1 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| resumo 5 | `Endereço e propriedade são conceitos diferentes.` | m-choice-2 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| erro comum 3 | `Sim, transforma em shared_ptr \| Um ponteiro capturado por valor garante lifetime? \| A interpretação “Sim, transforma em shared_ptr” não corresponde ao contrato. \| Ende...` | m-choice-2 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| erro comum 4 | `Criar thread sempre \| Qual design para callback síncrono genérico? \| A interpretação “Criar thread sempre” não corresponde ao contrato. \| O tipo concreto pode ser usad...` | m-choice-3 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| seção debug, bloco 0 | `Em chamada síncrona recebida por template, o tipo concreto pode ser usado diretamente.` | m-choice-3 | C | Reescrever como pergunta de revisão, sem a conclusão. |

Respostas afetadas:

- `m-open` — Projete filtros de alvo para uma busca síncrona e um evento executado depois do fim da função. Explicação: Para o filtro síncrono posso referenciar dados garantidamente vivos. Para o callback armazenado copio parâmetros pequenos e uso um mecanismo de validade/propriedade pa...
- `m-choice-1` — Como tratar um callback opcional guardado em std::function? Correta: Verificar presença antes da chamada. Explicação: std::function pode estar vazio.
- `m-choice-2` — Um ponteiro capturado por valor garante lifetime? Correta: Não, copia o endereço. Explicação: Endereço e propriedade são conceitos diferentes.
- `m-choice-3` — Qual design para callback síncrono genérico? Correta: Receber callable por template quando adequado. Explicação: O tipo concreto pode ser usado diretamente.

## cpp-value-categories

| Local | Trecho antes | Questão | Classe | Ação |
|---|---|---|---|---|
| seção debug, bloco 1 | `Uma factory pode receber um lvalue cuja posse não foi oferecida. std::move permitiria consumir esse objeto. std::forward<T> respeita a dedução; ainda é preciso garanti...` | m-open | B | Substituir o bloco inteiro por uma investigação em outro problema, só com perguntas. |
| resumo 4 | `A intenção do chamador deve ser preservada.` | m-choice-1 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| resumo 5 | `Referência encaminhada não é ownership.` | m-choice-2 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| erro comum 3 | `Sempre \| O forwarding prolonga lifetime? \| A interpretação “Sempre” não corresponde ao contrato. \| Referência encaminhada não é ownership.` | m-choice-2 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| erro comum 4 | `Todo getter const \| Em que situação std::forward é útil? \| A interpretação “Todo getter const” não corresponde ao contrato. \| Use quando categoria precisa sobreviver a...` | m-choice-3 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| seção debug, bloco 0 | `Use std::forward quando essa categoria precisa sobreviver ao encaminhamento.` | m-choice-3 | C | Reescrever como pergunta de revisão, sem a conclusão. |

Respostas afetadas:

- `m-open` — Explique por que uma factory com template&lt;class T&gt; make(T&& x) não deveria sempre chamar std::move(x). Explicação: Uma factory pode receber um lvalue cuja posse não foi oferecida. std::move permitiria consumir esse objeto. std::forward&lt;T&gt; respeita a dedução; ainda é preciso garanti...
- `m-choice-1` — Por que não aplicar std::move a qualquer argumento? Correta: Pode permitir consumo não desejado de lvalue. Explicação: A intenção do chamador deve ser preservada.
- `m-choice-2` — O forwarding prolonga lifetime? Correta: Não. Explicação: Referência encaminhada não é ownership.
- `m-choice-3` — Em que situação std::forward é útil? Correta: Wrapper que encaminha argumento deduzido. Explicação: Use quando categoria precisa sobreviver ao encaminhamento.

## cpp-error-handling

| Local | Trecho antes | Questão | Classe | Ação |
|---|---|---|---|---|
| seção debug, bloco 1 | `Uso enum de erro para saldo insuficiente e inventário cheio. Preparo inserção em estado temporário ou garanto capacidade antes de debitar; se falhar, preservo saldo e ...` | m-open | B | Substituir o bloco inteiro por uma investigação em outro problema, só com perguntas. |
| resumo 4 | `Pode haver alteração de estado conforme contrato.` | m-choice-1 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| resumo 5 | `O contrato noexcept não permite propagação.` | m-choice-2 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| erro comum 3 | `Retorno automático false \| Qual efeito de violar noexcept por exceção que escapa? \| A interpretação “Retorno automático false” não corresponde ao contrato. \| O contrat...` | m-choice-2 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| erro comum 4 | `Optional sozinho sem contexto \| Qual interface distingue múltiplas falhas? \| A interpretação “Optional sozinho sem contexto” não corresponde ao contrato. \| Status pode...` | m-choice-3 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| seção debug, bloco 0 | `Quando há várias causas, um status pode representar cada uma.` | m-choice-3 | C | Reescrever como pergunta de revisão, sem a conclusão. |

Respostas afetadas:

- `m-open` — Projete compra de item com saldo e espaço no inventário. Descreva falhas esperadas e garantia de estado. Explicação: Uso enum de erro para saldo insuficiente e inventário cheio. Preparo inserção em estado temporário ou garanto capacidade antes de debitar; se falhar, preservo saldo e ...
- `m-choice-1` — Garantia básica promete o quê? Correta: Estado válido e sem vazamento. Explicação: Pode haver alteração de estado conforme contrato.
- `m-choice-2` — Qual efeito de violar noexcept por exceção que escapa? Correta: Terminate. Explicação: O contrato noexcept não permite propagação.
- `m-choice-3` — Qual interface distingue múltiplas falhas? Correta: Status enum explícito. Explicação: Status pode representar cada causa.

## cpp-generic-design

| Local | Trecho antes | Questão | Classe | Ação |
|---|---|---|---|---|
| seção debug, bloco 1 | `O concept exige { s.damage() } -> std::same_as<int> sobre const T&. static_assert testa tipos compatíveis e incompatíveis; testes de runtime verificam valores válidos,...` | m-open | B | Substituir o bloco inteiro por uma investigação em outro problema, só com perguntas. |
| resumo 4 | `Conversibilidade admite outros tipos.` | m-choice-1 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| resumo 5 | `Subsumption usa normalização de restrições.` | m-choice-2 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| erro comum 3 | `Para forçar alocação \| Por que compor concepts nomeados? \| A interpretação “Para forçar alocação” não corresponde ao contrato. \| Subsumption usa normalização de restri...` | m-choice-2 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| erro comum 4 | `Sempre \| O erro no corpo de função selecionada é automaticamente SFINAE? \| A interpretação “Sempre” não corresponde ao contrato. \| O contexto imediato é uma limitação ...` | m-choice-3 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| seção debug, bloco 0 | `lembre: O contexto imediato é uma limitação central.` | m-choice-3 | B | Reescrever como pergunta de revisão, sem a conclusão. |
| resumo 6 | `Subsumption depende de restrições normalizadas compartilhadas; equivalência intuitiva não basta.` | m-l07-ordering | C | Trocar por síntese. |
| resumo 7 | `Falha no corpo selecionado não é o mesmo que falha de substituição no contexto imediato.` | m-l07-sfinae-signature | C | Trocar por síntese. |
| seção deep, bloco 2 | Compare a falha do `decltype(t.health())` no tipo de retorno com a mesma expressão dentro do corpo | m-l07-sfinae-signature | C | Ensinar a regra geral (declaração participa da substituição; corpo é instanciado depois da seleção), sem o par health()/int. |
| seção cpp, bloco 2 | troque `int inspect(int x)` por um fallback `int inspect(...)` | m-l07-sfinae-fallback | C | Manter a ressalva de que a saída não prova o descarte e o que um parâmetro `...` aceita; retirar a receita do experimento. |
| seção model, bloco 2 | Suponha duas funções com parâmetros idênticos: uma exige `HasHealth<T>`; outra exige `HasHealth<T> && HasArmor<T>`. | m-l07-ordering | C | Enunciar a regra com restrições abstratas A e B, sem o cenário avaliado. |

Respostas afetadas:

- `m-open` — Projete concept DamageSource que exige damage() const retornando int e descreva um teste de semântica que o concept não garante. Explicação: O concept exige { s.damage() } -&gt; std::same_as&lt;int&gt; sobre const T&. static_assert testa tipos compatíveis e incompatíveis; testes de runtime verificam valores válidos,...
- `m-choice-1` — Qual contrato é mais estrito quanto ao retorno? Correta: same_as&lt;int&gt;. Explicação: Conversibilidade admite outros tipos.
- `m-choice-2` — Por que compor concepts nomeados? Correta: Para preservar relações de restrições reconhecidas pelo compilador. Explicação: Subsumption usa normalização de restrições.
- `m-choice-3` — O erro no corpo de função selecionada é automaticamente SFINAE? Correta: Não. Explicação: O contexto imediato é uma limitação central.
- `m-l07-ordering` — Explique por que reutilizar HasHealth em dois overloads ajuda a selecionar a versão que também exige HasArmor. Explicação: Para parâmetros equivalentes, a composição que reutiliza HasHealth compartilha a restrição atômica e é mais restrita quando HasArmor também é satisfeito. Duas requires...
- `m-l07-sfinae-signature` — Um template tenta formar decltype(x.health()) no retorno; outro tenta chamar health() só no corpo. Compare os diagnósticos para int. Explicação: No tipo de retorno dependente, a falha de substituição no contexto imediato pode retirar o candidato. Se o segundo for selecionado, a chamada inválida em seu corpo cau...
- `m-l07-sfinae-fallback` — Como provar que uma função de fallback foi selecionada por SFINAE, e não por uma condição em runtime? Explicação: O fallback precisa perder para o template quando este é viável: por exemplo `int inspect(...)`, que aceita qualquer argumento e é o último na preferência. Com `-&gt; decl...

## cpp-metaprogramming

| Local | Trecho antes | Questão | Classe | Ação |
|---|---|---|---|---|
| seção debug, bloco 1 | `Gero std::array constexpr com fórmula definida, static_assert verifica limites de configuração e runtime valida índice. Uso traits para selecionar tipos compatíveis, n...` | m-open | B | Substituir o bloco inteiro por uma investigação em outro problema, só com perguntas. |
| resumo 4 | `Trade-offs dependem de workload.` | m-choice-1 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| resumo 5 | `Concepts descrevem requisitos de template.` | m-choice-2 | C | Trocar por síntese que diz o que conferir, sem responder à questão. |
| erro comum 3 | `Sempre macro \| Qual técnica expressa restrição de interface? \| A interpretação “Sempre macro” não corresponde ao contrato. \| Concepts descrevem requisitos de template.` | m-choice-2 | C | Idem. Usa o enunciado anterior de m-choice-2: a resposta ainda é a alternativa correta atual. |
| erro comum 4 | `Sim \| Um if comum com condição constante tem as mesmas regras de formação de ramos? \| A interpretação “Sim” não corresponde ao contrato. \| Otimização não substitui reg...` | m-choice-3 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| seção debug, bloco 0 | `lembre: Otimização não substitui regras de instanciação.` | m-choice-3 | B | Reescrever como pergunta de revisão, sem a conclusão. |
| resumo 7 | `A formação de uma especialização e a otimização do código emitido são fenômenos distintos.` | m-l07-branch-formation | C | Trocar por síntese. |
| seção deep, bloco 2 | Em `if constexpr`, a chamada dependente `value.health()` no ramo descartado para `T=int` não é instanciada. | m-l07-branch-formation | C | Manter a regra de linguagem, sem o caso health()/int. |

Respostas afetadas:

- `m-open` — Projete uma tabela constante de custos de 8 habilidades e um trait para escolher representação de valores. Explique limites e testes. Explicação: Gero std::array constexpr com fórmula definida, static_assert verifica limites de configuração e runtime valida índice. Uso traits para selecionar tipos compatíveis, n...
- `m-choice-1` — Por que não gerar tabela enorme sempre? Correta: Pode aumentar dados e custos de cache/build. Explicação: Trade-offs dependem de workload.
- `m-choice-2` — Um trait consulta uma propriedade de tipo. Qual técnica expressa essa propriedade como restrição nomeada de interface? Correta: Concept. Explicação: O trait fornece o valor da propriedade; o concept nomeia a restrição que participa da seleção de candidatos.
- `m-choice-3` — Um if comum com condição constante tem as mesmas regras de formação de ramos? Correta: Não. Explicação: Otimização não substitui regras de instanciação.
- `m-l07-branch-formation` — Por que substituir if constexpr por if comum pode quebrar readHealth&lt;int&gt; mesmo que a condição seja conhecida? Explicação: O if comum ainda exige formar o ramo que chama health() para int, que não tem esse membro. O ramo dependente descartado pelo if constexpr não é instanciado. Compare co...

## cpp-memory-layout

| Local | Trecho antes | Questão | Classe | Ação |
|---|---|---|---|---|
| seção debug, bloco 1 | `Primeiro garanto que cada contador possui escritor único e leitura sincronizada. Comparo layout junto com layout separado e acumulação local, usando mesmas operações, ...` | m-open | B | Substituir o bloco inteiro por uma investigação em outro problema, só com perguntas. |
| resumo 4 | `Mais padding pode prejudicar localidade.` | m-choice-1 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| resumo 5 | `Controle outras variáveis e meça.` | m-choice-2 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| erro comum 3 | `Mudar CPU e cena simultaneamente \| Qual experimento isola layout? \| A interpretação “Mudar CPU e cena simultaneamente” não corresponde ao contrato. \| Controle outras v...` | m-choice-2 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| erro comum 4 | `Sempre gravar bytes crus \| Qual cuidado ao reordenar estrutura persistida? \| A interpretação “Sempre gravar bytes crus” não corresponde ao contrato. \| Mudanças de layo...` | m-choice-3 | C | Trocar por um erro real (sintoma, causa, correção) que não responda a questão de domínio. Enunciado, distrator e explicação saem juntos. |
| seção debug, bloco 0 | `lembre: Mudanças de layout podem quebrar dados externos.` | m-choice-3 | B | Reescrever como pergunta de revisão, sem a conclusão. |
| seção deep, bloco 2 | `Para a comparação, use objetos distintos e um escritor por contador; leia os totais depois de sincronizar a conclusão das threads.` | m-open | C | Trocar a receita do experimento pela definição de data race, que é o conhecimento necessário (a aula de concorrência vem depois). |

Respostas afetadas:

- `m-open` — Duas threads atualizam contadores diferentes no mesmo cache line. Proponha duas soluções e um benchmark que não confunda false sharing com data race. Explicação: Primeiro garanto que cada contador possui escritor único e leitura sincronizada. Comparo layout junto com layout separado e acumulação local, usando mesmas operações, ...
- `m-choice-1` — Qual problema de alignas(64) em todas as entidades? Correta: Pode aumentar working set. Explicação: Mais padding pode prejudicar localidade.
- `m-choice-2` — Qual experimento isola layout? Correta: Mesmo workload e configuração, variar layout. Explicação: Controle outras variáveis e meça.
- `m-choice-3` — Qual cuidado ao reordenar estrutura persistida? Correta: Verificar contrato de serialização. Explicação: Mudanças de layout podem quebrar dados externos.

## cpp-allocators

| Local | Trecho antes | Questão | Classe | Ação |
|---|---|---|---|---|
| resumo 4 | `Início alinhado 8 deixa quatro bytes.` | m-choice-1 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| resumo 5 | `Espaço inutilizado dentro do slot é fragmentação interna.` | m-choice-2 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| seção debug, bloco 0 | `O container depende do resource e do armazenamento.` | m-choice-3 | B | Reescrever como pergunta de revisão, sem a conclusão. |

Respostas afetadas:

- `m-choice-1` — Capacidade 12, cursor 7, align 4, tamanho 5. O que ocorre? Correta: Falha sem avançar. Explicação: Início alinhado 8 deixa quatro bytes.
- `m-choice-2` — Qual desvantagem de slots grandes? Correta: Desperdício interno. Explicação: Espaço inutilizado dentro do slot é fragmentação interna.
- `m-choice-3` — Qual ordem para resource e vector? Correta: Destruir vector antes de release. Explicação: O container depende do resource e do armazenamento.

## cpp-data-oriented

| Local | Trecho antes | Questão | Classe | Ação |
|---|---|---|---|---|
| resumo 4 | `Localidade de todos os campos pode ser útil.` | m-choice-1 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| resumo 5 | `Correção vem antes da medição.` | m-choice-2 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| seção debug, bloco 0 | `É preciso mapear identidade e geração quando necessário.` | m-choice-3 | B | Reescrever como pergunta de revisão, sem a conclusão. |

Respostas afetadas:

- `m-choice-1` — Qual caso pode favorecer AoS? Correta: Uso frequente de todos os campos por entidade. Explicação: Localidade de todos os campos pode ser útil.
- `m-choice-2` — Como validar transformação? Correta: Comparar estados e identidades em entradas equivalentes. Explicação: Correção vem antes da medição.
- `m-choice-3` — Qual risco de usar índice como handle estável? Correta: Remoção pode mudar qual entidade ocupa índice. Explicação: É preciso mapear identidade e geração quando necessário.

## cpp-concurrency

| Local | Trecho antes | Questão | Classe | Ação |
|---|---|---|---|---|
| resumo 4 | `A relação entre operações sobre flag importa.` | m-choice-1 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| resumo 5 | `Espera circular impede progresso.` | m-choice-2 | B | Trocar por síntese que diz o que conferir, sem responder à questão. |
| seção debug, bloco 0 | `Ferramentas cobrem execuções e classes de falhas, não todos os caminhos.` | m-choice-3 | B | Reescrever como pergunta de revisão, sem a conclusão. |

Respostas afetadas:

- `m-choice-1` — Quando release/acquire sincroniza publicação? Correta: Quando acquire observa publicação relevante segundo regras. Explicação: A relação entre operações sobre flag importa.
- `m-choice-2` — Qual risco de lock X depois Y versus Y depois X? Correta: Deadlock. Explicação: Espera circular impede progresso.
- `m-choice-3` — TSan sem relatório prova ausência de data race? Correta: Não. Explicação: Ferramentas cobrem execuções e classes de falhas, não todos os caminhos.

## Modelos que não atendiam à própria rubrica

Enunciados e rubricas não mudam; só o texto do modelo e da explicação.

| Aula | Questão | Item da rubrica | O que faltava | Correção |
|---|---|---|---|---|
| cpp-allocators | m-open | Descreve construção e destruição de objetos | Não descreve construção no armazenamento alinhado nem o encerramento do lifetime dos objetos não triviais antes do reset da arena; só trata destruição no pool. | Acrescentar os dois pontos ao modelo. |
| cpp-allocators | m-open | Trata falha e alinhamento | Alinhamento não aparece; a falha fica em "verifica capacidade". | Acrescentar alinhamento e a falha explícita sem alterar o estado. |
| cpp-templates | m-open | Justifica parâmetro de tipo e de valor | Usa Bag&lt;T,N&gt; sem justificar nenhum dos dois parâmetros. | Justificar T e N; dizer que o índice é não negativo e menor que N. |
| cpp-value-categories | m-open | Identifica lvalue deduzido como T& | A dedução T = X& não aparece. | Acrescentar a dedução e o colapso para o caso lvalue. |
| cpp-error-handling | m-open | Testa saldo exato, inventário cheio e falha de inserção | "Testo fronteiras e erro de alocação" não nomeia os três casos. | Nomear os três testes. |
| cpp-generic-design | m-open | Inclui casos aceito, rejeitado e valor fora do domínio | O valor fora do domínio fica implícito. | Dar o caso: dano negativo. |
| cpp-metaprogramming | m-l07-trait-normalization | Explica o resultado do trait original. | Manda consultar is_integral_v&lt;T&gt; mas não diz que o resultado é false. | Dizer o resultado. |
| cpp-memory-layout | m-open | Distingue objetos separados de linha compartilhada | Não afirma que são dois objetos distintos na mesma linha. | Dizer explicitamente. |
| cpp-lambdas-callables | m-open | Justifica lifetime de cada callback | "Evitando capturas de locais" é impreciso: o problema é capturar local por referência. | Precisar a frase. |

Texto anterior de `m-open` em cpp-allocators, o caso pedido:

> A arena armazena dados temporários e reseta somente após tarefas dependentes acabarem. O pool recupera slots individualmente, impede double free, destrói objetos antes da reutilização e verifica capacidade. Instrumento pico e falhas; não assumo que allocator geral é pior.

As demais questões abertas das dez aulas foram conferidas e atendem às rubricas.

## D: repetições mantidas

- Verificações `check-l06-*`, `check-l07-*`, `check-l08-*` e a compreensão `c-l08-contract`: são avaliações com respostas gravadas; mudar o texto mudaria a semântica de uma tentativa existente. Exemplos de proximidade: `check-l06-wrapper` e lambdas `m-choice-1`; `check-l06-strong` e error `m-open`; `check-l06-classe` e `m-l06-instantiation-boundary`; `c-l08-contract` (data-oriented) e `m-l08-transfer-1`.
- Erros comuns 1 e 2 das sete primeiras aulas derivam de questões de compreensão, não de domínio. Fora do escopo.
- metaprogramming `m-predict`: o `static_assert(table[3]==9)` do corpo é dedutível do próprio enunciado. templates `m-predict` idem.
- generic `m-debug` e memory `m-debug` repetem o código inicial de `ex-1`: o aluno precisa resolver, a resposta não está dada.
- data-oriented, seção deep: "a soma pode coincidir... compare pares". É a regra central, também ensinada em verificação, compreensão e erro comum 4.
- O desafio de investigação repete o enunciado de `m-open` palavra por palavra em 10 das dez aulas. Não é resposta; fica registrado no roadmap e não muda aqui.

## Falsos positivos evitados (A)

- templates, seção deep: "`typename T::value_type` informa que o nome dependente representa um tipo" repete a alternativa de `m-choice-2`, mas é a primeira explicação da regra e, retirados o resumo e o erro comum, a única em prosa.
- value-categories, seção problem: `std::move` pode consumir um objeto do chamador. É o problema que a aula apresenta.
- value-categories: a regra de colapso de referências, usada por `m-predict` e `m-l06-const-forward`.
- metaprogramming: o ensino de traits e `remove_cvref_t`, usado por `m-l07-trait-normalization`.
- memory-layout: a definição de false sharing (`m-l07-coherence-read`) e a metodologia de medição (`m-l07-coherence-control`); "alinhar tudo a 64 pode aumentar working set" (`m-choice-1`).
- allocators, erros comuns 1 a 4: erros reais do lote 08. O 4 (destruir os contêineres antes de `release`) é a própria regra que `m-choice-3` pergunta; ela precisa ser ensinada em algum lugar.
- data-oriented, erros comuns 1 a 4, e concurrency, erros comuns 1 a 4: mesmo critério (inclui TSan sem relatório não provar ausência de falhas).
- Os blocos "Investigue outro cenário" do lote 08 fazem perguntas sem responder.
- Nenhuma ordem de `m-order` aparece enumerada fora da avaliação.
- Coincidências parciais de termos técnicos na triagem mecânica.
- Os laboratórios das dez aulas (`meta.ts` e `sim.ts`): nenhuma exposição relevante.
