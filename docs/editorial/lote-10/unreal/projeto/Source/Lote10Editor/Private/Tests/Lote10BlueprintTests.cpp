// Cria um Blueprint transitório no editor sem janela, compila-o e chama a classe nativa através dele.
#include "CoreMinimal.h"

#if WITH_DEV_AUTOMATION_TESTS

#include "EdGraph/EdGraph.h"
#include "EdGraphSchema_K2.h"
#include "Engine/Blueprint.h"
#include "Engine/BlueprintGeneratedClass.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "K2Node_FunctionResult.h"
#include "Kismet2/BlueprintEditorUtils.h"
#include "Kismet2/KismetEditorUtilities.h"
#include "Lote10Vault.h"
#include "Misc/AutomationTest.h"
#include "UObject/CoreRedirects.h"
#include "UObject/UnrealType.h"

namespace Lote10Bp
{
	constexpr auto Flags = EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter;

	// Blueprint filho cujo override de AllowsOpening devolve um valor constante.
	UClass* MakeVaultBlueprint(const TCHAR* Name, bool bAllows)
	{
		UBlueprint* Blueprint = FKismetEditorUtilities::CreateBlueprint(ALote10Vault::StaticClass(), GetTransientPackage(), Name, BPTYPE_Normal, UBlueprint::StaticClass(), UBlueprintGeneratedClass::StaticClass());
		UEdGraph* Graph = FBlueprintEditorUtils::CreateNewGraph(Blueprint, TEXT("AllowsOpening"), UEdGraph::StaticClass(), UEdGraphSchema_K2::StaticClass());
		FBlueprintEditorUtils::AddFunctionGraph<UClass>(Blueprint, Graph, false, ALote10Vault::StaticClass());
		for (UEdGraphNode* Node : Graph->Nodes)
		{
			if (UK2Node_FunctionResult* Result = Cast<UK2Node_FunctionResult>(Node))
			{
				if (UEdGraphPin* Pin = Result->FindPin(TEXT("ReturnValue")))
				{
					Pin->DefaultValue = bAllows ? TEXT("true") : TEXT("false");
				}
			}
		}
		FKismetEditorUtilities::CompileBlueprint(Blueprint);
		return Blueprint->Status == BS_Error ? nullptr : Blueprint->GeneratedClass.Get();
	}

	bool CallTryOpen(UObject* Target, AActor* Opener)
	{
		// Chamada pela reflexão, como a VM faz: pelo nome, com um bloco de parâmetros.
		struct { AActor* Opener; bool ReturnValue; } Params{ Opener, false };
		UFunction* Function = Target->FindFunctionChecked(TEXT("TryOpen"));
		Target->ProcessEvent(Function, &Params);
		return Params.ReturnValue;
	}
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Flags, "Cerne.Lote10.Blueprint.ReflectionFlags", Lote10Bp::Flags)
bool FLote10Flags::RunTest(const FString&)
{
	UClass* Class = ALote10Vault::StaticClass();
	auto Describe = [this, Class](const TCHAR* Name)
	{
		const UFunction* F = Class->FindFunctionByName(Name);
		if (!F)
		{
			AddInfo(FString::Printf(TEXT("OBS %s nao existe na reflexao"), Name));
			return;
		}
		AddInfo(FString::Printf(TEXT("OBS %s: Native=%d Callable=%d Pure=%d Event=%d Const=%d"), Name,
			F->HasAnyFunctionFlags(FUNC_Native) ? 1 : 0, F->HasAnyFunctionFlags(FUNC_BlueprintCallable) ? 1 : 0,
			F->HasAnyFunctionFlags(FUNC_BlueprintPure) ? 1 : 0, F->HasAnyFunctionFlags(FUNC_BlueprintEvent) ? 1 : 0,
			F->HasAnyFunctionFlags(FUNC_Const) ? 1 : 0));
	};
	for (const TCHAR* Name : { TEXT("TryOpen"), TEXT("SetLocked"), TEXT("IsOpen"), TEXT("GetOpenCount"), TEXT("AllowsOpening"), TEXT("OnOpened"), TEXT("Open") })
	{
		Describe(Name);
	}
	TestTrue(TEXT("const BlueprintCallable vira pura"), Class->FindFunctionByName(TEXT("IsOpen"))->HasAnyFunctionFlags(FUNC_BlueprintPure));
	TestFalse(TEXT("BlueprintPure=false mantém execução"), Class->FindFunctionByName(TEXT("GetOpenCount"))->HasAnyFunctionFlags(FUNC_BlueprintPure));
	TestFalse(TEXT("ImplementableEvent não é nativa"), Class->FindFunctionByName(TEXT("OnOpened"))->HasAnyFunctionFlags(FUNC_Native));

	for (const TCHAR* Name : { TEXT("OpenAngle"), TEXT("bOpen"), TEXT("bLocked"), TEXT("OpenCount") })
	{
		const FProperty* P = Class->FindPropertyByName(Name);
		if (!P)
		{
			AddInfo(FString::Printf(TEXT("OBS %s: sem FProperty"), Name));
			continue;
		}
		AddInfo(FString::Printf(TEXT("OBS %s: Edit=%d NaoNaInstancia=%d NoDefaultNao=%d EditConst=%d BpVisivel=%d BpSoLeitura=%d"), Name,
			P->HasAnyPropertyFlags(CPF_Edit) ? 1 : 0, P->HasAnyPropertyFlags(CPF_DisableEditOnInstance) ? 1 : 0,
			P->HasAnyPropertyFlags(CPF_DisableEditOnTemplate) ? 1 : 0, P->HasAnyPropertyFlags(CPF_EditConst) ? 1 : 0,
			P->HasAnyPropertyFlags(CPF_BlueprintVisible) ? 1 : 0, P->HasAnyPropertyFlags(CPF_BlueprintReadOnly) ? 1 : 0));
	}
	TestFalse(TEXT("estado privado não é visível ao Blueprint"), Class->FindPropertyByName(TEXT("bOpen"))->HasAnyPropertyFlags(CPF_BlueprintVisible));
	TestTrue(TEXT("membro sem UPROPERTY não existe na reflexão"), Class->FindPropertyByName(TEXT("OpenCount")) == nullptr);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Clamp, "Cerne.Lote10.Blueprint.ClampIsEditorMetadata", Lote10Bp::Flags)
