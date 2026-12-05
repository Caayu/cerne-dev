using UnrealBuildTool;
using System.Collections.Generic;

public class CerneLote10Target : TargetRules
{
	public CerneLote10Target(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("Lote10Game");
	}
}
