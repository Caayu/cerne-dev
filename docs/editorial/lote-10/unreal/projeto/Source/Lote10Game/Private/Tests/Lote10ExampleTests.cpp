// Executa os exemplos que a aula de Actors mostra: spawn adiado, timer, delegate, elevador e a sonda de retenção.
#include "CoreMinimal.h"

#if WITH_DEV_AUTOMATION_TESTS

#include "Engine/Engine.h"
#include "Engine/World.h"
#include "GameFramework/WorldSettings.h"
#include "Lote10ActorExamples.h"
#include "Misc/AutomationTest.h"
#include "UObject/UObjectGlobals.h"

ACampfire* SpawnLongCampfire(UWorld& World, const FTransform& Where);

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Examples, "Cerne.Lote10.Examples.ActorLessonCodeRuns", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)
bool FLote10Examples::RunTest(const FString&)
{
	UWorld* World = UWorld::CreateWorld(EWorldType::Game, false);
	GEngine->CreateNewWorldContext(EWorldType::Game).SetCurrentWorld(World);
	World->InitializeActorsForPlay(FURL());
	World->BeginPlay();
	World->GetWorldSettings()->NotifyBeginPlay();

	AElevatorPlatform* Elevator = World->SpawnActor<AElevatorPlatform>();
	ACampfire* Fire = SpawnLongCampfire(*World, FTransform::Identity);
	TestTrue(TEXT("spawn adiado concluído"), Fire != nullptr && Fire->HasActorBegunPlay());
	TestFalse(TEXT("elevador começa sem Tick"), Elevator->IsActorTickEnabled());
	Elevator->CallUp();

	World->SpawnActor<ARetentionProbe>();

	const auto Run = [World](float Seconds)
	{
		for (float Time = 0.0f; Time < Seconds; Time += 0.1f)
		{
			++GFrameCounter;
			World->Tick(LEVELTICK_All, 0.1f);
		}
	};

	Run(3.0f);
	AddInfo(FString::Printf(TEXT("OBS elevador depois de 3 s a 150/s: ticando=%d"), Elevator->IsActorTickEnabled() ? 1 : 0));
	TestFalse(TEXT("elevador desliga o Tick ao chegar"), Elevator->IsActorTickEnabled());

	CollectGarbage(GARBAGE_COLLECTION_KEEPFLAGS);
	Run(2.5f);

	GEngine->DestroyWorldContext(World);
	World->DestroyWorld(false);
	return true;
}

#endif
