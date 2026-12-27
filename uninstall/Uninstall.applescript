-- The Mac uninstaller. build/uninstaller.js turns it into an app and puts
-- uninstall.sh inside.
on run
	set isGerman to (user locale of (get system info)) starts with "de"
	set noteText to do shell script "cat \"$HOME/Library/Application Support/Pixpaw/install.txt\" 2>/dev/null || true"
	if noteText contains "lang=de" then set isGerman to true
	if noteText contains "lang=en" then set isGerman to false
	set isOurs to noteText contains "ollama=ours"
	if isGerman then
		set question1 to "Pixpaw vollständig löschen?" & return & return & "Gelöscht werden die App, Stimmen, Spracherkennung, Einstellungen, Notizen, alles Gemerkte, Screenshots von Pixpaw und die von Pixpaw geladenen KI-Modelle. Das lässt sich nicht rückgängig machen."
		set {cancelLabel, deleteLabel} to {"Abbrechen", "Löschen"}
		set question2 to "Auch Ollama selbst und alle seine Modelle löschen?"
		set {keepLabel, alsoLabel} to {"Ollama behalten", "Auch Ollama löschen"}
		set {h1, h2} to {"Ollama wurde von Pixpaw installiert.", "Behalte es, wenn du Ollama auch für etwas anderes benutzt."}
		set {doneText, failText} to {"Pixpaw ist vollständig gelöscht. Danke, dass dein Tier bei dir wohnen durfte!", "Pixpaw ist gelöscht. Das hier ließ sich nicht entfernen, zieh es bitte selbst in den Papierkorb:"}
	else
		set question1 to "Remove Pixpaw completely?" & return & return & "This deletes the app, voices, speech recognition, settings, notes, everything it remembers, Pixpaw's screenshots and the AI models Pixpaw downloaded. This cannot be undone."
		set {cancelLabel, deleteLabel} to {"Cancel", "Delete"}
		set question2 to "Also remove Ollama itself and all its models?"
		set {keepLabel, alsoLabel} to {"Keep Ollama", "Remove Ollama too"}
		set {h1, h2} to {"Ollama was installed by Pixpaw.", "Keep it if you use Ollama for anything else."}
		set {doneText, failText} to {"Pixpaw is completely removed. Thank you for giving your pet a home!", "Pixpaw is removed. These could not be deleted, please move them to the Trash yourself:"}
	end if
	activate
	if button returned of (display dialog question1 buttons {cancelLabel, deleteLabel} default button cancelLabel with title "Pixpaw" with icon caution) is cancelLabel then return
	if isOurs then
		set hintText to h1
		set defaultLabel to alsoLabel
	else
		set hintText to h2
		set defaultLabel to keepLabel
	end if
	set optText to " --pictures"
	if button returned of (display dialog question2 & return & return & hintText buttons {keepLabel, alsoLabel} default button defaultLabel with title "Pixpaw") is alsoLabel then set optText to optText & " --ollama"
	set scriptPath to POSIX path of (path to resource "uninstall.sh")
	set tmpPath to do shell script "t=$(mktemp -d) && cp " & quoted form of scriptPath & " \"$t/u.sh\" && echo \"$t/u.sh\""
	set leftOver to do shell script "/bin/bash " & quoted form of tmpPath & optText
	if leftOver is "" then
		display dialog doneText buttons {"OK"} default button 1 with title "Pixpaw"
	else
		display dialog failText & return & return & leftOver buttons {"OK"} default button 1 with title "Pixpaw" with icon caution
	end if
end run
