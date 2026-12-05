#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Lote10Rename.generated.h"

/** Classe usada para renomear uma propriedade e uma função já gravadas em um asset. */
UCLASS(Blueprintable)
class LOTE10GAME_API ALote10Rename : public AActor
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Rename")
	float UseDistance = 90.0f;

	UFUNCTION(BlueprintCallable, Category = "Rename")
	void Pulse()
	{
		UE_LOG(LogTemp, Display, TEXT("[rename] chamada nativa, valor=%.1f classe=%s"), UseDistance, *GetClass()->GetName());
	}
};
