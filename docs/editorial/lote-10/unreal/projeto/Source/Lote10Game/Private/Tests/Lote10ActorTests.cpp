// Cada teste imprime o que observou ("OBS ...") além de afirmar: o relatório cita as linhas.
#include "CoreMinimal.h"

#if WITH_DEV_AUTOMATION_TESTS

#include "Components/SceneComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "GameFramework/WorldSettings.h"
#include "Lote10Actors.h"
#include "Lote10Stock.h"
#include "Misc/AutomationTest.h"
#include "TimerManager.h"
#include "UObject/UObjectGlobals.h"

namespace Lote10
{
	constexpr auto Flags = EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter;

	struct FTestWorld
	{
		UWorld* World = nullptr;

		FTestWorld()
		{
			World = UWorld::CreateWorld(EWorldType::Game, false);
			GEngine->CreateNewWorldContext(EWorldType::Game).SetCurrentWorld(World);
			World->InitializeActorsForPlay(FURL());
		}

		// Sem GameMode neste mundo, quem avisa os Actors é o WorldSettings.
		void BeginPlay()
		{
			World->BeginPlay();
			World->GetWorldSettings()->NotifyBeginPlay();
		}

		void Tick(int32 Frames, float Delta)
		{
			for (int32 i = 0; i < Frames; ++i)
			{
				++GFrameCounter;
				World->Tick(LEVELTICK_All, Delta);
			}
		}

		~FTestWorld()
		{
			GEngine->DestroyWorldContext(World);
			World->DestroyWorld(false);
		}
	};

	FString Join(const TArray<FString>& Items) { return FString::Join(Items, TEXT(" > ")); }
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Modules, "Cerne.Lote10.Modules.PrivateDependencyWorks", Lote10::Flags)
bool FLote10Modules::RunTest(const FString&)
{
	TestEqual(TEXT("módulo de jogo usa o inventário por trás da fachada"), Lote10StockAfterDelivery(7), 7);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Cdo, "Cerne.Lote10.Actors.ClassDefaultObject", Lote10::Flags)
