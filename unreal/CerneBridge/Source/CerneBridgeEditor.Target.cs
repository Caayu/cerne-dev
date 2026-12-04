using UnrealBuildTool;

public class CerneBridgeEditorTarget : TargetRules
{
	public CerneBridgeEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("CerneBridge");
	}
}
