$WshShell = New-Object -ComObject WScript.Shell
$TargetExe = "d:\projects\new-project\.venv\Scripts\pythonw.exe"
$LauncherPy = "d:\projects\new-project\launcher.py"
$IconPath = "d:\projects\new-project\app_icon.ico"
$WorkingDir = "d:\projects\new-project"
$ShortcutName = "HEIC to JPG Converter.lnk"

# Locations: User Desktop, OneDrive Desktop, Start Menu Programs
$Locations = @(
    [Environment]::GetFolderPath("Desktop"),
    "C:\Users\sumit\Desktop",
    [Environment]::GetFolderPath("Programs")
) | Select-Object -Unique

foreach ($loc in $Locations) {
    if (Test-Path $loc) {
        $ShortcutPath = Join-Path $loc $ShortcutName
        $Shortcut = $WshShell.CreateShortcut($ShortcutPath)
        $Shortcut.TargetPath = $TargetExe
        $Shortcut.Arguments = "`"$LauncherPy`""
        $Shortcut.IconLocation = $IconPath
        $Shortcut.WorkingDirectory = $WorkingDir
        $Shortcut.Description = "Convert HEIC images to JPG in exact target MB with high fidelity"
        $Shortcut.Save()
        Write-Host "Created shortcut: $ShortcutPath" -ForegroundColor Green
    }
}
