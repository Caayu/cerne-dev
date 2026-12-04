# Fase 4 — Adaptive Learning 2.0: relatório técnico

**Estado:** aprovada no Windows x64 (todos os portões executáveis aqui); repetição no macOS pendente. Integrada na main por aprovação provisória.

Branch `feat/cerne-adaptive-learning`, criada da main em `c95ea4f`.

## O que mudou para o aluno

- Página **Aprendizado** (`/aprendizado`): o que foi demonstrado, por conceito e por competência; dificuldades e as hipóteses
  de lacuna que podem explicá-las; revisões vencidas; e sessões de estudo de 15, 30, 60 ou 120 minutos com oito focos.
- Cada recomendação diz **por que** foi escolhida e **o que conta como evidência** ao fazê-la.
- A prática cumulativa pode ser dirigida a conceitos (`/revisao?modo=cumulativo&conceitos=…`), mistura aulas (interleaving) e
  deixa de fora o que foi acertado nas últimas 24 horas, enquanto houver outras questões.
- Exercícios registram a ajuda usada (dicas abertas, solução vista) no momento em que é aberta, num mapa à parte (`assists`):
  abrir uma dica não cria registro do exercício. A ajuda entra no próximo resultado real, mesmo depois de recarregar a página.
- Investigações dos Workbenches passam a registrar a previsão conferida e a verificação em situação nova como tentativas de
  contexto `investigation` (id `workbench:…`), por conceito. Nenhuma aula, cartão ou domínio de aula muda por elas.
- Revisões pendentes apontam para onde há o que recuperar: a prática cumulativa dirigida quando ela tem questões do conceito;
  antes de a aula ser percorrida, a seção com a verificação do conceito ou a compreensão da aula.

## Arquitetura

```
src/content/activities.ts         Workbenches, Debugger e Performance Lab → conceitos (curado; sem conceito = motivo declarado)
src/learning/adaptive/            puro, sem React e sem IndexedDB
  graph.ts       grafo de conhecimento: requires, related, dependents, aulas, seções, questões, exercícios, cartões, atividades;
                 validação (ciclo, referência, duplicata, aula inexistente; avisos: conceito sem avaliação, pré-requisito
                 ensinado depois no percurso)
  competence.ts  registro → eventos de evidência → estado por (conceito, competência)
  retention.ts   estimativa de retenção por conceito, separada do histórico
  diagnosis.ts   estado do conceito; lacunas a partir de dificuldades demonstradas
  session.ts     planos de sessão por foco e tempo
  retrieval.ts   recuperação dirigida, sem repetição imediata
  model.ts       compõe tudo; recalculado do registro a cada leitura
  fixtures.ts    perfis sintéticos — só para testes, rotulados como fixtures
src/app/adaptive.ts               grafo (uma vez) e o hook do modelo
src/pages/LearningPage.tsx        interface
```

Nada do modelo é gravado: ele é uma função do registro (`lessons`, `attempts`, `cards`) e do relógio. O que é novo no
banco: a fatia `adaptive` (a sessão em andamento, com o plano congelado, e o resumo das sessões encerradas), o mapa opcional
`assists` em cada aula e dois campos opcionais em cada exercício (`assist`, `independent`). O backup passou à versão 2; um
backup da versão 1 é migrado ao importar (`adaptive` vazia, nada mais muda). O IndexedDB não mudou de esquema: a fatia nova é
uma chave a mais no mesmo `kv`, e um banco antigo abre com ela vazia.

## Regras pedagógicas (determinísticas)

**Competências.** Recordar, explicar, interpretar, prever, implementar, depurar, investigar, otimizar e transferir. A
competência vem do instrumento, não do conceito:

| Instrumento | Competência |
| --- | --- |
| Questão `explain` / `trace` / `read` / `debug` / `review` / `design` / `investigate` | explicar / prever / interpretar / depurar / depurar / transferir / investigar |
| Exercício `implement` e `refactor` / `debug` e `review` / `read` / `design` | implementar / depurar / interpretar / transferir |
| Previsão conferida num Workbench | prever |
| Verificação em situação nova num Workbench | investigar e transferir |
| Cartão de revisão | recordar (sempre autoavaliado) |
| — | otimizar: sem instrumento verificável ainda; dito na interface |

**Evidência.** Objetiva é a conferida pela plataforma; autoavaliada é a questão aberta, a autoavaliação de exercício e o cartão.
Independente é a primeira resposta àquela questão, ou o exercício verificado sem dica e sem solução vista. Registros
anteriores à Fase 4 não guardaram a ajuda: a independência deles é **desconhecida**, não presumida.

