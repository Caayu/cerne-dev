#include "CerneVectorMath.h"

namespace CerneVectorMath
{
	bool IsInViewCone(const FVector& Origin, const FVector& Forward, const FVector& Target, double CosHalfAngle)
	{
		// GetSafeNormal devolve o vetor nulo quando não há direção: nada de dividir por zero.
		const FVector Direction = (Target - Origin).GetSafeNormal();
		if (Direction.IsZero())
		{
			return false;
		}
		// Com os dois unitários, o dot é o cosseno do ângulo: dentro do cone ele é maior ou igual ao da meia-abertura.
		return FVector::DotProduct(Forward.GetSafeNormal(), Direction) >= CosHalfAngle;
	}

	ECerneSide SideOf(const FVector& Origin, const FVector& Forward, const FVector& Target)
	{
		const FVector ToTarget = Target - Origin;
		if (ToTarget.SizeSquared() < UE_SMALL_NUMBER)
		{
			return ECerneSide::Overlapping;
		}
		// O sinal do componente Z não depende dos comprimentos: não é preciso normalizar.
		const double Z = FVector::CrossProduct(Forward, ToTarget).Z;
		if (Z > 0.0)
		{
			return ECerneSide::Right;
		}
		if (Z < 0.0)
		{
			return ECerneSide::Left;
		}
		return ECerneSide::Aligned;
	}
}
