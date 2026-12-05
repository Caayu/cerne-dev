#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Lote10Watcher.generated.h"

class ALote10LiveProbe;
class ALote10Vault;

/** Guarda a mesma sonda de três formas. O ponteiro cru só tem o endereço comparado: nunca é desreferenciado. */
UCLASS()
class LOTE10GAME_API ALote10Watcher : public AActor
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, Category = "Watch")
	TObjectPtr<ALote10LiveProbe> Watched;

	TWeakObjectPtr<ALote10LiveProbe> WeakCache;
	const void* RawCache = nullptr;

	UFUNCTION(CallInEditor, Category = "Watch")
	void Capture();

	UFUNCTION(CallInEditor, Category = "Watch")
	void Report();

	/** Cofre usado nos testes de PIE. */
	UPROPERTY(EditAnywhere, Category = "Vault")
	TObjectPtr<ALote10Vault> Vault;

	UFUNCTION(CallInEditor, Category = "Vault")
	void TryOpenVault();

	UFUNCTION(CallInEditor, Category = "Vault")
	void LockVault();

	UFUNCTION(CallInEditor, Category = "Vault")
	void UnlockVault();
};
