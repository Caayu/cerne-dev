#include "Lote10Actors.h"
#include "Engine/World.h"
#include "TimerManager.h"

TArray<FString> ALote10Tracer::Events;
int32 ALote10Tracer::ConstructorCalls = 0;

void ULote10Listener::HandlePing(int32 Value)
{
	Received += Value;
	++Calls;
}

ALote10Tracer::ALote10Tracer()
{
	++ConstructorCalls;
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.bStartWithTickEnabled = false;
	RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
}

void ALote10Tracer::Record(const TCHAR* What) const
{
	if (!HasAnyFlags(RF_ClassDefaultObject))
	{
		Events.Add(What);
	}
}

void ALote10Tracer::PostActorCreated()
{
	Super::PostActorCreated();
	Record(TEXT("PostActorCreated"));
}

void ALote10Tracer::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	Record(TEXT("OnConstruction"));
}

void ALote10Tracer::PreInitializeComponents()
{
	Super::PreInitializeComponents();
	Record(TEXT("PreInitializeComponents"));
}

void ALote10Tracer::PostInitializeComponents()
{
	Super::PostInitializeComponents();
	Record(TEXT("PostInitializeComponents"));
}

void ALote10Tracer::BeginPlay()
{
	Super::BeginPlay();
	Record(TEXT("BeginPlay"));
}

void ALote10Tracer::EndPlay(const EEndPlayReason::Type Reason)
{
	Record(*FString::Printf(TEXT("EndPlay:%s IsValid=%d"), *UEnum::GetValueAsString(Reason), IsValid(this) ? 1 : 0));
	Super::EndPlay(Reason);
}

void ALote10Tracer::Destroyed()
{
	Record(TEXT("Destroyed"));
	Super::Destroyed();
}

void ALote10Tracer::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	++TickCount;
}

void ALote10Tracer::StartOneShotTimer(float Seconds)
{
	GetWorld()->GetTimerManager().SetTimer(Timer, this, &ALote10Tracer::OnTimer, Seconds, false);
}

void ALote10Tracer::OnTimer()
{
	++TimerCount;
}

ALote10Rig::ALote10Rig()
{
	Base = CreateDefaultSubobject<USceneComponent>(TEXT("Base"));
	RootComponent = Base;

	Arm = CreateDefaultSubobject<USceneComponent>(TEXT("Arm"));
	Arm->SetupAttachment(Base);
	Arm->SetRelativeLocation(FVector(10.0, 0.0, 0.0));

	Tip = CreateDefaultSubobject<USceneComponent>(TEXT("Tip"));
	Tip->SetupAttachment(Arm);
	Tip->SetRelativeLocation(FVector(0.0, 5.0, 0.0));

	// De propósito sem SetupAttachment.
	Loose = CreateDefaultSubobject<USceneComponent>(TEXT("Loose"));
}
