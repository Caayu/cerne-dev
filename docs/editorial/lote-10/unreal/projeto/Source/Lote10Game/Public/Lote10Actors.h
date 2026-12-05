#pragma once

#include "CoreMinimal.h"
#include "Components/SceneComponent.h"
#include "GameFramework/Actor.h"
#include "Lote10Actors.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FLote10Ping, int32, Value);

/** UObject mínimo, só para observar o coletor. */
UCLASS()
class LOTE10GAME_API ULote10Item : public UObject
{
	GENERATED_BODY()
};

/** Guarda referências de formas diferentes e emite um evento. */
UCLASS()
class LOTE10GAME_API ULote10Holder : public UObject
{
	GENERATED_BODY()

public:
	/** Visível ao coletor. */
	UPROPERTY()
	TObjectPtr<UObject> Retained;

	/** Referência refletida a um Actor: observamos o que acontece com ela depois de Destroy e GC. */
	UPROPERTY()
	TObjectPtr<AActor> ReferencedActor;

	/** Invisível ao coletor. Os testes nunca desreferenciam este ponteiro depois do GC. */
	UObject* Unseen = nullptr;

	UPROPERTY()
	FLote10Ping OnPing;
};

UCLASS()
class LOTE10GAME_API ULote10Listener : public UObject
{
	GENERATED_BODY()

public:
	UFUNCTION()
	void HandlePing(int32 Value);

	int32 Received = 0;
	int32 Calls = 0;
};

/** Anota a ordem das chamadas de ciclo de vida. */
UCLASS()
class LOTE10GAME_API ALote10Tracer : public AActor
{
	GENERATED_BODY()

public:
	ALote10Tracer();

	static TArray<FString> Events;
	static int32 ConstructorCalls;

	int32 TickCount = 0;
	int32 TimerCount = 0;
	FTimerHandle Timer;

	void StartOneShotTimer(float Seconds);

	virtual void PostActorCreated() override;
	virtual void OnConstruction(const FTransform& Transform) override;
	virtual void PreInitializeComponents() override;
	virtual void PostInitializeComponents() override;
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;
	virtual void Destroyed() override;
	virtual void Tick(float DeltaSeconds) override;

private:
	void Record(const TCHAR* What) const;
	void OnTimer();
};

/** Hierarquia de três níveis, mais um componente nativo que ninguém anexou. */
UCLASS()
class LOTE10GAME_API ALote10Rig : public AActor
{
	GENERATED_BODY()

public:
	ALote10Rig();

	UPROPERTY(VisibleAnywhere, Category = "Rig")
	TObjectPtr<USceneComponent> Base;

	UPROPERTY(VisibleAnywhere, Category = "Rig")
	TObjectPtr<USceneComponent> Arm;

	UPROPERTY(VisibleAnywhere, Category = "Rig")
	TObjectPtr<USceneComponent> Tip;

	UPROPERTY(VisibleAnywhere, Category = "Rig")
	TObjectPtr<USceneComponent> Loose;
};
