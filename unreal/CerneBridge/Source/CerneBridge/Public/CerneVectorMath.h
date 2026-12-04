#pragma once

#include "CoreMinimal.h"
#include "CerneVectorMath.generated.h"

/** De que lado de quem observa está o alvo, com Z para cima (convenção da Unreal: X frente, Y direita). */
UENUM(BlueprintType)
enum class ECerneSide : uint8
{
	Left,
	Right,
	Aligned,
	Overlapping
};

/**
 * As mesmas decisões da aula "Vetores, dot e cross", com os tipos da engine. Funções puras: testadas sem mundo.
 */
namespace CerneVectorMath
{
	/** Dentro do cone de meia-abertura cujo cosseno é CosHalfAngle? Alvo sobreposto: falso. */
	CERNEBRIDGE_API bool IsInViewCone(const FVector& Origin, const FVector& Forward, const FVector& Target, double CosHalfAngle);

	/** Lado do alvo pelo sinal de CrossProduct(Forward, ToTarget).Z. */
	CERNEBRIDGE_API ECerneSide SideOf(const FVector& Origin, const FVector& Forward, const FVector& Target);
}
