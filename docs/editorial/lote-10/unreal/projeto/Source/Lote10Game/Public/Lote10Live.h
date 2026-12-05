#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Lote10Live.generated.h"

/** Sonda de Live Coding: tudo o que se observa vai para o log com a marca [live]. */
UCLASS()
class LOTE10GAME_API ALote10LiveProbe : public AActor
{
	GENERATED_BODY()

public:
	ALote10LiveProbe();

	/** Padrão escrito no construtor, no .cpp. */
	UPROPERTY(EditAnywhere, Category = "Live")
	int32 CtorDefault;

	/** Padrão escrito no próprio header. */
	UPROPERTY(EditAnywhere, Category = "Live")
	int32 HeaderDefault = 9;

	/** Estado refletido, mudado depois da criação. */
	UPROPERTY(VisibleAnywhere, Category = "Live")
	int32 ReflectedState = 0;

	/** Estado sem reflexão. */
	int32 PlainState = 0;

	/** Propriedade acrescentada com o editor aberto. */
	UPROPERTY(EditAnywhere, Category = "Live")
	int32 Renamed = 3;

	/** Segunda propriedade, acrescentada durante o PIE. */
	UPROPERTY(EditAnywhere, Category = "Live")
	int32 AddedInPie = 4;

	/** Terceira propriedade, para repetir a mudança de layout durante o PIE. */
	UPROPERTY(EditAnywhere, Category = "Live")
	int32 ThirdProp = 5;

	FTimerHandle Heartbeat;

	UFUNCTION(CallInEditor, Category = "Live")
	void Mutate();

	UFUNCTION(CallInEditor, Category = "Live")
	void Dump();

	virtual void BeginPlay() override;
};
