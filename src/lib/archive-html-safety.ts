const allowedTags = new Set([
  "a",
  "br",
  "code",
  "div",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "img",
  "li",
  "ol",
  "p",
  "pre",
  "s",
  "section",
  "span",
  "strong",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
]);

const voidTags = new Set(["br", "hr", "img"]);

const blockedElementPattern =
  /<\s*(script|style|iframe|object|embed|link|meta|base|form|input|button|textarea|select|option|svg|math|video|audio|source|canvas)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const blockedSelfClosingPattern =
  /<\s*(script|style|iframe|object|embed|link|meta|base|form|input|button|textarea|select|option|svg|math|video|audio|source|canvas)\b[^>]*\/?\s*>/gi;
const tagPattern = /<\/?\s*([a-z][a-z0-9:-]*)([^<>]*)>/gi;
const attributePattern =
  /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'`=<>]+)))?/g;

const allowedStyleProperties = new Set([
  "background-color",
  "border",
  "border-bottom",
  "border-collapse",
  "border-left",
  "border-right",
  "border-top",
  "color",
  "direction",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "height",
  "line-height",
  "margin-bottom",
  "margin-left",
  "margin-right",
  "margin-top",
  "padding-bottom",
  "padding-left",
  "padding-right",
  "padding-top",
  "text-align",
  "text-decoration",
  "text-indent",
  "vertical-align",
  "white-space",
  "width",
]);

function escapeAttribute(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function safeUrl(value: string, options: { allowImages?: boolean } = {}) {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("#")) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);

    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.toString();
    }

    if (
      options.allowImages &&
      url.protocol === "data:" &&
      /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(trimmed)
    ) {
      return trimmed;
    }
  } catch {
    if (/^(\/(?!\/)|\.{0,2}\/)[^\s<>"]+$/.test(trimmed)) {
      return trimmed;
    }

    if (/^[\w.-]+@[\w.-]+\.[a-z]{2,}$/i.test(trimmed)) {
      return `mailto:${trimmed}`;
    }
  }

  if (/^mailto:[^\s<>"]+$/i.test(trimmed)) {
    return trimmed;
  }

  return null;
}

function sanitizeStyle(value: string) {
  const declarations = value
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);
  const safeDeclarations: string[] = [];

  for (const declaration of declarations) {
    const separator = declaration.indexOf(":");

    if (separator < 1) {
      continue;
    }

    const property = declaration.slice(0, separator).trim().toLowerCase();
    const rawValue = declaration.slice(separator + 1).trim();

    if (
      !allowedStyleProperties.has(property) ||
      rawValue.length > 180 ||
      /(?:expression|javascript:|vbscript:|data:|url\s*\(|@import|<|>)/i.test(rawValue)
    ) {
      continue;
    }

    safeDeclarations.push(`${property}: ${rawValue}`);
  }

  return safeDeclarations.join("; ");
}

function sanitizeClass(value: string) {
  return value
    .split(/\s+/g)
    .map((className) => className.trim())
    .filter((className) => /^[a-z0-9_-]{1,72}$/i.test(className))
    .join(" ");
}

function sanitizeAttribute(tagName: string, name: string, value: string | undefined) {
  const attributeName = name.toLowerCase();
  const rawValue = value ?? "";

  if (attributeName.startsWith("on")) {
    return null;
  }

  if (attributeName === "class") {
    const safeClass = sanitizeClass(rawValue);
    return safeClass ? `class="${escapeAttribute(safeClass)}"` : null;
  }

  if (attributeName === "style") {
    const safeStyle = sanitizeStyle(rawValue);
    return safeStyle ? `style="${escapeAttribute(safeStyle)}"` : null;
  }

  if (attributeName === "title" || attributeName === "alt") {
    return `${attributeName}="${escapeAttribute(rawValue.slice(0, 240))}"`;
  }

  if (attributeName === "data-tab-id" && tagName === "section") {
    const safeValue = rawValue.replace(/[^\w:-]/g, "").slice(0, 80);
    return safeValue ? `data-tab-id="${escapeAttribute(safeValue)}"` : null;
  }

  if (attributeName === "href" && tagName === "a") {
    const href = safeUrl(rawValue);
    return href ? `href="${escapeAttribute(href)}"` : null;
  }

  if (attributeName === "target" && tagName === "a") {
    return rawValue === "_blank" ? 'target="_blank"' : null;
  }

  if (attributeName === "rel" && tagName === "a") {
    return 'rel="noopener noreferrer"';
  }

  if (attributeName === "src" && tagName === "img") {
    const src = safeUrl(rawValue, { allowImages: true });
    return src ? `src="${escapeAttribute(src)}"` : null;
  }

  if (
    ["width", "height", "colspan", "rowspan"].includes(attributeName) &&
    ["img", "td", "th"].includes(tagName)
  ) {
    const numeric = Number.parseInt(rawValue, 10);
    return Number.isFinite(numeric) && numeric > 0 && numeric <= 2000
      ? `${attributeName}="${numeric}"`
      : null;
  }

  return null;
}

function sanitizeAttributes(tagName: string, attributes: string) {
  const sanitized: string[] = [];

  for (const match of attributes.matchAll(attributePattern)) {
    const [, name, , doubleQuoted, singleQuoted, unquoted] = match;
    const value = doubleQuoted ?? singleQuoted ?? unquoted ?? "";
    const sanitizedAttribute = sanitizeAttribute(tagName, name, value);

    if (sanitizedAttribute) {
      sanitized.push(sanitizedAttribute);
    }
  }

  if (tagName === "a" && sanitized.some((attribute) => attribute.startsWith("href="))) {
    sanitized.push('rel="noopener noreferrer"');
  }

  return sanitized.length ? ` ${[...new Set(sanitized)].join(" ")}` : "";
}

export function sanitizeArchiveHtml(input: string) {
  return input
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(blockedElementPattern, "")
    .replace(blockedSelfClosingPattern, "")
    .replace(tagPattern, (rawTag, rawTagName: string, rawAttributes: string) => {
      const tagName = rawTagName.toLowerCase();

      if (!allowedTags.has(tagName)) {
        return "";
      }

      if (rawTag.startsWith("</")) {
        return voidTags.has(tagName) ? "" : `</${tagName}>`;
      }

      const attributes = sanitizeAttributes(tagName, rawAttributes ?? "");
      return voidTags.has(tagName)
        ? `<${tagName}${attributes}>`
        : `<${tagName}${attributes}>`;
    })
    .trim();
}
