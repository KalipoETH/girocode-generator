// XSD-Prüfung ohne Zusatzwerkzeuge (Java 11+ Single-File-Launch):
//   java scripts/einvoice/XsdValidate.java <schema.xsd> <datei.xml>
// Ausgabe: "VALID" bzw. alle Fehler mit Zeile/Spalte; Exit-Code 0 = gültig, 1 = ungültig.
import java.io.File;
import java.util.ArrayList;
import java.util.List;
import javax.xml.XMLConstants;
import javax.xml.transform.stream.StreamSource;
import javax.xml.validation.SchemaFactory;
import javax.xml.validation.Validator;
import org.xml.sax.ErrorHandler;
import org.xml.sax.SAXParseException;

public class XsdValidate {
  public static void main(String[] args) throws Exception {
    SchemaFactory factory = SchemaFactory.newInstance(XMLConstants.W3C_XML_SCHEMA_NS_URI);
    Validator validator = factory.newSchema(new File(args[0])).newValidator();
    List<String> errors = new ArrayList<>();
    validator.setErrorHandler(new ErrorHandler() {
      public void warning(SAXParseException e) { errors.add("WARNING " + fmt(e)); }
      public void error(SAXParseException e) { errors.add("ERROR " + fmt(e)); }
      public void fatalError(SAXParseException e) { errors.add("FATAL " + fmt(e)); }
    });
    try {
      validator.validate(new StreamSource(new File(args[1])));
    } catch (SAXParseException e) {
      // bereits über den ErrorHandler erfasst
    }
    if (errors.stream().noneMatch(s -> !s.startsWith("WARNING"))) {
      System.out.println("VALID");
      errors.forEach(System.out::println);
      System.exit(0);
    }
    errors.forEach(System.out::println);
    System.exit(1);
  }

  private static String fmt(SAXParseException e) {
    return "line " + e.getLineNumber() + ", col " + e.getColumnNumber() + ": " + e.getMessage();
  }
}
