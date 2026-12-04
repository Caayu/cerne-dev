# Ambiente Windows de desenvolvimento (preparado em 2026-12-04)

Arquivos:

- `vs2022.vsconfig` e `vs2026.vsconfig` — configuração final de cada Visual Studio, exportada pelo instalador oficial.
- `instalar-vs2026.ps1` — script que restaurou o VS 2026 (já executado; ele não roda de novo enquanto existir a pasta
  `Community.sem-registro`).
- `vs_Community-18.12.1.exe` — instalador oficial usado pelo script (SHA256 e assinatura conferidos; fora do git).

## Instalado e verificado

- Visual Studio Community 2022 17.14: C++ desktop e C++ jogos; MSVC 14.44.35207 e 14.38.33130; Clang 19.1.5 e
  clang-cl.
- Visual Studio Community 2026 18.12: mesmas workloads; MSVC 14.52.37025 (padrão) e 14.50.35717; Clang 22.1.3.
- Windows SDK 10.0.22621 e 10.0.26100. PIX 2612.02.
- Nos dois: C++20 com MSVC e Clang, CMake e ASan do MSVC. D3D12 com camada de depuração e `dxc` (VS 2022).
- UE 5.4.4: `probe` aprovado, módulo `CerneBridge` compila com o MSVC 14.38, 5 de 5 testes e trace aprovados
  (6404 de 6404 eventos no Insights).
- UE 5.8.4 (com código-fonte e símbolos): `probe`, `build`, `test` (5 de 5) e `trace` (6404 de 6404) aprovados pela
  ponte da Cerne; o UnrealBuildTool escolhe o MSVC 14.50.35740 do VS 2026 e o SDK 10.0.22621. É a engine escolhida sem
  `--engine`; para a 5.4, passe `--engine "C:\Program Files\Epic Games\UE_5.4"`.
- PIX: captura de GPU de um programa D3D12 de teste gravada com `pixtool`.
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

## Pendente

- ATL do MSVC 14.50 (`Microsoft.VisualStudio.Component.VC.14.50.18.0.ATL`, sugerido pelo `Windows_SDK.json` da UE 5.8):
  não instalado; o toolset que a 5.8 escolhe não tem `atlbase.h`. O módulo de teste não precisou dele.
- Workload de .NET desktop, também sugerido pela Epic: não instalado.
- PIX: abrir a captura para ver eventos e contadores exige o Modo de Desenvolvedor do Windows (não alterado).
- `C:\Program Files\Microsoft Visual Studio\18\Community.sem-registro` (cerca de 14 GB) é a instalação antiga,
  preservada. Apagar é decisão sua; enquanto existir, o `unreal doctor` a lista como "não registrada".
- Build Tools 2022 continua em disco sem registro (redundante com o Community).
