# Ambiente Windows de desenvolvimento (preparado em 2026-12-04)

Arquivos:

- `vs2022.vsconfig` e `vs2026.vsconfig` — configuração final de cada Visual Studio, exportada pelo instalador oficial.
- `instalar-vs2026.ps1` — registro de como o VS 2026 foi restaurado. Com ele já registrado, o script sai sem alterar
  nada. O instalador oficial que ele usava não está mais na pasta.

## Instalado e verificado

- Visual Studio Community 2022 17.14: C++ desktop, C++ jogos e .NET desktop; MSVC 14.44.35207 (com ATL) e
  14.38.33130; Clang 19.1.5 e clang-cl.
- Visual Studio Community 2026 18.12: mesmas workloads; MSVC 14.52.37025 (padrão) e 14.50.35717 (com ATL); Clang
  22.1.3.
- Windows SDK 10.0.22621 e 10.0.26100. PIX 2612.02.
- Nos dois: C++20 com MSVC e Clang, CMake e ASan do MSVC. D3D12 com camada de depuração e `dxc` (VS 2022).
- UE 5.4.4 e 5.8.4: `build`, `test` (5 de 5) e `trace` (6404 de 6404 eventos) aprovados pela ponte da Cerne, com
  evidência em `docs/fase-6/evidencias/`. A 5.4 usa o MSVC 14.38; a 5.8, o 14.50 com o SDK 10.0.22621. A 5.8 é a
  escolhida sem `--engine`; para a 5.4, passe `--engine "C:\Program Files\Epic Games\UE_5.4"`.
- PIX: captura de GPU de um programa D3D12 de teste, com lista de eventos e contadores de duração (Modo de
  Desenvolvedor do Windows ativado pelo usuário).
- Os cinco doctors da Cerne com saída 0 (o Docker Desktop precisa estar aberto).

## Cuidados

- **MSVC 14.38 está fora de suporte** (julho de 2025). Existe só por causa da UE 5.4.4, que não compila com 14.44.
- Instalar o 14.38 tornou-o o padrão da família v143 no VS 2022 (MSBuild, gerador do VS no CMake, `vcvars64` sem
  versão). Para o 14.44: `vcvars64.bat -vcvars_ver=14.44` ou `cmake -T version=14.44`.
- Compilar módulos da UE 5.4 com 8 jobs em paralelo estoura a memória virtual (C3859/C1076). Por isso o limite
  `MaxParallelActions` = 4 foi gravado em `%APPDATA%\Unreal Engine\UnrealBuildTool\BuildConfiguration.xml`
  (cópia anterior: `BuildConfiguration.xml.bak-2026-12-04`). Vale para todas as versões da Unreal deste usuário;
  apague o elemento para voltar ao automático. Arquivo de paginação atual: 16 GB fixos.
- Um projeto que já existia pode continuar usando o 14.44 por causa do plano de build em cache; recompile do zero.

## Não instalado, de propósito

- ATL para o MSVC 14.38: fora de suporte e não está na lista sugerida pela UE 5.4. Um projeto 5.4 que use ATL não
  compilaria.
- Workload de compilação cruzada para Linux: a Epic a sugere só para quem compila para Linux.
- Build Tools 2022 continua em disco sem registro (redundante com o Community); não foi removido.
