# Herkunft der Assets

| Datei | Quelle | Lizenz | SHA-256 |
|---|---|---|---|
| `NotoSans-Regular.ttf` | Teilmenge (97 452 Byte) von https://github.com/notofonts/notofonts.github.io/raw/main/fonts/NotoSans/unhinted/ttf/NotoSans-Regular.ttf (Noto Sans v2.015, statisch, unhinted; Original-SHA-256 `f3961a9cde016d41a4879aecda1474d3a36d6bf54fa0e4643de029cc2248b0e8`) | SIL Open Font License 1.1 → `LICENSE-NotoSans-OFL.txt` | `fa965a938abdc02d368f497ab21ce7626531190497ca06763613371c5b827f54` |
| `NotoSans-Bold.ttf` | Teilmenge (97 732 Byte) von https://github.com/notofonts/notofonts.github.io/raw/main/fonts/NotoSans/unhinted/ttf/NotoSans-Bold.ttf (Original-SHA-256 `87cb2d84472a7d66da659ee47b6cdb9552326e8c128245231f191b6ac72529d9`) | SIL Open Font License 1.1 → `LICENSE-NotoSans-OFL.txt` | `a491b8d3937702aeb5b9e8ddda1f6a76186250c6b0ff10408d974712de69609c` |
| `sRGB-v2-magic.icc` | https://github.com/saucecontrol/Compact-ICC-Profiles, Commit `bdd84663061bc4ae95ca70decff54f581e27f702`, `profiles/sRGB-v2-magic.icc` (sRGB IEC 61966-2.1, ICC v2, 736 Byte) | CC0 1.0 → `LICENSE-sRGB-v2-magic-CC0.txt` | `af4efe28f6d311799865f325ba39184a2e978b113ca74124d60af7de22b105f4` |

Hinweise:
- Die Fonts sind vorab auf den Zeichenvorrat aus `lib/einvoice/charset.ts` reduziert (Latin inkl.
  Extended-A/-B und Extended Additional, typografische Zeichen, €; 816 Zeichen je Schnitt).
  Erzeugt mit `scripts/einvoice/subset-fonts.ts` und `subset-font` 2.10.0 (HarfBuzz). Die OFL erlaubt
  geänderte Fassungen; Noto Sans hat keinen „Reserved Font Name“. Beim Einbetten ins PDF reduziert
  fontkit zusätzlich auf die tatsächlich verwendeten Glyphen (`embedFont(..., { subset: true })`).
- Wer den Zeichenvorrat ändert, muss die Fonts neu erzeugen und die Prüfsummen hier anpassen.
  Ein Test (`scripts/einvoice/core.test.ts`) stellt sicher, dass jeder Codepunkt des Zeichenvorrats
  in beiden Schnitten eine Glyphe hat.
- Das offizielle `sRGB2014.icc` des ICC war beim Abruf am 05.12.2026 nicht automatisiert
  ladbar (color.org lieferte HTML statt der Datei); daher das CC0-Profil.
