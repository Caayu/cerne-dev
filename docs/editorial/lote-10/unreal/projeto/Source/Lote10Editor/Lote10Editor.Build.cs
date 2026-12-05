using UnrealBuildTool;

public class Lote10Editor : ModuleRules
{
	public Lote10Editor(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		// UnrealEd: ferramentas do editor (criar e compilar Blueprints, transações, factories). Só existe em targets de editor.
		PrivateDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "UnrealEd", "BlueprintGraph", "Lote10Game" });
	}
}
