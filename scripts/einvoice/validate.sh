#!/usr/bin/env bash
# Prüft alle erzeugten Dateien unter out/einvoice/<option>/ mit den offiziellen Werkzeugen.
# Erwartet die Werkzeuge in $TOOLS (siehe fetch-tools.sh). Schreibt Rohberichte nach
# out/einvoice/reports/<option>/ und bricht NICHT beim ersten Fehler ab – die Bewertung
# übernimmt summarize.mjs.
#
#   TOOLS=/pfad/zu/tools scripts/einvoice/validate.sh a b
set -uo pipefail

: "${TOOLS:?TOOLS muss auf das Werkzeugverzeichnis zeigen}"
JAVA="${JAVA:-java}"
ROOT="$(pwd)"
OPTIONS=("$@")
[ ${#OPTIONS[@]} -eq 0 ] && OPTIONS=(a b)

CEN_XSLT="$TOOLS/cen/xslt/EN16931-CII-validation.xslt"
CEN_XSD="$TOOLS/cen-xsd/CrossIndustryInvoice_100pD16B.xsd"
FX_XSD="$TOOLS/facturx-xsd/schema/ZF_250/EN16931/FACTUR-X_EN16931.xsd"
SAXON_CP="$TOOLS/saxon.jar:$TOOLS/xmlresolver.jar"

for opt in "${OPTIONS[@]}"; do
  IN="$ROOT/out/einvoice/$opt"
  OUT="$ROOT/out/einvoice/reports/$opt"
  [ -d "$IN" ] || { echo "überspringe $opt (kein Verzeichnis $IN)"; continue; }
  mkdir -p "$OUT"/{kosit,schematron,xsd,verapdf,mustang}

  # 1) KoSIT-Validator + XRechnung-Konfiguration auf XRechnung-CII
  shopt -s nullglob
  xr=("$IN"/*.xrechnung-cii.xml)
  if [ ${#xr[@]} -gt 0 ]; then
    "$JAVA" -jar "$TOOLS/kosit.jar" -s "$TOOLS/xr/scenarios.xml" -r "$TOOLS/xr" \
      -o "$OUT/kosit" -h "${xr[@]}" > "$OUT/kosit/stdout.txt" 2>&1
    echo "kosit exit=$?" >> "$OUT/kosit/stdout.txt"
  fi

  # 2) CEN-EN16931-Schematron (CII) und 3) XSD auf factur-x.xml
  for f in "$IN"/*.factur-x.xml; do
    n="$(basename "$f" .factur-x.xml)"
    "$JAVA" -cp "$SAXON_CP" net.sf.saxon.Transform -s:"$f" -xsl:"$CEN_XSLT" \
      -o:"$OUT/schematron/$n.svrl.xml" > "$OUT/schematron/$n.log" 2>&1
    "$JAVA" "$ROOT/scripts/einvoice/XsdValidate.java" "$CEN_XSD" "$f" > "$OUT/xsd/$n.cen-d16b.txt" 2>&1
    "$JAVA" "$ROOT/scripts/einvoice/XsdValidate.java" "$FX_XSD" "$f" > "$OUT/xsd/$n.facturx-en16931.txt" 2>&1
  done

  # 4) veraPDF (PDF/A-3b) und 5) Mustang (ZUGFeRD gesamt) auf die PDFs
  for f in "$IN"/*.pdf; do
    n="$(basename "$f" .pdf)"
    "$TOOLS/verapdf/verapdf" --flavour 3b --format xml "$f" > "$OUT/verapdf/$n.xml" 2> "$OUT/verapdf/$n.log"
    ( cd "$OUT/mustang" && "$JAVA" -jar "$TOOLS/mustang.jar" --disable-file-logging --no-notices \
        --action validate --source "$f" > "$n.xml" 2> "$n.log" )
  done
done

node "$ROOT/scripts/einvoice/summarize.mjs" "${OPTIONS[@]}"
