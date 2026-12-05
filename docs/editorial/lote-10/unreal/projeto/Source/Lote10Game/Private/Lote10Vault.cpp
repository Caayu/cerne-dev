#include "Lote10Vault.h"

bool ALote10Vault::TryOpen(AActor* Opener)
{
	// A invariante vem antes da extensão: nenhum override consegue abrir um cofre trancado.
	if (bLocked || bOpen || !AllowsOpening(Opener))
	{
		return false;
	}
	bOpen = true;
	++OpenCount;
	OnOpened(Opener);
	return true;
}

void ALote10Vault::SetLocked(bool bNewLocked)
{
	bLocked = bNewLocked;
}

bool ALote10Vault::AllowsOpening_Implementation(AActor* Opener) const
{
	return true;
}
