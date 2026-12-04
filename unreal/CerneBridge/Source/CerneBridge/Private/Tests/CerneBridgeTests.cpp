#include "CerneGuard.h"
#include "CerneGuardBrainComponent.h"
#include "CernePerceptionComponent.h"
#include "CerneVectorMath.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "Misc/AutomationTest.h"

#if WITH_DEV_AUTOMATION_TESTS

namespace
{
	// `auto`: o tipo das flags muda entre as versões (na 5.8 é um enum class, que não converte para uint32; na 5.4, não).
	constexpr auto CerneFlags = EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter;

	/** Mundo de jogo mínimo, criado e destruído pelo teste: nenhum mapa do projeto é aberto ou salvo. */
	struct FTestWorld
	{
		UWorld* World = nullptr;

		FTestWorld()
		{
			World = UWorld::CreateWorld(EWorldType::Game, false);
			FWorldContext& Context = GEngine->CreateNewWorldContext(EWorldType::Game);
			Context.SetCurrentWorld(World);
		}

		~FTestWorld()
		{
			GEngine->DestroyWorldContext(World);
			World->DestroyWorld(false);
		}

		ACerneGuard* Spawn(const FVector& Location, const FRotator& Rotation) const
		{
			return World->SpawnActor<ACerneGuard>(Location, Rotation);
		}
	};
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FCerneMathViewConeTest, "Cerne.Bridge.Math.ViewCone", CerneFlags)
bool FCerneMathViewConeTest::RunTest(const FString& Parameters)
{
	const FVector Origin = FVector::ZeroVector;
	const FVector Forward(1.0, 0.0, 0.0);
	const double Cos60 = 0.5;
	TestTrue(TEXT("alvo à frente, no eixo"), CerneVectorMath::IsInViewCone(Origin, Forward, FVector(10.0, 0.0, 0.0), Cos60));
	TestFalse(TEXT("alvo à frente, fora do cone"), CerneVectorMath::IsInViewCone(Origin, Forward, FVector(1.0, 5.0, 0.0), Cos60));
	TestFalse(TEXT("alvo atrás"), CerneVectorMath::IsInViewCone(Origin, Forward, FVector(-3.0, 1.0, 0.0), Cos60));
	TestFalse(TEXT("alvo sobreposto não tem direção"), CerneVectorMath::IsInViewCone(Origin, Forward, Origin, Cos60));
	// Fronteira: (4, 3, 0) normalizado é (0.8, 0.6, 0); com forward +Y o dot é exatamente 0.6.
	TestTrue(TEXT("fronteira conta como dentro"), CerneVectorMath::IsInViewCone(Origin, FVector(0.0, 1.0, 0.0), FVector(4.0, 3.0, 0.0), 0.6));
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FCerneMathSideTest, "Cerne.Bridge.Math.Side", CerneFlags)
bool FCerneMathSideTest::RunTest(const FString& Parameters)
{
	const FVector Forward(1.0, 0.0, 0.0);
	TestEqual(TEXT("+Y é a direita"), CerneVectorMath::SideOf(FVector::ZeroVector, Forward, FVector(0.0, 1.0, 0.0)), ECerneSide::Right);
	TestEqual(TEXT("-Y é a esquerda"), CerneVectorMath::SideOf(FVector::ZeroVector, Forward, FVector(2.0, -3.0, 0.0)), ECerneSide::Left);
	TestEqual(TEXT("no eixo"), CerneVectorMath::SideOf(FVector::ZeroVector, Forward, FVector(5.0, 0.0, 0.0)), ECerneSide::Aligned);
	TestEqual(TEXT("sobreposto"), CerneVectorMath::SideOf(FVector::ZeroVector, Forward, FVector::ZeroVector), ECerneSide::Overlapping);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FCerneActorComponentsTest, "Cerne.Bridge.Actor.Components", CerneFlags)
