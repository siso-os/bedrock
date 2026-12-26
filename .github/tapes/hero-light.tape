# VHS light hero demo for siso-os/bedrock (100% real local commands, zero runtime deps)
Output hero-light.mp4

Set Shell "bash"
Set FontSize 20
Set Width 1200
Set Height 680
Set Framerate 30
Set Padding 24
Set TypingSpeed 26ms
Set Theme "Catppuccin Latte"

Hide
Type "export TZ=UTC PS1='$ ' && clear"
Enter
Sleep 600ms
Show

Sleep 300ms
Type "# 1. Unified 7-dimension Bedrock scorecard (zero config, zero runtime deps)"
Enter
Sleep 250ms
Type "node ship/bin/bedrock-bench.ts . --fast"
Enter
Sleep 4.5s

Type "# 2. Strict 6-folder layer DAG, license, privacy & site-facts guard"
Enter
Sleep 250ms
Type "python3 ship/bin/check-repo.py"
Enter
Sleep 1.8s

Type "# 3. Layer-0 runtime parts (parts/) & verified SCARS.json guards"
Enter
Sleep 250ms
Type "node ship/bin/bedrock.ts parts"
Enter
Sleep 2.5s