**Estado de cada par (conceito, competência).**

| Estado | Regra |
| --- | --- |
| Sem evidência | nada registrado |
| Só autoavaliação | só evidência autoavaliada; nunca basta |
| Em formação | evidência objetiva insuficiente: um acerto, acertos com ajuda ou repetidos, ou um único erro |
| Demonstrada | dois pontos de acertos independentes em itens distintos (exercício verificado vale dois) e a evidência objetiva mais recente é acerto |
| Frágil | já houve acerto, mas a evidência objetiva mais recente é erro (contraditória) |
| Dificuldade demonstrada | dois ou mais erros objetivos e nenhum acerto |

Repetir a mesma questão não soma. Múltipla escolha não demonstra implementação. Tempo de leitura não entra em nada. Nenhuma
porcentagem de "domínio" é exibida: a interface mostra as contagens que justificam o estado.

**Retenção (estimativa declarada).** Primeiro acerto objetivo: 2 dias. Acerto depois de esperar ao menos metade do intervalo:
×2,5 (até 180 dias). Erro: intervalo ÷ 4 (mínimo 1 dia) e "reaprender". A ausência só torna a revisão vencida; o histórico
de demonstração não muda.

**Lacunas.** Só a partir de dificuldade demonstrada (estado frágil ou dificuldade). Sobe-se até 3 níveis de pré-requisitos;
um pré-requisito demonstrado e em dia é **descartado** e corta a subida. Os demais viram: *dificuldade* (também há erros nele),
*possível esquecimento* (demonstrado, revisão vencida) ou *hipótese* (sem evidência suficiente — nunca apresentada como fato).
A recomendação aponta a seção com questão de verificação do pré-requisito, não o módulo inteiro.

**Sessões.** Oito focos (recomendada, continuar, lacunas, revisões vencidas, implementação, Debugger, experimentos, avaliação
cumulativa). Estimativas declaradas em `ESTIMATE`; o plano nunca passa do tempo, exceto quando a primeira atividade sozinha já
passa — aí ela vem marcada e explicada. Abrir laboratório, executar benchmark ou marcar item como feito não gera evidência.

## Testes

| Portão | Resultado (Windows x64, 2026-12-04) |
| --- | --- |
| `npm run typecheck` | sem erros |
| `npm test` | 79 arquivos aprovados, 6 pulados (verificações reais que exigem `VERIFY_*`); 1867 testes aprovados, 577 pulados |
| `npm run build` | build de produção concluído |
| `npm run verify:browser` | 185 verificações aprovadas, 0 reprovadas (Chrome, Docker e GDB reais) |

Testes novos: `src/learning/adaptive/adaptive.test.ts` (grafo, competências, demonstração por itens independentes, fragilidade,
dificuldade, lacunas com profundidade e pré-requisito sólido, retenção, sessões nos quatro tempos e oito focos, alvo de
recuperação, atividades iguais às dos catálogos reais) e a seção da Fase 4 em `src/storage/storage.test.ts` (ajuda registrada
sem gerar registro de exercício, independência acumulada, sessão persistida, banco antigo sem a fatia `adaptive`, backup v1 → v2).

`verify:browser` ganhou uma conferência mais estrita: depois de percorrer todos os Workbenches, nenhuma aula, cartão ou domínio
foi gravado, e as únicas tentativas novas são de contexto `investigation`, com `lessonId` `workbench:…`, questão `#predict` ou
`#verify` e conceitos declarados (39 tentativas nesta execução).

## Limitações

- Competência "otimizar" sem instrumento verificável: o Performance Lab mede, mas a plataforma não avalia a explicação do aluno.
- A ligação de atividades a conceitos é curada à mão; atividades de assuntos sem aula produzida ficam sem conceito, com o motivo.
- Práticas de campo (Unreal, toolchain) seguem autoavaliadas e não entram no modelo por competência.
- A estimativa de retenção é uma regra de espaçamento, não um modelo validado de memória.
- Cartões não guardam o histórico de cada revisão: só a última conta como evento de recordação.

## Pendências no macOS

- Repetir `npm test`, `npm run build` e `npm run verify:browser` sobre o commit integrado.
- Restaurar no Mac um backup v2 exportado no Windows (e o inverso), conferindo a fatia `adaptive` e as sessões encerradas.
