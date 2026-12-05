#include "Lote10Stock.h"
#include "InventoryLedger.h"

int32 Lote10StockAfterDelivery(int32 Delivered)
{
	FInventoryLedger Ledger;
	Ledger.Add(Delivered);
	return Ledger.Total();
}
