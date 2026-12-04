#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "CernePerceptionComponent.generated.h"

/** Visão simples de um NPC: cone e alcance em torno do forward do dono. Sem oclusão (a aula de traces vem depois). */
UCLASS(ClassGroup = (Cerne), meta = (BlueprintSpawnableComponent))
class CERNEBRIDGE_API UCernePerceptionComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UCernePerceptionComponent();

	/** Meia-abertura do cone, em graus. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Cerne|Perception", meta = (ClampMin = "0", ClampMax = "180"))
	float HalfAngleDegrees = 45.f;

	/** Alcance em unidades da engine (centímetros). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Cerne|Perception", meta = (ClampMin = "0"))
	float Range = 1500.f;

	/** O dono vê o alvo? Falso para alvo nulo, sobreposto, fora do alcance ou fora do cone. */
	UFUNCTION(BlueprintPure, Category = "Cerne|Perception")
	bool CanSee(const AActor* Target) const;
};
