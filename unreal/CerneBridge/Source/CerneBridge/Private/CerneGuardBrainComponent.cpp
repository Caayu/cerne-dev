#include "CerneGuardBrainComponent.h"

UCerneGuardBrainComponent::UCerneGuardBrainComponent()
{
	// Quem decide o ritmo é quem chama Step: um Tick próprio esconderia a ordem das decisões.
	PrimaryComponentTick.bCanEverTick = false;
}

ECerneGuardState UCerneGuardBrainComponent::Step(bool bSeesTarget, float DeltaSeconds)
{
	if (bSeesTarget)
	{
		// Ver o alvo vence qualquer estado.
		State = ECerneGuardState::Chase;
		return State;
	}
	switch (State)
	{
	case ECerneGuardState::Chase:
		// Perdeu de vista: investiga a última região por um tempo limitado.
		State = ECerneGuardState::Investigate;
		InvestigateRemaining = InvestigateSeconds;
		break;
	case ECerneGuardState::Investigate:
		InvestigateRemaining -= DeltaSeconds;
		if (InvestigateRemaining <= 0.f)
		{
			State = ECerneGuardState::Patrol;
		}
		break;
	case ECerneGuardState::Patrol:
		break;
	}
	return State;
}
