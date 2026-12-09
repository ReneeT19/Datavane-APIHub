-- APIHub deck → native Keynote document (.key)
--
-- Why a script and not a file: a .key document is Apple's iWork package (IWA,
-- snappy-compressed protobuf). It can only be written by Keynote itself, so the
-- conversion has to run on a machine with Keynote installed.
--
--   1. Open this file in Script Editor, or run:
--          osascript scripts/pptx-to-key.applescript
--   2. The first run asks for permission to control Keynote — allow it under
--      System Settings → Privacy & Security → Automation.
--   3. Output: docs/APIHub-Presentation.key (plus a PDF render made by Keynote).
--
-- If Keynote refuses the .pptx entirely, present docs/APIHub-Presentation.pdf or
-- docs/APIHub-Presentation.html instead — both are generated from the same deck.

set docsFolder to "/Users/reneethomsen/Documents/git/Datavane-APIHub/docs/"
set srcFile to docsFolder & "APIHub-Presentation.pptx"
set keyFile to docsFolder & "APIHub-Presentation.key"
set pdfFile to docsFolder & "APIHub-Presentation-keynote.pdf"

-- Keynote will not overwrite an existing export target
do shell script "rm -f " & quoted form of keyFile & " " & quoted form of pdfFile

tell application "Keynote"
	activate
	try
		set theDoc to open (POSIX file srcFile)
	on error errMsg number errNum
		error "Keynote could not open the deck (" & errNum & "): " & errMsg
	end try
	delay 1
	save theDoc in (POSIX file keyFile)
	export theDoc to (POSIX file pdfFile) as PDF
	close theDoc saving no
end tell

return "Wrote " & keyFile
