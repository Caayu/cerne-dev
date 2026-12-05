#include "InventoryLedger.h"

void FInventoryLedger::Add(int32 Count)
{
	Sum += Count;
}

int32 InventoryInternalLimit()
{
	return 64;
}
