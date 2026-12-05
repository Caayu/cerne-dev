using UnrealBuildTool;

public class Lote10Game : ModuleRules
{
	public Lote10Game(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		// Pública: tipos da Engine aparecem nos headers públicos deste módulo.
		PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine" });
		// Privada: o inventário só é usado dentro dos .cpp.
		PrivateDependencyModuleNames.AddRange(new string[] { "Lote10Inventory" });
	}
}