bool FLote10Cdo::RunTest(const FString&)
{
	const ALote10Tracer* Default = GetDefault<ALote10Tracer>();
	AddInfo(FString::Printf(TEXT("OBS CDO=%s construtor rodou %d vez(es) antes de qualquer spawn"), *Default->GetName(), ALote10Tracer::ConstructorCalls));
	TestTrue(TEXT("CDO tem a flag"), Default->HasAnyFlags(RF_ClassDefaultObject));
	TestTrue(TEXT("CDO não está em mundo"), Default->GetWorld() == nullptr);

	Lote10::FTestWorld Test;
	const int32 Before = ALote10Tracer::ConstructorCalls;
	Test.World->SpawnActor<ALote10Tracer>();
	Test.World->SpawnActor<ALote10Tracer>();
	AddInfo(FString::Printf(TEXT("OBS dois spawns somaram %d construção(ões)"), ALote10Tracer::ConstructorCalls - Before));
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Lifecycle, "Cerne.Lote10.Actors.LifecycleDependsOnPath", Lote10::Flags)
bool FLote10Lifecycle::RunTest(const FString&)
{
	// A) spawn em um mundo que já começou
	{
		Lote10::FTestWorld Test;
		Test.BeginPlay();
		ALote10Tracer::Events.Reset();
		ALote10Tracer* A = Test.World->SpawnActor<ALote10Tracer>();
		AddInfo(FString::Printf(TEXT("OBS A spawn em jogo: %s"), *Lote10::Join(ALote10Tracer::Events)));
		TestTrue(TEXT("A: BeginPlay dentro do SpawnActor"), ALote10Tracer::Events.Contains(TEXT("BeginPlay")));
		ALote10Tracer::Events.Reset();
		A->Destroy();
		AddInfo(FString::Printf(TEXT("OBS A destroy: %s"), *Lote10::Join(ALote10Tracer::Events)));
	}
	// B) spawn antes de o mundo começar
	{
		Lote10::FTestWorld Test;
		ALote10Tracer::Events.Reset();
		Test.World->SpawnActor<ALote10Tracer>();
		AddInfo(FString::Printf(TEXT("OBS B spawn antes do jogo: %s"), *Lote10::Join(ALote10Tracer::Events)));
		TestFalse(TEXT("B: sem BeginPlay no spawn"), ALote10Tracer::Events.Contains(TEXT("BeginPlay")));
		ALote10Tracer::Events.Reset();
		Test.BeginPlay();
		AddInfo(FString::Printf(TEXT("OBS B mundo começa: %s"), *Lote10::Join(ALote10Tracer::Events)));
		TestTrue(TEXT("B: BeginPlay chega com o mundo"), ALote10Tracer::Events.Contains(TEXT("BeginPlay")));
	}
	// C) spawn adiado
	{
		Lote10::FTestWorld Test;
		Test.BeginPlay();
		ALote10Tracer::Events.Reset();
		ALote10Tracer* C = Test.World->SpawnActorDeferred<ALote10Tracer>(ALote10Tracer::StaticClass(), FTransform::Identity);
		AddInfo(FString::Printf(TEXT("OBS C antes de FinishSpawning: %s"), *Lote10::Join(ALote10Tracer::Events)));
		TestFalse(TEXT("C: sem BeginPlay antes de concluir"), ALote10Tracer::Events.Contains(TEXT("BeginPlay")));
		ALote10Tracer::Events.Reset();
		C->FinishSpawning(FTransform::Identity);
		AddInfo(FString::Printf(TEXT("OBS C depois de FinishSpawning: %s"), *Lote10::Join(ALote10Tracer::Events)));
		TestTrue(TEXT("C: BeginPlay ao concluir"), ALote10Tracer::Events.Contains(TEXT("BeginPlay")));
	}
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Tick, "Cerne.Lote10.Actors.TickAndTimer", Lote10::Flags)
bool FLote10Tick::RunTest(const FString&)
{
	Lote10::FTestWorld Test;
	Test.BeginPlay();
	ALote10Tracer* A = Test.World->SpawnActor<ALote10Tracer>();
	TestFalse(TEXT("começa sem Tick"), A->IsActorTickEnabled());
	A->StartOneShotTimer(0.35f);
	Test.Tick(10, 0.1f);
	AddInfo(FString::Printf(TEXT("OBS Tick desligado: %d chamadas de Tick, %d disparo(s) do timer em 10 frames"), A->TickCount, A->TimerCount));
	TestEqual(TEXT("sem Tick"), A->TickCount, 0);
	TestEqual(TEXT("timer de um disparo"), A->TimerCount, 1);
	A->SetActorTickEnabled(true);
	Test.Tick(3, 0.1f);
	const int32 Enabled = A->TickCount;
	A->SetActorTickEnabled(false);
	Test.Tick(3, 0.1f);
	AddInfo(FString::Printf(TEXT("OBS 3 frames ligado -> %d; mais 3 desligado -> %d"), Enabled, A->TickCount));
	TestEqual(TEXT("um Tick por frame enquanto ligado"), Enabled, 3);
	TestEqual(TEXT("nenhum depois de desligar"), A->TickCount, 3);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Transforms, "Cerne.Lote10.Actors.TransformsAndAttachment", Lote10::Flags)
