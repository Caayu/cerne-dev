#pragma once

#include "CoreMinimal.h"

/** Exportada: outro módulo carregado como DLL separada consegue linkar contra os membros. */
class LOTE10INVENTORY_API FInventoryLedger
{
public:
	void Add(int32 Count);
	int32 Total() const { return Sum; }

private:
	int32 Sum = 0;
};

/** De propósito sem macro de exportação: declarada para quem inclui o header, mas o símbolo fica dentro da DLL. */
int32 InventoryInternalLimit();
