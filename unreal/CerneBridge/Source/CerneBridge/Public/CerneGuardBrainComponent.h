#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "CerneGuardBrainComponent.generated.h"

UENUM(BlueprintType)
enum class ECerneGuardState : uint8
{
	Patrol,
	Chase,
	Investigate
};

/**
 * Fluxo de um guarda como máquina de estados explícita e determinística: vê o alvo → persegue; perde de vista →
 * investiga por InvestigateSeconds; nada encontrado → volta a patrulhar. O tempo entra por parâmetro, para que os testes
 * não dependam do relógio nem do Tick.
 */
UCLASS(ClassGroup = (Cerne), meta = (BlueprintSpawnableComponent))
class CERNEBRIDGE_API UCerneGuardBrainComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UCerneGuardBrainComponent();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Cerne|Guard", meta = (ClampMin = "0"))
	float InvestigateSeconds = 3.f;

	/** Avança a máquina de estados com o que a percepção informou neste passo. */
	UFUNCTION(BlueprintCallable, Category = "Cerne|Guard")
	ECerneGuardState Step(bool bSeesTarget, float DeltaSeconds);

	UFUNCTION(BlueprintPure, Category = "Cerne|Guard")
	ECerneGuardState GetState() const { return State; }

private:
	UPROPERTY(VisibleAnywhere, Category = "Cerne|Guard")
	ECerneGuardState State = ECerneGuardState::Patrol;

	/** Tempo restante de investigação; só tem sentido no estado Investigate. */
	float InvestigateRemaining = 0.f;
};