bool FLote10Transforms::RunTest(const FString&)
{
	Lote10::FTestWorld Test;
	ALote10Rig* Rig = Test.World->SpawnActor<ALote10Rig>(FVector(100.0, 0.0, 0.0), FRotator(0.0, 90.0, 0.0));
	const FVector Arm = Rig->Arm->GetComponentLocation();
	const FVector Tip = Rig->Tip->GetComponentLocation();
	AddInfo(FString::Printf(TEXT("OBS Arm mundo=%s Tip mundo=%s"), *Arm.ToString(), *Tip.ToString()));
	TestTrue(TEXT("Arm = (100,10,0)"), Arm.Equals(FVector(100.0, 10.0, 0.0), 0.01));
	TestTrue(TEXT("Tip = (95,10,0)"), Tip.Equals(FVector(95.0, 10.0, 0.0), 0.01));

	Rig->Arm->SetRelativeScale3D(FVector(2.0));
	AddInfo(FString::Printf(TEXT("OBS com escala 2 no Arm: Tip mundo=%s relativo=%s"), *Rig->Tip->GetComponentLocation().ToString(), *Rig->Tip->GetRelativeLocation().ToString()));
	TestTrue(TEXT("escala do pai afeta a posição do filho"), Rig->Tip->GetComponentLocation().Equals(FVector(90.0, 10.0, 0.0), 0.01));

	AddInfo(FString::Printf(TEXT("OBS componente nativo sem SetupAttachment: pai=%s mundo=%s"), Rig->Loose->GetAttachParent() ? *Rig->Loose->GetAttachParent()->GetName() : TEXT("nenhum"), *Rig->Loose->GetComponentLocation().ToString()));
	TestTrue(TEXT("sem anexo não acompanha o Actor"), Rig->Loose->GetAttachParent() == nullptr && Rig->Loose->GetComponentLocation().Equals(FVector::ZeroVector, 0.01));

	// Componente criado em jogo: existir, ter dono, estar registrado e estar anexado são quatro coisas.
	USceneComponent* Extra = NewObject<USceneComponent>(Rig, TEXT("Extra"));
	AddInfo(FString::Printf(TEXT("OBS NewObject: dono=%s registrado=%d anexado=%d na lista do Actor=%d"), *GetNameSafe(Extra->GetOwner()), Extra->IsRegistered() ? 1 : 0, Extra->GetAttachParent() ? 1 : 0, Rig->GetComponents().Contains(Extra) ? 1 : 0));
	TestTrue(TEXT("dono vem do Outer"), Extra->GetOwner() == Rig);
	TestFalse(TEXT("ainda não registrado"), Extra->IsRegistered());
	Extra->RegisterComponent();
	TestTrue(TEXT("registrado"), Extra->IsRegistered());
	TestTrue(TEXT("registrar não anexa"), Extra->GetAttachParent() == nullptr);
	Extra->AttachToComponent(Rig->Base, FAttachmentTransformRules::KeepRelativeTransform);
	AddInfo(FString::Printf(TEXT("OBS depois de anexar com KeepRelativeTransform: mundo=%s"), *Extra->GetComponentLocation().ToString()));
	TestTrue(TEXT("acompanha a raiz"), Extra->GetComponentLocation().Equals(FVector(100.0, 0.0, 0.0), 0.01));

	// SetupAttachment é para componente ainda não registrado; AttachToComponent vale depois.
	USceneComponent* Other = NewObject<USceneComponent>(Rig, TEXT("Other"));
	Other->SetupAttachment(Rig->Tip);
	Other->RegisterComponent();
	TestTrue(TEXT("SetupAttachment antes do registro anexa no registro"), Other->GetAttachParent() == Rig->Tip);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Gc, "Cerne.Lote10.Actors.RetentionAndWeakPointers", Lote10::Flags)
