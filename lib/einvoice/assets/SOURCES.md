# Herkunft der Assets

| Datei | Quelle | Lizenz | SHA-256 |
|---|---|---|---|
| `NotoSans-Regular.ttf` | https://github.com/notofonts/notofonts.github.io/raw/main/fonts/NotoSans/unhinted/ttf/NotoSans-Regular.ttf (Noto Sans v2.015, statisch, unhinted) | SIL Open Font License 1.1 → `LICENSE-NotoSans-OFL.txt` | `f3961a9cde016d41a4879aecda1474d3a36d6bf54fa0e4643de029cc2248b0e8` |
| `NotoSans-Bold.ttf` | https://github.com/notofonts/notofonts.github.io/raw/main/fonts/NotoSans/unhinted/ttf/NotoSans-Bold.ttf | SIL Open Font License 1.1 → `LICENSE-NotoSans-OFL.txt` | `87cb2d84472a7d66da659ee47b6cdb9552326e8c128245231f191b6ac72529d9` |
| `sRGB-v2-magic.icc` | https://github.com/saucecontrol/Compact-ICC-Profiles, Commit `bdd84663061bc4ae95ca70decff54f581e27f702`, `profiles/sRGB-v2-magic.icc` (sRGB IEC 61966-2.1, ICC v2, 736 Byte) | CC0 1.0 → `LICENSE-sRGB-v2-magic-CC0.txt` | `af4efe28f6d311799865f325ba39184a2e978b113ca74124d60af7de22b105f4` |

Hinweise:
- Die Fonts liegen vollständig vor (je ca. 430 KB). Beim Einbetten ins PDF wird per fontkit
  auf die tatsächlich verwendeten Glyphen reduziert (`embedFont(..., { subset: true })`).
  Offener Punkt für V1: Vor-Subsetting der Asset-Dateien auf Latin-1/Latin Extended-A
  (z. B. mit `pyftsubset`), um den Download im Browser auf ca. 40–60 KB je Schnitt zu senken.
- Das offizielle `sRGB2014.icc` des ICC war beim Abruf am 05.12.2026 nicht automatisiert
  ladbar (color.org lieferte HTML statt der Datei); daher das CC0-Profil.
