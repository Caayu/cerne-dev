#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Lote10Vault.generated.h"

/** A regra "trancado não abre" é da classe nativa; o Blueprint só acrescenta condições e apresentação. */
UCLASS(Blueprintable)
class LOTE10GAME_API ALote10Vault : public AActor
{
	GENERATED_BODY()

public:
	/** Única porta de entrada para abrir: devolve se o estado mudou. */
	UFUNCTION(BlueprintCallable, Category = "Vault")
	bool TryOpen(AActor* Opener);

	UFUNCTION(BlueprintCallable, Category = "Vault")
	void SetLocked(bool bNewLocked);

	/** const + BlueprintCallable, sem dizer nada sobre pureza. */
	UFUNCTION(BlueprintCallable, Category = "Vault")
	bool IsOpen() const { return bOpen; }

	/** const, mas pedindo para continuar com pinos de execução. */
	UFUNCTION(BlueprintCallable, BlueprintPure = false, Category = "Vault")
	int32 GetOpenCount() const { return OpenCount; }

protected:
	/** _Implementation não é declarada aqui: o teste confere o que o UHT gera. */
	UFUNCTION(BlueprintNativeEvent, Category = "Vault")
	bool AllowsOpening(AActor* Opener) const;

	UFUNCTION(BlueprintImplementableEvent, Category = "Vault")
	void OnOpened(AActor* Opener);

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Vault", meta = (ClampMin = "0.0", ClampMax = "180.0"))
	float OpenAngle = 90.0f;

private:
	UPROPERTY(VisibleInstanceOnly, Category = "Vault")
	bool bOpen = false;

	UPROPERTY(VisibleInstanceOnly, Category = "Vault")
	bool bLocked = false;

	int32 OpenCount = 0;
};
