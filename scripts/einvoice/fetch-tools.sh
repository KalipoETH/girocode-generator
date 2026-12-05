#!/usr/bin/env bash
# Lädt die Validierungswerkzeuge in festen Versionen und prüft SHA-256.
# Java (>= 17) muss im PATH sein.   TOOLS=/pfad scripts/einvoice/fetch-tools.sh
set -euo pipefail
: "${TOOLS:?TOOLS muss gesetzt sein}"
mkdir -p "$TOOLS"
cd "$TOOLS"

KOSIT_VERSION=1.6.3
XR_CONFIG_TAG=v2026-08-31
XR_CONFIG_FILE=xrechnung-3.0.2-validator-configuration-2026-08-31.zip
CEN_TAG=validation-1.3.17
MUSTANG_VERSION=2.26.0
VERAPDF_VERSION=1.30.4
SAXON_VERSION=12.5
XMLRESOLVER_VERSION=5.2.2

fetch() { # <datei> <url> <sha256>
  if [ ! -f "$1" ] || ! echo "$3  $1" | sha256sum -c --quiet - 2>/dev/null; then
    curl -sSLf --retry 3 -o "$1" "$2"
  fi
  echo "$3  $1" | sha256sum -c -
}

fetch kosit.jar "https://github.com/itplr-kosit/validator/releases/download/v${KOSIT_VERSION}/validator-${KOSIT_VERSION}-standalone.jar" \
  799e64befca97d4080e03608c80b85dd5a5ecc5f4ae4f35d1116ec2855b9a7c9
fetch xr-config.zip "https://github.com/itplr-kosit/validator-configuration-xrechnung/releases/download/${XR_CONFIG_TAG}/${XR_CONFIG_FILE}" \
  2530cd107c414511c5d0462ec10f886910395abfca820db82e83d70bf01221a8
fetch cen-cii.zip "https://github.com/ConnectingEurope/eInvoicing-EN16931/releases/download/${CEN_TAG}/en16931-cii-1.3.17.zip" \
  e5f3235824b6b38454b1d54cf3f14e01efb5b33971fbefc4e64997d0ef619e89
fetch mustang.jar "https://github.com/ZUGFeRD/mustangproject/releases/download/core-${MUSTANG_VERSION}/Mustang-CLI-${MUSTANG_VERSION}.jar" \
  42d7868cb68264874a7b8cab4c3587b03b23ccc7cd72373da917f66758bb9736
fetch verapdf-installer.zip "https://software.verapdf.org/releases/1.30/verapdf-greenfield-${VERAPDF_VERSION}-installer.zip" \
  04415ef3f149526a3048b9889723e81320ddf013bd891bcc7f0f297f3eadcc23
fetch saxon.jar "https://repo1.maven.org/maven2/net/sf/saxon/Saxon-HE/${SAXON_VERSION}/Saxon-HE-${SAXON_VERSION}.jar" \
  98c3a91e6e5aaf9b3e2b37601e04b214a6e67098493cdd8232fcb705fddcb674
fetch xmlresolver.jar "https://repo1.maven.org/maven2/org/xmlresolver/xmlresolver/${XMLRESOLVER_VERSION}/xmlresolver-${XMLRESOLVER_VERSION}.jar" \
  efc92bd7ed32b3e57095e0b3e872051ccfbbdcc980831ef33e89e38161a85222

# CEN: CII-D16B-XSD (uncoupled) aus dem Tag der Schematron-Version
mkdir -p cen-xsd
CEN_RAW="https://raw.githubusercontent.com/ConnectingEurope/eInvoicing-EN16931/${CEN_TAG}/cii/schema/D16B%20SCRDM%20(Subset)/uncoupled%20clm/CII/uncefact/data/standard"
for x in CrossIndustryInvoice_100pD16B CrossIndustryInvoice_QualifiedDataType_100pD16B \
         CrossIndustryInvoice_ReusableAggregateBusinessInformationEntity_100pD16B \
         CrossIndustryInvoice_UnqualifiedDataType_100pD16B; do
  [ -f "cen-xsd/$x.xsd" ] || curl -sSLf --retry 3 -o "cen-xsd/$x.xsd" "$CEN_RAW/$x.xsd"
done

rm -rf cen xr facturx-xsd
unzip -qo cen-cii.zip -d cen
unzip -qo xr-config.zip -d xr
# ZUGFeRD 2.5 (= Factur-X 1.09) EN16931-XSD (FeRD), wie von Mustang ausgeliefert
unzip -qo mustang.jar 'schema/ZF_250/EN16931/*' -d facturx-xsd

if [ ! -x verapdf/verapdf ]; then
  rm -rf vp-inst && mkdir vp-inst && unzip -qo verapdf-installer.zip -d vp-inst
  cat > auto-install.xml <<EOF
<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<AutomatedInstallation langpack="eng">
  <com.izforge.izpack.panels.htmlhello.HTMLHelloPanel id="welcome"/>
  <com.izforge.izpack.panels.target.TargetPanel id="install_dir"><installpath>$TOOLS/verapdf</installpath></com.izforge.izpack.panels.target.TargetPanel>
  <com.izforge.izpack.panels.packs.PacksPanel id="sdk_pack_select">
    <pack index="0" name="veraPDF GUI" selected="true"/>
    <pack index="1" name="veraPDF Batch files" selected="true"/>
    <pack index="2" name="veraPDF Validation model" selected="false"/>
    <pack index="3" name="veraPDF Documentation" selected="false"/>
    <pack index="4" name="veraPDF Sample Plugins" selected="false"/>
  </com.izforge.izpack.panels.packs.PacksPanel>
  <com.izforge.izpack.panels.install.InstallPanel id="install"/>
  <com.izforge.izpack.panels.finish.FinishPanel id="finish"/>
</AutomatedInstallation>
EOF
  java -jar "vp-inst/verapdf-greenfield-${VERAPDF_VERSION}/verapdf-izpack-installer-${VERAPDF_VERSION}.jar" auto-install.xml
fi
"$TOOLS/verapdf/verapdf" --version | head -1
