#include "Lote10Watcher.h"
#include "Lote10Live.h"
#include "Lote10Vault.h"

void ALote10Watcher::Capture()
{
	RawCache = Watched.Get();
	WeakCache = Watched.Get();
	Report();
}

void ALote10Watcher::Report()
{
	UE_LOG(LogTemp, Display, TEXT("[watch] UPROPERTY=%p weak=%p weakValid=%d raw=%p rawIgualUPROPERTY=%d"),
		static_cast<const void*>(Watched.Get()), static_cast<const void*>(WeakCache.Get()), WeakCache.IsValid() ? 1 : 0,
		RawCache, RawCache == static_cast<const void*>(Watched.Get()) ? 1 : 0);
}

void ALote10Watcher::TryOpenVault()
{
	if (!Vault)
	{
		UE_LOG(LogTemp, Warning, TEXT("[vault] nenhum cofre escolhido"));
		return;
	}
	const bool bOpened = Vault->TryOpen(this);
	UE_LOG(LogTemp, Display, TEXT("[vault] class=%s TryOpen=%d IsOpen=%d OpenCount=%d"),
		*Vault->GetClass()->GetName(), bOpened ? 1 : 0, Vault->IsOpen() ? 1 : 0, Vault->GetOpenCount());
}

void ALote10Watcher::LockVault()
{
	if (Vault)
	{
		Vault->SetLocked(true);
		UE_LOG(LogTemp, Display, TEXT("[vault] trancado"));
	}
}

void ALote10Watcher::UnlockVault()
{
	if (Vault)
	{
		Vault->SetLocked(false);
		UE_LOG(LogTemp, Display, TEXT("[vault] destrancado"));
	}
}
