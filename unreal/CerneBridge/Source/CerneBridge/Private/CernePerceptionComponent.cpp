#include "CernePerceptionComponent.h"

#include "CerneVectorMath.h"
#include "GameFramework/Actor.h"

UCernePerceptionComponent::UCernePerceptionComponent()
{
	// Consulta sob demanda: o componente não precisa de Tick.
	PrimaryComponentTick.bCanEverTick = false;
}

bool UCernePerceptionComponent::CanSee(const AActor* Target) const
{
	const AActor* Owner = GetOwner();
	if (!Owner || !Target)
	{
		return false;
	}
	const FVector Origin = Owner->GetActorLocation();
	const FVector TargetLocation = Target->GetActorLocation();
	// Distâncias comparadas ao quadrado: sem raiz.
	if (FVector::DistSquared(Origin, TargetLocation) > FMath::Square(static_cast<double>(Range)))
	{
		return false;
	}
	const double CosHalf = FMath::Cos(FMath::DegreesToRadians(static_cast<double>(HalfAngleDegrees)));
	return CerneVectorMath::IsInViewCone(Origin, Owner->GetActorForwardVector(), TargetLocation, CosHalf);
}
