#include "CerneGuard.h"

#include "CerneGuardBrainComponent.h"
#include "CernePerceptionComponent.h"
#include "Components/SceneComponent.h"
#include "ProfilingDebugging/CpuProfilerTrace.h"

ACerneGuard::ACerneGuard()
{
	PrimaryActorTick.bCanEverTick = false;
	// Subobjetos padrão: criados no construtor, existem em toda instância e no CDO.
	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	SetRootComponent(Root);
	Perception = CreateDefaultSubobject<UCernePerceptionComponent>(TEXT("Perception"));
	Brain = CreateDefaultSubobject<UCerneGuardBrainComponent>(TEXT("Brain"));
}

void ACerneGuard::Think(const AActor* Target, float DeltaSeconds)
{
	// Escopo nomeado no Unreal Insights: cada chamada vira um evento com início e fim no canal `cpu`.
	TRACE_CPUPROFILER_EVENT_SCOPE(CerneGuard_Think);
	Brain->Step(Perception->CanSee(Target), DeltaSeconds);
}
