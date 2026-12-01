import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { NAMES, type PluginName } from "./catalog";

export type PluginOption = {
  name: string;
  type: string;
  default?: string;
  description: string;
};

// cwd is the site under pnpm, the root when next runs directly.
const ROOT = fs.existsSync("packages") ? "." : "..";
const file = (name: PluginName) =>
  path.resolve(ROOT, `packages/torph/src/plugins/${name}/index.ts`);

// Read from the package, so the source on the page is the source that ships.
export function readSource(name: PluginName): string {
  return fs
    .readFileSync(file(name), "utf8")
    .replace('"../../lib/text-morph/plugin"', '"torph"');
}

let program: ts.Program | undefined;

/** Each option of `name()`, from its parameter's type: the doc comment, the declared type and the destructured default. */
export function readOptions(name: PluginName): PluginOption[] {
  program ??= ts.createProgram(NAMES.map(file), {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file(name));
  const fn = source?.statements.find(
    (s): s is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(s) && s.name?.text === name,
  );
  const param = fn?.parameters[0];
  if (!param) return [];

  const defaults = new Map<string, string>();
  if (ts.isObjectBindingPattern(param.name)) {
    for (const element of param.name.elements) {
      // A named constant is too long for a table; the description says what it holds.
      if (element.initializer && !ts.isIdentifier(element.initializer)) {
        const key = element.propertyName ?? element.name;
        defaults.set(key.getText(), element.initializer.getText());
      }
    }
  }

  const type = checker.getNonNullableType(checker.getTypeAtLocation(param));
  return checker.getPropertiesOfType(type).map((property) => {
    // A `Pick`ed property has no `valueDeclaration`, only the original in `declarations`.
    const declaration = property.declarations?.[0];
    const node =
      declaration && ts.isPropertySignature(declaration)
        ? declaration.type
        : undefined;
    return {
      name: property.name,
      type: node ? typeText(node, checker) : "",
      default: defaults.get(property.name),
      description: ts.displayPartsToString(
        property.getDocumentationComment(checker),
      ),
    };
  });
}

// An alias such as odometer's `Trend` means nothing on the page, so show what it stands for.
function typeText(node: ts.TypeNode, checker: ts.TypeChecker): string {
  if (ts.isTypeReferenceNode(node) && !node.typeArguments) {
    const alias = checker
      .getSymbolAtLocation(node.typeName)
      ?.declarations?.find(ts.isTypeAliasDeclaration);
    if (alias) return alias.type.getText();
  }
  return node.getText();
}
