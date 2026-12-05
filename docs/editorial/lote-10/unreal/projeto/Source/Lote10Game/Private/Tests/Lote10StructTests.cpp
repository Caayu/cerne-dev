#include "CoreMinimal.h"

#if WITH_DEV_AUTOMATION_TESTS

#include "Lote10Actors.h"
#include "Lote10BridgeExamples.h"
#include "Misc/AutomationTest.h"
#include "UObject/Package.h"
#include "UObject/UObjectGlobals.h"

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Structs, "Cerne.Lote10.Blueprint.StructReferences", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)
bool FLote10Structs::RunTest(const FString&)
{
	ULote10StructHolder* Holder = NewObject<ULote10StructHolder>(GetTransientPackage());
	Holder->AddToRoot();
	Holder->Reflected.Item = NewObject<ULote10Item>(GetTransientPackage());
	Holder->Plain.Item = NewObject<ULote10Item>(GetTransientPackage());
	const TWeakObjectPtr<UObject> ViaReflected = Holder->Reflected.Item.Get();
	const TWeakObjectPtr<UObject> ViaPlain = Holder->Plain.Item.Get();
	Holder->Inner.Item = NewObject<ULote10Item>(GetTransientPackage());
	const TWeakObjectPtr<UObject> ViaInner = Holder->Inner.Item;

	CollectGarbage(GARBAGE_COLLECTION_KEEPFLAGS);
	AddInfo(FString::Printf(TEXT("OBS struct em membro UPROPERTY retem=%d; struct em membro sem macro retem=%d"), ViaReflected.IsValid() ? 1 : 0, ViaPlain.IsValid() ? 1 : 0));
	TestTrue(TEXT("referência dentro de struct refletida é seguida"), ViaReflected.IsValid());
	TestFalse(TEXT("sem UPROPERTY no membro, a macro interna não basta"), ViaPlain.IsValid());
	Holder->Plain.Item = nullptr; // nunca desreferenciado depois da coleta
	AddInfo(FString::Printf(TEXT("OBS membro UPROPERTY, ponteiro interno sem macro retem=%d"), ViaInner.IsValid() ? 1 : 0));
	TestFalse(TEXT("membro refletido não registra um ponteiro interno sem macro"), ViaInner.IsValid());
	Holder->Inner.Item = nullptr; // idem

	const UScriptStruct* Struct = FOfferingCost::StaticStruct();
	AddInfo(FString::Printf(TEXT("OBS FOfferingCost: nome na reflexao=%s propriedades=%s%s"), *Struct->GetName(), Struct->FindPropertyByName(TEXT("ItemId")) ? TEXT("ItemId ") : TEXT(""), Struct->FindPropertyByName(TEXT("Count")) ? TEXT("Count") : TEXT("")));

	Holder->RemoveFromRoot();
	return true;
}

#endif