bool FCerneActorComponentsTest::RunTest(const FString& Parameters)
{
	FTestWorld Test;
	ACerneGuard* Guard = Test.Spawn(FVector::ZeroVector, FRotator(0.0, 90.0, 0.0));
	ACerneGuard* Target = Test.Spawn(FVector(0.0, 500.0, 0.0), FRotator::ZeroRotator);
	if (!TestNotNull(TEXT("guarda criado no mundo de teste"), Guard) || !TestNotNull(TEXT("alvo criado"), Target))
	{
		return false;
	}
	TestNotNull(TEXT("percepção como subobjeto padrão"), Guard->GetPerception());
	TestNotNull(TEXT("fluxo como subobjeto padrão"), Guard->GetBrain());
	TestTrue(TEXT("forward segue a rotação: yaw 90 olha para +Y"), Guard->GetActorForwardVector().Equals(FVector(0.0, 1.0, 0.0), 1e-6));
	TestTrue(TEXT("alvo em +Y, a 500 cm: visto"), Guard->GetPerception()->CanSee(Target));
	Target->SetActorLocation(FVector(0.0, 2000.0, 0.0));
	TestFalse(TEXT("além do alcance de 1500 cm: não visto"), Guard->GetPerception()->CanSee(Target));
	Target->SetActorLocation(FVector(0.0, -500.0, 0.0));
	TestFalse(TEXT("atrás: não visto"), Guard->GetPerception()->CanSee(Target));
	TestFalse(TEXT("alvo nulo"), Guard->GetPerception()->CanSee(nullptr));
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FCerneNpcFlowTest, "Cerne.Bridge.Npc.Flow", CerneFlags)
bool FCerneNpcFlowTest::RunTest(const FString& Parameters)
{
	FTestWorld Test;
	ACerneGuard* Guard = Test.Spawn(FVector::ZeroVector, FRotator::ZeroRotator);
	ACerneGuard* Player = Test.Spawn(FVector(800.0, 0.0, 0.0), FRotator::ZeroRotator);
	if (!TestNotNull(TEXT("guarda"), Guard) || !TestNotNull(TEXT("jogador"), Player))
	{
		return false;
	}
	UCerneGuardBrainComponent* Brain = Guard->GetBrain();
	Brain->InvestigateSeconds = 1.f;
	TestEqual(TEXT("começa patrulhando"), Brain->GetState(), ECerneGuardState::Patrol);
	Guard->Think(Player, 0.1f);
	TestEqual(TEXT("vê o jogador: persegue"), Brain->GetState(), ECerneGuardState::Chase);
	Player->SetActorLocation(FVector(-800.0, 0.0, 0.0));
	Guard->Think(Player, 0.1f);
	TestEqual(TEXT("perdeu de vista: investiga"), Brain->GetState(), ECerneGuardState::Investigate);
	Guard->Think(Player, 0.5f);
	TestEqual(TEXT("ainda investigando"), Brain->GetState(), ECerneGuardState::Investigate);
	Guard->Think(Player, 0.6f);
	TestEqual(TEXT("tempo esgotado: volta a patrulhar"), Brain->GetState(), ECerneGuardState::Patrol);
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FCerneNpcCrowdTest, "Cerne.Bridge.Npc.Crowd", CerneFlags)
bool FCerneNpcCrowdTest::RunTest(const FString& Parameters)
{
	// Carga determinística para o trace: 64 guardas em círculo, cada um pensa 100 vezes. O Insights precisa contar
	// exatamente 6400 eventos `CerneGuard_Think` aqui (mais os 4 de Cerne.Bridge.Npc.Flow, se rodarem juntos).
	constexpr int32 Guards = 64;
	constexpr int32 Steps = 100;
	FTestWorld Test;
	ACerneGuard* Player = Test.Spawn(FVector::ZeroVector, FRotator::ZeroRotator);
	if (!TestNotNull(TEXT("jogador"), Player))
	{
		return false;
	}
	TArray<ACerneGuard*> Crowd;
	for (int32 Index = 0; Index < Guards; ++Index)
	{
		// Metade olha para o centro (vê o jogador), metade olha para fora.
		const double Yaw = 360.0 * Index / Guards;
		const FVector Location = FRotator(0.0, Yaw, 0.0).Vector() * 1000.0;
		const double Facing = (Index % 2 == 0) ? Yaw + 180.0 : Yaw;
		ACerneGuard* Guard = Test.Spawn(Location, FRotator(0.0, Facing, 0.0));
		if (!TestNotNull(TEXT("guarda da multidão"), Guard))
		{
			return false;
		}
		Crowd.Add(Guard);
	}
	for (int32 Step = 0; Step < Steps; ++Step)
	{
		for (ACerneGuard* Guard : Crowd)
		{
			Guard->Think(Player, 0.1f);
		}
	}
	int32 Chasing = 0;
	for (const ACerneGuard* Guard : Crowd)
	{
		Chasing += Guard->GetBrain()->GetState() == ECerneGuardState::Chase ? 1 : 0;
	}
	TestEqual(TEXT("quem olha para o centro persegue; quem olha para fora segue patrulhando"), Chasing, Guards / 2);
	return true;
}

#endif
