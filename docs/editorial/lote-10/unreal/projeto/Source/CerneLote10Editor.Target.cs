using UnrealBuildTool;
using System.Collections.Generic;

public class CerneLote10EditorTarget : TargetRules
{
	public CerneLote10EditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.AddRange(new string[] { "Lote10Game", "Lote10Editor" });
	}
}
