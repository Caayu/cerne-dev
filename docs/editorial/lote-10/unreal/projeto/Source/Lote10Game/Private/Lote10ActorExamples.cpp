#include "Lote10ActorExamples.h"

#include "Components/SceneComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/World.h"
#include "TimerManager.h"

AElevatorPlatform::AElevatorPlatform()
{
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.bStartWithTickEnabled = false;

	Shaft = CreateDefaultSubobject<USceneComponent>(TEXT("Shaft"));
	SetRootComponent(Shaft);

	Platform = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Platform"));
	Platform->SetupAttachment(Shaft);
}

void AElevatorPlatform::CallUp()
{
	SetActorTickEnabled(true);
}

void AElevatorPlatform::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	FVector Position = Platform->GetRelativeLocation();
	Position.Z = FMath::FInterpConstantTo(Position.Z, TopHeight, static_cast<double>(DeltaTime), Speed);
	Platform->SetRelativeLocation(Position);

	if (FMath::IsNearlyEqual(Position.Z, TopHeight))
	{
		SetActorTickEnabled(false);
	}
}

void ACampfire::BeginPlay()
{
	Super::BeginPlay();

	GetWorldTimerManager().SetTimer(BurnOutTimer, this, &ACampfire::BurnOut, BurnSeconds, false);
}

void ACampfire::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
	GetWorldTimerManager().ClearTimer(BurnOutTimer);

	Super::EndPlay(EndPlayReason);
}

void ACampfire::BurnOut()
{
	UE_LOG(LogTemp, Log, TEXT("%s: apagou"), *GetName());
}

void ALever::Pull()
{
	bIsOn = !bIsOn;
	OnPulled.Broadcast(bIsOn);
}

void ASpikeTrap::BeginPlay()
{
	Super::BeginPlay();

	if (IsValid(Lever))
	{
		Lever->OnPulled.AddDynamic(this, &ASpikeTrap::HandleLever);
	}
}

void ASpikeTrap::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
	if (IsValid(Lever))
	{
		Lever->OnPulled.RemoveDynamic(this, &ASpikeTrap::HandleLever);
	}

	Super::EndPlay(EndPlayReason);
}

void ASpikeTrap::HandleLever(bool bIsOn)
{
	bArmed = bIsOn;
}

void AQuestBeacon::RefreshMarker()
{
	if (!IsValid(TrackedRelic))
	{
		SetActorHiddenInGame(true);
		return;
	}

	SetActorLocation(TrackedRelic->GetActorLocation());
}

void AGuardMemory::Investigate() const
{
	if (const AActor* Target = LastSeen.Get())
	{
		UE_LOG(LogTemp, Log, TEXT("Investigando %s"), *Target->GetName());
	}
}

void ARetentionProbe::BeginPlay()
{
	Super::BeginPlay();

	Kept = GetWorld()->SpawnActor<AActor>();
	Watched = Kept.Get();

	Report();
	GetWorldTimerManager().SetTimer(DestroyTimer, this, &ARetentionProbe::DestroyTarget, 1.0f, false);
}

void ARetentionProbe::DestroyTarget()
{
	if (IsValid(Kept))
	{
		Kept->Destroy();
	}

	Report();
	GetWorldTimerManager().SetTimer(ReportTimer, this, &ARetentionProbe::Report, 2.0f, true);
}

void ARetentionProbe::Report() const
{
	UE_LOG(LogTemp, Log, TEXT("[sonda] ponteiro=%d IsValid=%d weak=%d"),
		Kept != nullptr ? 1 : 0, IsValid(Kept) ? 1 : 0, Watched.IsValid() ? 1 : 0);
}

/** Spawn adiado: o valor é escrito antes de o spawn ser concluído. */
ACampfire* SpawnLongCampfire(UWorld& World, const FTransform& Where)
{
	ACampfire* Fire = World.SpawnActorDeferred<ACampfire>(ACampfire::StaticClass(), Where);
	Fire->SetBurnSeconds(90.0f);
	Fire->FinishSpawning(Where);
	return Fire;
}
