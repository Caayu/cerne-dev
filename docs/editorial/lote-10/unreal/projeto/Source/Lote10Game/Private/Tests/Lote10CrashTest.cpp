// Fora do filtro principal de propósito: o esperado é o editor parar com erro fatal.
#include "CoreMinimal.h"

#if WITH_DEV_AUTOMATION_TESTS

#include "Components/SceneComponent.h"
#include "Lote10Actors.h"
#include "Misc/AutomationTest.h"

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10SubobjectOutside, "CerneFatal.DefaultSubobjectOutsideConstructor", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)
bool FLote10SubobjectOutside::RunTest(const FString&)
{
	ULote10Item* Owner = NewObject<ULote10Item>(GetTransientPackage());
	Owner->CreateDefaultSubobject<ULote10Item>(TEXT("Late"));
	AddError(TEXT("chegou depois de CreateDefaultSubobject: a engine nao interrompeu"));
	return true;
}

#endif
