#include "Lote10Live.h"
#include "Engine/World.h"
#include "TimerManager.h"

ALote10LiveProbe::ALote10LiveProbe()
{
	CtorDefault = 25;
	RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
}

void ALote10LiveProbe::Mutate()
{
	++ReflectedState;
	++PlainState;
	Dump();
}

void ALote10LiveProbe::Dump()
{
	const TCHAR* BodyVersion = TEXT("J");
	if (GetWorld() && GetWorld()->IsGameWorld())
	{
		// Faz o estado crescer a cada batida, para distinguir "preservado" de "BeginPlay de novo".
		++ReflectedState;
		++PlainState;
	}
	const ALote10LiveProbe* Defaults = GetClass()->GetDefaultObject<ALote10LiveProbe>();
	const bool bPlayWorld = GetWorld() && GetWorld()->IsGameWorld();
	UE_LOG(LogTemp, Display,
		TEXT("[live] body=%s world=%s actor=%s ptr=%p class=%s | CtorDefault=%d HeaderDefault=%d ReflectedState=%d PlainState=%d | CDO CtorDefault=%d HeaderDefault=%d | Renamed=%d"),
		BodyVersion, bPlayWorld ? TEXT("PIE") : TEXT("Editor"), *GetActorNameOrLabel(), this, *GetClass()->GetName(),
		CtorDefault, HeaderDefault, ReflectedState, PlainState, Defaults->CtorDefault, Defaults->HeaderDefault, Renamed);
}

void ALote10LiveProbe::BeginPlay()
{
	Super::BeginPlay();
	UE_LOG(LogTemp, Display, TEXT("[live] BeginPlay actor=%s ptr=%p antes ReflectedState=%d PlainState=%d"),
		*GetActorNameOrLabel(), this, ReflectedState, PlainState);
	ReflectedState = 100;
	PlainState = 200;
	GetWorldTimerManager().SetTimer(Heartbeat, this, &ALote10LiveProbe::Dump, 5.0f, true);
}
