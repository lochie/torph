const operators: Record<string, string> = {
  "-": "−",
  "*": "∗",
  "\\{": "{",
  "\\}": "}",
  "\\cdot": "⋅",
  "\\times": "×",
  "\\div": "÷",
  "\\pm": "±",
  "\\mp": "∓",
  "\\ne": "≠",
  "\\neq": "≠",
  "\\le": "≤",
  "\\ge": "≥",
  "\\to": "→",
  "\\infty": "∞",
  "\\approx": "≈",
  "\\sum": "∑",
  "\\prod": "∏",
  "\\int": "∫",
  "\\iint": "∬",
  "\\oint": "∮",
  "\\partial": "∂",
  "\\in": "∈",
  "\\dots": "…",
  "\\cdots": "⋯",
  "\\Rightarrow": "⇒",
  "\\rightarrow": "→",
};
const greek = new Map(
  "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega"
    .split(" ")
    .map((name, i) => [name, Array.from("αβγδεζηθικλμνξοπρστυφχψω")[i]!]),
);
function node(tag: string, ...children: (MathMLElement | string)[]) {
  const el = document.createElementNS(
    "http://www.w3.org/1998/Math/MathML",
    tag,
  );
  el.append(...children);
  return el;
}

/** A small, non-expanding LaTeX subset. User input only ever becomes text. */
export function parse(source: string) {
  if (!source.trim() || source.length > 2048)
    throw new RangeError("Expected 1–2048 characters");
  const input =
    source.match(/\\(?:text|mathrm)\{[^{}]*\}|\\[a-zA-Z]+|\\.|[^\s]/gu) ?? [];
  let i = 0,
    depth = 0;
  function expect(s: string) {
    if (input[i++] !== s) throw new SyntaxError("Expected " + s);
  }
  function literal() {
    expect("{");
    const start = i;
    while (i < input.length && input[i] !== "}") i++;
    const value = input.slice(start, i).join("");
    expect("}");
    return value;
  }
  function matrix() {
    const env = literal();
    if (!/^(?:p|b|v)?matrix$/.test(env))
      throw new SyntaxError("Unsupported matrix");
    const table = node("mtable");
    let cols = 0;
    do {
      const row = node("mtr");
      for (;;) {
        row.append(node("mtd", sequence(["&", "\\\\", "\\end"])));
        if (input[i] !== "&") break;
        i++;
      }
      if (cols && cols !== row.childElementCount)
        throw new SyntaxError("Unequal row lengths");
      cols = row.childElementCount;
      table.append(row);
      if (input[i] !== "\\\\") break;
      i++;
    } while (input[i] !== "\\end");
    expect("\\end");
    if (literal() !== env) throw new SyntaxError("Mismatched matrix");
    const pair =
      env === "pmatrix"
        ? "()"
        : env === "bmatrix"
          ? "[]"
          : env === "vmatrix"
            ? "||"
            : "";
    return pair
      ? node("mrow", node("mo", pair[0]!), table, node("mo", pair[1]!))
      : table;
  }
  function atom(): MathMLElement {
    if (++depth > 32) throw new RangeError("Formula nested too deeply");
    const result = read();
    depth--;
    return result;
  }
  function read(): MathMLElement {
    const token = input[i++];
    if (!token || ["}", "^", "_", "&", "\\\\"].includes(token))
      throw new SyntaxError("Missing or unexpected term");
    if (token === "{") {
      const row = sequence(["}"]);
      expect("}");
      return row;
    }
    if (token === "\\begin") return matrix();
    if (token === "\\frac" || token === "\\dfrac" || token === "\\tfrac") {
      const fraction = node("mfrac", atom(), atom());
      if (token !== "\\frac")
        fraction.setAttribute("displaystyle", String(token === "\\dfrac"));
      return fraction;
    }
    if (token === "\\sqrt") {
      if (input[i] !== "[") return node("msqrt", atom());
      i++;
      const degree = sequence(["]"]);
      expect("]");
      return node("mroot", atom(), degree);
    }
    if (
      token === "\\cancel" ||
      token === "\\bcancel" ||
      token === "\\xcancel"
    ) {
      const mark = node("mrow", atom());
      mark.setAttribute("data-cancel", token.slice(1));
      return mark;
    }
    if (token === "\\key") {
      const name = literal();
      const part = atom();
      part.setAttribute("data-key", name);
      return part;
    }
    if (token === "\\left") {
      const left = atom();
      const group = sequence(["\\right"]);
      expect("\\right");
      const right = atom();
      left.removeAttribute("stretchy");
      right.removeAttribute("stretchy");
      return node("mrow", left, group, right);
    }
    if (["\\,", "\\;", "\\quad", "\\!"].includes(token)) {
      const space = node("mspace");
      space.setAttribute(
        "width",
        token === "\\quad" ? "1em" : token === "\\!" ? "0em" : ".2em",
      );
      return space;
    }
    if (token.startsWith("\\text{") || token.startsWith("\\mathrm{"))
      return node("mtext", token.slice(token.indexOf("{") + 1, -1));
    if (/^\\(sin|cos|tan|ln|log|lim|exp|max|min|det)$/.test(token))
      return node("mo", token.slice(1));
    if (Object.hasOwn(operators, token)) return node("mo", operators[token]!);
    if (token.startsWith("\\")) {
      const name = token.slice(1);
      const letter = greek.get(name.toLowerCase());
      if (!letter) throw new SyntaxError("Unsupported command " + token);
      return node(
        "mi",
        name[0] === name[0]?.toUpperCase() ? letter.toUpperCase() : letter,
      );
    }
    if ("()[]|".includes(token)) {
      const fence = node("mo", token);
      fence.setAttribute("stretchy", "false");
      return fence;
    }
    if (/\d/.test(token)) return node("mn", token);
    return node(/\p{L}/u.test(token) ? "mi" : "mo", token);
  }
  function sequence(stop: string[]) {
    const row = node("mrow");
    while (i < input.length && !stop.includes(input[i]!)) {
      const base = atom();
      if (base.localName === "mn") {
        while (i < input.length && /^[0-9.]$/.test(input[i]!))
          base.append(input[i++]!);
      }
      let lower, upper;
      while (input[i] === "_" || input[i] === "^") {
        if (input[i++] === "_") {
          if (lower) throw new SyntaxError("Double subscript");
          lower = atom();
        } else {
          if (upper) throw new SyntaxError("Double superscript");
          upper = atom();
        }
      }
      const limits =
        base.localName === "mo" &&
        ["∑", "∏", "lim", "max", "min"].includes(base.textContent ?? "");
      if (lower && upper)
        row.append(node(limits ? "munderover" : "msubsup", base, lower, upper));
      else if (lower) row.append(node(limits ? "munder" : "msub", base, lower));
      else if (upper) row.append(node(limits ? "mover" : "msup", base, upper));
      else row.append(base);
    }
    return row;
  }
  const math = node("math", sequence([]));
  math.setAttribute("displaystyle", "true");
  return math;
}
