#pragma once

#include "CoreMinimal.h"
#include "UObject/Object.h"
#include "Lote10BridgeExamples.generated.h"

/** Um valor composto que atravessa a ponte. */
USTRUCT(BlueprintType)
struct FOfferingCost
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Offering")
	FName ItemId;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Offering", meta = (ClampMin = "1"))
	int32 Count = 1;
};

/** Struct com uma referência refletida, só para observar o coletor. */
USTRUCT()
struct FTrackedRef
{
	GENERATED_BODY()

	UPROPERTY()
	TObjectPtr<UObject> Item;
};

/** O caso inverso: a struct guarda o ponteiro sem macro. */
USTRUCT()
struct FUntrackedRef
{
	GENERATED_BODY()

	UObject* Item = nullptr;
};

UCLASS()
class LOTE10GAME_API ULote10StructHolder : public UObject
{
	GENERATED_BODY()

public:
	/** Struct em membro refletido. */
	UPROPERTY()
	FTrackedRef Reflected;

	/** A mesma struct em membro sem macro. */
	FTrackedRef Plain;

	/** Membro refletido, ponteiro interno sem macro. */
	UPROPERTY()
	FUntrackedRef Inner;

	UFUNCTION(BlueprintCallable, Category = "Offering")
	bool CanPay(const FOfferingCost& Cost, int32 Owned) const { return Owned >= Cost.Count; }
};
