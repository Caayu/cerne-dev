#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TimerManager.h"
#include "Lote10ActorExamples.generated.h"

class USceneComponent;
class UStaticMeshComponent;

/** Plataforma que só ica enquanto sobe. */
UCLASS()
class LOTE10GAME_API AElevatorPlatform : public AActor
{
	GENERATED_BODY()

public:
	AElevatorPlatform();

	void CallUp();
	virtual void Tick(float DeltaTime) override;

private:
	UPROPERTY(VisibleAnywhere)
	TObjectPtr<USceneComponent> Shaft;

	UPROPERTY(VisibleAnywhere)
	TObjectPtr<UStaticMeshComponent> Platform;

	UPROPERTY(EditAnywhere)
	double TopHeight = 300.0;

	UPROPERTY(EditAnywhere)
	double Speed = 150.0;
};

/** Fogueira que apaga sozinha: um timer, nenhum Tick. */
UCLASS()
class LOTE10GAME_API ACampfire : public AActor
{
	GENERATED_BODY()

public:
	void SetBurnSeconds(float Seconds) { BurnSeconds = Seconds; }

protected:
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;

private:
	void BurnOut();

	FTimerHandle BurnOutTimer;

	UPROPERTY(EditAnywhere)
	float BurnSeconds = 30.0f;
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FLeverPulled, bool, bIsOn);

/** Alavanca: anuncia, sem saber quem escuta. */
UCLASS()
class LOTE10GAME_API ALever : public AActor
{
	GENERATED_BODY()

public:
	UPROPERTY(BlueprintAssignable)
	FLeverPulled OnPulled;

	void Pull();

private:
	bool bIsOn = false;
};

/** Armadilha: escuta a alavanca escolhida no nível. */
UCLASS()
class LOTE10GAME_API ASpikeTrap : public AActor
{
	GENERATED_BODY()

protected:
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;

private:
	UFUNCTION()
	void HandleLever(bool bIsOn);

	UPROPERTY(EditInstanceOnly)
	TObjectPtr<ALever> Lever;

	bool bArmed = false;
};

/** Marcador de missão: guarda a relíquia como referência refletida. */
UCLASS()
class LOTE10GAME_API AQuestBeacon : public AActor
{
	GENERATED_BODY()

public:
	void Track(AActor* Relic) { TrackedRelic = Relic; }
	void RefreshMarker();

private:
	UPROPERTY()
	TObjectPtr<AActor> TrackedRelic;
};

/** Memória de um guarda: lembra sem prolongar a vida de quem foi visto. */
UCLASS()
class LOTE10GAME_API AGuardMemory : public AActor
{
	GENERATED_BODY()

public:
	void Remember(AActor* Seen) { LastSeen = Seen; }
	void Investigate() const;

private:
	TWeakObjectPtr<AActor> LastSeen;
};

/** Sonda da prática: registra o que o ponteiro e o weak respondem depois de Destroy e da coleta. */
UCLASS()
class LOTE10GAME_API ARetentionProbe : public AActor
{
	GENERATED_BODY()

protected:
	virtual void BeginPlay() override;

private:
	void DestroyTarget();
	void Report() const;

	UPROPERTY()
	TObjectPtr<AActor> Kept;

	TWeakObjectPtr<AActor> Watched;

	FTimerHandle DestroyTimer;
	FTimerHandle ReportTimer;
};
