using UnrealBuildTool;

public class CerneBridgeTarget : TargetRules
{
	public CerneBridgeTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("CerneBridge");
	}
}
