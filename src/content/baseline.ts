/**
 * Baseline técnica da formação — a decisão registrada sobre versões.
 *
 * Todas as aulas de Unreal são escritas e verificadas contra esta versão.
 * Ao atualizar a baseline, revise as aulas afetadas e atualize `verifiedOn`.
 * Fontes: release notes e páginas de setup da documentação oficial da Epic.
 */
export const baseline = {
  unreal: {
    version: '5.8',
    hotfix: '5.8.4',
    releasedOn: '2026-06-17',
    verifiedOn: '2026-12-03',
    note: 'Última versão estável na data de verificação. A 5.9 existia apenas como Preview.',
  },
  cpp: {
    standard: 'C++20',
    note: 'A Unreal 5.8 compila em C++20 por padrão e exige C++20 como mínimo (Epic C++ Coding Standard). Os exemplos de C++ padrão da formação também usam C++20.',
  },
  toolchain: {
    ide: 'Visual Studio 2026 (18.0 ou mais recente) recomendado; Visual Studio 2022 17.14 é o mínimo',
    msvc: 'MSVC 14.50 recomendado; 14.38 mínimo',
    windowsSdk: '10.0.26100.0 (padrão); 10.0.22621.0 mínimo',
    dotnet: '.NET 10.0 com o Visual Studio 2026',
    workloads: ['Desktop development with C++', 'Game development with C++', '.NET desktop development'],
  },
  standaloneCompiler: {
    note: 'Os exercícios de C++ padrão são compilados, quando você pede, por GCC x86-64 no Compiler Explorer com -std=c++20. O compilador que a Unreal usa no Windows é o MSVC; diferenças relevantes são apontadas nas aulas.',
  },
} as const;

const EPIC_DOCS = 'https://dev.epicgames.com/documentation/en-us/unreal-engine/';

/** URL de uma página da documentação oficial, fixada na versão da baseline. */
export function epicDoc(slug: string): string {
  return `${EPIC_DOCS}${slug}?application_version=${baseline.unreal.version}`;
}

/**
 * Páginas oficiais verificadas (carregaram com o título da versão 5.8 em
 * 2026-12-03). Use estas chaves nas referências das aulas em vez de digitar URLs.
 */
export const epicDocs = {
  programmingWithCpp: epicDoc('programming-with-cplusplus-in-unreal-engine'),
  codingStandard: epicDoc('epic-cplusplus-coding-standard-for-unreal-engine'),
  reflection: epicDoc('reflection-system-in-unreal-engine'),
  objects: epicDoc('objects-in-unreal-engine'),
  objectPointers: epicDoc('object-pointers-in-unreal-engine'),
  objectHandling: epicDoc('unreal-object-handling-in-unreal-engine'),
  properties: epicDoc('unreal-engine-uproperties'),
  functions: epicDoc('ufunctions-in-unreal-engine'),
  classSpecifiers: epicDoc('class-specifiers'),
  actors: epicDoc('actors-in-unreal-engine'),
  components: epicDoc('components-in-unreal-engine'),
  actorLifecycle: epicDoc('unreal-engine-actor-lifecycle'),
  gameplayFramework: epicDoc('gameplay-framework-in-unreal-engine'),
  directoryStructure: epicDoc('unreal-engine-directory-structure'),
  unrealBuildTool: epicDoc('unreal-build-tool-in-unreal-engine'),
  unrealHeaderTool: epicDoc('unreal-header-tool-for-unreal-engine'),
  modules: epicDoc('unreal-engine-modules'),
  moduleProperties: epicDoc('module-properties-in-unreal-engine'),
  targets: epicDoc('unreal-engine-build-tool-target-reference'),
  buildConfigurations: epicDoc('build-configurations-reference-for-unreal-engine'),
  liveCoding: epicDoc('using-live-coding-to-recompile-unreal-engine-applications-at-runtime'),
  blueprints: epicDoc('blueprints-visual-scripting-in-unreal-engine'),
  blueprintsOverview: epicDoc('overview-of-blueprints-visual-scripting-in-unreal-engine'),
  exposingCppToBlueprints: epicDoc('exposing-cplusplus-to-blueprints-visual-scripting-in-unreal-engine'),
  cppAndBlueprintsExample: epicDoc('cpp-and-blueprints-example'),
  blueprintVsCpp: epicDoc('coding-in-unreal-engine-blueprint-vs-cplusplus'),
  terminology: epicDoc('unreal-engine-terminology'),
  coordinateSystem: epicDoc('coordinate-system-and-spaces-in-unreal-engine'),
  largeWorldCoordinates: epicDoc('large-world-coordinates-in-unreal-engine-5'),
  insights: epicDoc('unreal-insights-in-unreal-engine'),
  asserts: epicDoc('asserts-in-unreal-engine'),
  enhancedInput: epicDoc('enhanced-input-in-unreal-engine'),
  setupVisualStudio: epicDoc('setting-up-visual-studio-development-environment-for-cplusplus-projects-in-unreal-engine'),
  specifications: epicDoc('hardware-and-software-specifications-for-unreal-engine'),
  releaseNotes: 'https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-5-8-release-notes',
} as const;