bool FLote10Gc::RunTest(const FString&)
{
	Lote10::FTestWorld Test;
	ULote10Holder* Holder = NewObject<ULote10Holder>(GetTransientPackage());
	Holder->AddToRoot();

	Holder->Retained = NewObject<ULote10Item>(GetTransientPackage());
	Holder->Unseen = NewObject<ULote10Item>(GetTransientPackage());
	const TWeakObjectPtr<UObject> Retained = Holder->Retained.Get();
	const TWeakObjectPtr<UObject> Unseen = Holder->Unseen;
	const TWeakObjectPtr<UObject> OnlyOuter = NewObject<ULote10Item>(Holder);

	ALote10Rig* Rig = Test.World->SpawnActor<ALote10Rig>();
	const TWeakObjectPtr<UActorComponent> ComponentOfActor = NewObject<USceneComponent>(Rig);

	ALote10Tracer* Victim = Test.World->SpawnActor<ALote10Tracer>();
	Holder->ReferencedActor = Victim;
	const TWeakObjectPtr<AActor> WeakVictim = Victim;

	CollectGarbage(GARBAGE_COLLECTION_KEEPFLAGS);
	AddInfo(FString::Printf(TEXT("OBS apos GC: UPROPERTY=%d ponteiro cru=%d so Outer=%d componente com Outer=Actor=%d"), Retained.IsValid() ? 1 : 0, Unseen.IsValid() ? 1 : 0, OnlyOuter.IsValid() ? 1 : 0, ComponentOfActor.IsValid() ? 1 : 0));
	TestTrue(TEXT("UPROPERTY retém"), Retained.IsValid());
	TestFalse(TEXT("ponteiro cru não retém"), Unseen.IsValid());
	TestFalse(TEXT("ser Outer não retém o objeto interno"), OnlyOuter.IsValid());
	TestTrue(TEXT("componente entra na lista do Actor"), ComponentOfActor.IsValid());
	Holder->Unseen = nullptr; // nunca desreferenciado depois da coleta

	const bool bDestroyed = Victim->Destroy();
	// Antes da coleta a memória ainda existe: perguntar sobre validade é permitido.
	AddInfo(FString::Printf(TEXT("OBS logo apos Destroy: Destroy()=%d ponteiro nulo=%d IsValid=%d weak.IsValid=%d weak.Get nulo=%d weak.IsValid(even pending)=%d"), bDestroyed ? 1 : 0, Holder->ReferencedActor == nullptr ? 1 : 0, IsValid(Holder->ReferencedActor) ? 1 : 0, WeakVictim.IsValid() ? 1 : 0, WeakVictim.Get() == nullptr ? 1 : 0, WeakVictim.IsValid(true) ? 1 : 0));
	TestFalse(TEXT("IsValid falso"), IsValid(Holder->ReferencedActor));
	TestTrue(TEXT("ponteiro ainda não é nulo"), Holder->ReferencedActor != nullptr);
	TestFalse(TEXT("weak já responde inválido"), WeakVictim.IsValid());

	CollectGarbage(GARBAGE_COLLECTION_KEEPFLAGS);
	AddInfo(FString::Printf(TEXT("OBS apos GC: UPROPERTY para o Actor destruido nulo=%d weak.IsStale=%d"), Holder->ReferencedActor == nullptr ? 1 : 0, WeakVictim.IsStale() ? 1 : 0));

	Holder->RemoveFromRoot();
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10Delegates, "Cerne.Lote10.Actors.DynamicDelegate", Lote10::Flags)
bool FLote10Delegates::RunTest(const FString&)
{
	ULote10Holder* Holder = NewObject<ULote10Holder>(GetTransientPackage());
	Holder->AddToRoot();
	ULote10Listener* Listener = NewObject<ULote10Listener>(GetTransientPackage());
	Listener->AddToRoot();

	Holder->OnPing.AddDynamic(Listener, &ULote10Listener::HandlePing);
	Holder->OnPing.Broadcast(5);
	TestEqual(TEXT("recebeu"), Listener->Received, 5);
	Holder->OnPing.RemoveDynamic(Listener, &ULote10Listener::HandlePing);
	Holder->OnPing.Broadcast(5);
	TestEqual(TEXT("removido não recebe"), Listener->Calls, 1);

	Holder->OnPing.AddDynamic(Listener, &ULote10Listener::HandlePing);
	const TWeakObjectPtr<ULote10Listener> Weak = Listener;
	Listener->RemoveFromRoot();
	CollectGarbage(GARBAGE_COLLECTION_KEEPFLAGS);
	AddInfo(FString::Printf(TEXT("OBS delegate dinamico com ouvinte coletado: ouvinte vivo=%d IsBound=%d"), Weak.IsValid() ? 1 : 0, Holder->OnPing.IsBound() ? 1 : 0));
	TestFalse(TEXT("a inscrição não retém o ouvinte"), Weak.IsValid());
	Holder->OnPing.Broadcast(5);
	Holder->RemoveFromRoot();
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FLote10PrimitiveBase, "Cerne.Lote10.Actors.ComponentClassHierarchy", Lote10::Flags)
bool FLote10PrimitiveBase::RunTest(const FString&)
{
	TestTrue(TEXT("StaticMesh é Primitive"), UStaticMeshComponent::StaticClass()->IsChildOf(UPrimitiveComponent::StaticClass()));
	TestTrue(TEXT("Primitive é Scene"), UPrimitiveComponent::StaticClass()->IsChildOf(USceneComponent::StaticClass()));
	TestTrue(TEXT("Scene é ActorComponent"), USceneComponent::StaticClass()->IsChildOf(UActorComponent::StaticClass()));
	return true;
}

#endif
