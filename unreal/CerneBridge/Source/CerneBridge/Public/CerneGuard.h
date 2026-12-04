#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "CerneGuard.generated.h"

class UCernePerceptionComponent;
class UCerneGuardBrainComponent;

/** Actor de demonstração: uma raiz de cena (transform), percepção e o fluxo de decisão do NPC como componentes. */
UCLASS()
class CERNEBRIDGE_API ACerneGuard : public AActor
{
	GENERATED_BODY()

public:
	ACerneGuard();

	/** Um passo do NPC: pergunta à percepção e repassa ao fluxo. */
	UFUNCTION(BlueprintCallable, Category = "Cerne|Guard")
	void Think(const AActor* Target, float DeltaSeconds);

	UCernePerceptionComponent* GetPerception() const { return Perception; }
	UCerneGuardBrainComponent* GetBrain() const { return Brain; }

private:
	UPROPERTY(VisibleAnywhere, Category = "Cerne")
	TObjectPtr<USceneComponent> Root;

	UPROPERTY(VisibleAnywhere, Category = "Cerne")
	TObjectPtr<UCernePerceptionComponent> Perception;

	UPROPERTY(VisibleAnywhere, Category = "Cerne")
	TObjectPtr<UCerneGuardBrainComponent> Brain;
};