bool FLote10Clamp::RunTest(const FString&)
{
	ALote10Vault* Vault = NewObject<ALote10Vault>(GetTransientPackage());
	const FFloatProperty* Property = FindFProperty<FFloatProperty>(ALote10Vault::StaticClass(), TEXT("OpenAngle"));
	TestNotNull(TEXT("propriedade"), Property);
	AddInfo(FString::Printf(TEXT("OBS metadata ClampMax=%s"), *Property->GetMetaData(TEXT("ClampMax"))));
	Property->SetPropertyValue_InContainer(Vault, 400.0f);
	AddInfo(FString::Printf(TEXT("OBS apos escrita por reflexao: %.1f"), Property->GetPropertyValue_InContainer(Vault)));
	Property->ImportText_InContainer(TEXT("500.0"), Vault, Vault, PPF_None);
	AddInfo(FString::Printf(TEXT("OBS apos ImportText: %.1f"), Property->GetPropertyValue_InContainer(Vault)));
	TestEqual(TEXT("o metadado não limita escrita em runtime"), Property->GetPropertyValue_InContainer(Vault), 500.0f);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Override, "Cerne.Lote10.Blueprint.NativeRuleSurvivesOverride", Lote10Bp::Flags)
bool FLote10Override::RunTest(const FString&)
{
	UClass* Yes = Lote10Bp::MakeVaultBlueprint(TEXT("BP_VaultYes"), true);
	UClass* No = Lote10Bp::MakeVaultBlueprint(TEXT("BP_VaultNo"), false);
	TestNotNull(TEXT("Blueprint permissivo compila"), Yes);
	TestNotNull(TEXT("Blueprint restritivo compila"), No);
	if (!Yes || !No)
	{
		return false;
	}

	UWorld* World = UWorld::CreateWorld(EWorldType::Game, false);
	GEngine->CreateNewWorldContext(EWorldType::Game).SetCurrentWorld(World);
	World->InitializeActorsForPlay(FURL());

	ALote10Vault* Native = World->SpawnActor<ALote10Vault>();
	ALote10Vault* Allowing = World->SpawnActor<ALote10Vault>(Yes);
	ALote10Vault* Refusing = World->SpawnActor<ALote10Vault>(No);

	const bool bNative = Lote10Bp::CallTryOpen(Native, nullptr);
	const bool bRefused = Lote10Bp::CallTryOpen(Refusing, nullptr);
	Allowing->SetLocked(true);
	const bool bLockedAllowing = Lote10Bp::CallTryOpen(Allowing, nullptr);
	Allowing->SetLocked(false);
	const bool bUnlockedAllowing = Lote10Bp::CallTryOpen(Allowing, nullptr);
	const bool bAgain = Lote10Bp::CallTryOpen(Allowing, nullptr);

	AddInfo(FString::Printf(TEXT("OBS nativo=%d override false=%d override true trancado=%d override true destrancado=%d segunda vez=%d contagem=%d"), bNative ? 1 : 0, bRefused ? 1 : 0, bLockedAllowing ? 1 : 0, bUnlockedAllowing ? 1 : 0, bAgain ? 1 : 0, Allowing->GetOpenCount()));
	TestTrue(TEXT("nativo abre"), bNative);
	TestFalse(TEXT("override do Blueprint é obedecido"), bRefused);
	TestFalse(TEXT("override não fura a regra nativa"), bLockedAllowing);
	TestTrue(TEXT("destrancado abre"), bUnlockedAllowing);
	TestFalse(TEXT("não abre duas vezes"), bAgain);

	GEngine->DestroyWorldContext(World);
	World->DestroyWorld(false);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Redirects, "Cerne.Lote10.Blueprint.CoreRedirectsResolve", Lote10Bp::Flags)
bool FLote10Redirects::RunTest(const FString&)
{
	const FCoreRedirectObjectName OldFunction(TEXT("Open"), TEXT("Lote10Vault"), TEXT("/Script/Lote10Game"));
	const FCoreRedirectObjectName OldProperty(TEXT("SwingAngle"), TEXT("Lote10Vault"), TEXT("/Script/Lote10Game"));
	const FCoreRedirectObjectName Function = FCoreRedirects::GetRedirectedName(ECoreRedirectFlags::Type_Function, OldFunction);
	const FCoreRedirectObjectName Property = FCoreRedirects::GetRedirectedName(ECoreRedirectFlags::Type_Property, OldProperty);
	AddInfo(FString::Printf(TEXT("OBS funcao %s -> %s; propriedade %s -> %s"), *OldFunction.ToString(), *Function.ToString(), *OldProperty.ToString(), *Property.ToString()));
	TestEqual(TEXT("redirect de função"), Function.ObjectName, FName(TEXT("TryOpen")));
	TestEqual(TEXT("redirect de propriedade"), Property.ObjectName, FName(TEXT("OpenAngle")));
	TestNull(TEXT("o redirect não cria um segundo nome na classe"), ALote10Vault::StaticClass()->FindFunctionByName(TEXT("Open")));
	return true;
}

#endif
