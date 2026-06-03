type GoogleDocsRgbColor = {
  red?: number;
  green?: number;
  blue?: number;
};

type GoogleDocsTextStyle = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  fontSize?: {
    magnitude?: number;
    unit?: string;
  };
  foregroundColor?: {
    color?: {
      rgbColor?: GoogleDocsRgbColor;
    };
  };
  weightedFontFamily?: {
    fontFamily?: string;
  };
};

type GoogleDocsParagraphStyle = {
  namedStyleType?: string;
  alignment?: string;
};

type GoogleDocsTextRun = {
  content?: string;
  textStyle?: GoogleDocsTextStyle;
};

type GoogleDocsParagraphElement = {
  textRun?: GoogleDocsTextRun;
  inlineObjectElement?: unknown;
  horizontalRule?: unknown;
};

type GoogleDocsParagraph = {
  elements?: GoogleDocsParagraphElement[];
  paragraphStyle?: GoogleDocsParagraphStyle;
  bullet?: unknown;
};

type GoogleDocsTableCell = {
  content?: GoogleDocsStructuralElement[];
};

type GoogleDocsTableRow = {
  tableCells?: GoogleDocsTableCell[];
};

type GoogleDocsTable = {
  tableRows?: GoogleDocsTableRow[];
};

type GoogleDocsStructuralElement = {
  paragraph?: GoogleDocsParagraph;
  table?: GoogleDocsTable;
  sectionBreak?: unknown;
};

type GoogleDocsBody = {
  content?: GoogleDocsStructuralElement[];
};

type GoogleDocsTab = {
  tabId?: string;
  title?: string;
  childTabs?: GoogleDocsTab[];
  body?: GoogleDocsBody;
  documentTab?: {
    body?: GoogleDocsBody;
  };
};

export type GoogleDocsDocument = {
  title?: string;
  body?: GoogleDocsBody;
  tabs?: GoogleDocsTab[];
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rgbToCss(color?: GoogleDocsRgbColor) {
  if (!color) {
    return null;
  }

  const red = Math.round((color.red ?? 0) * 255);
  const green = Math.round((color.green ?? 0) * 255);
  const blue = Math.round((color.blue ?? 0) * 255);

  return `rgb(${red}, ${green}, ${blue})`;
}

function styleAttribute(styles: string[]) {
  const filtered = styles.filter(Boolean);

  return filtered.length ? ` style="${escapeHtml(filtered.join("; "))}"` : "";
}

function renderTextRun(run: GoogleDocsTextRun) {
  const text = (run.content ?? "").replace(/\n$/, "");

  if (!text) {
    return "";
  }

  const style = run.textStyle ?? {};
  const css: string[] = [];
  const color = rgbToCss(style.foregroundColor?.color?.rgbColor);

  if (color) {
    css.push(`color: ${color}`);
  }

  if (style.fontSize?.magnitude) {
    css.push(`font-size: ${style.fontSize.magnitude}${style.fontSize.unit === "PT" ? "pt" : ""}`);
  }

  if (style.weightedFontFamily?.fontFamily) {
    css.push(`font-family: ${style.weightedFontFamily.fontFamily}`);
  }

  let html = escapeHtml(text);

  if (style.bold) {
    html = `<strong>${html}</strong>`;
  }

  if (style.italic) {
    html = `<em>${html}</em>`;
  }

  if (style.underline) {
    html = `<u>${html}</u>`;
  }

  return css.length ? `<span${styleAttribute(css)}>${html}</span>` : html;
}

function paragraphText(paragraph: GoogleDocsParagraph) {
  return (paragraph.elements ?? [])
    .map((element) => element.textRun?.content ?? "")
    .join("")
    .trim();
}

function paragraphTag(paragraph: GoogleDocsParagraph) {
  const namedStyle = paragraph.paragraphStyle?.namedStyleType;

  if (namedStyle === "HEADING_1" || namedStyle === "TITLE") {
    return "h1";
  }

  if (namedStyle === "HEADING_2") {
    return "h2";
  }

  if (namedStyle === "HEADING_3") {
    return "h3";
  }

  return "p";
}

function alignmentCss(alignment?: string) {
  if (!alignment || alignment === "START") {
    return null;
  }

  return `text-align: ${alignment.toLowerCase()}`;
}

function renderParagraph(paragraph: GoogleDocsParagraph) {
  const text = paragraphText(paragraph);

  if (!text && !paragraph.elements?.some((element) => element.horizontalRule)) {
    return "<p><br></p>";
  }

  if ((paragraph.elements ?? []).some((element) => element.horizontalRule)) {
    return "<hr>";
  }

  if (/[│├└─]/.test(text)) {
    return `<pre class="archive-doc-tree">${escapeHtml(text)}</pre>`;
  }

  const children = (paragraph.elements ?? [])
    .map((element) => {
      if (element.textRun) {
        return renderTextRun(element.textRun);
      }

      if (element.inlineObjectElement) {
        return '<span class="archive-inline-object" aria-label="Google Docs inline object"></span>';
      }

      return "";
    })
    .join("");
  const css = [alignmentCss(paragraph.paragraphStyle?.alignment)].filter(
    Boolean,
  ) as string[];

  if (paragraph.bullet) {
    return `<ul><li${styleAttribute(css)}>${children}</li></ul>`;
  }

  const tag = paragraphTag(paragraph);
  return `<${tag}${styleAttribute(css)}>${children || "<br>"}</${tag}>`;
}

function renderTable(table: GoogleDocsTable): string {
  const rows = table.tableRows ?? [];

  return `<table class="archive-doc-table"><tbody>${rows
    .map(
      (row) =>
        `<tr>${(row.tableCells ?? [])
          .map((cell) => `<td>${renderBody({ content: cell.content ?? [] })}</td>`)
          .join("")}</tr>`,
    )
    .join("")}</tbody></table>`;
}

function renderStructuralElement(element: GoogleDocsStructuralElement): string {
  if (element.paragraph) {
    return renderParagraph(element.paragraph);
  }

  if (element.table) {
    return renderTable(element.table);
  }

  return "";
}

function renderBody(body?: GoogleDocsBody): string {
  return (body?.content ?? [])
    .map(renderStructuralElement)
    .filter(Boolean)
    .join("\n");
}

function tabBody(tab: GoogleDocsTab) {
  return tab.documentTab?.body ?? tab.body;
}

function renderTab(tab: GoogleDocsTab, index: number, nestingLevel = 0): string[] {
  const title = tab.title?.trim() || `문서 탭 ${index + 1}`;
  const tag = nestingLevel > 0 ? "h2" : "h1";
  const rendered = [
    `<${tag}>${escapeHtml(title)}</${tag}>`,
    renderBody(tabBody(tab)),
  ].filter(Boolean);
  const childTabs = (tab.childTabs ?? []).flatMap((child, childIndex) =>
    renderTab(child, childIndex, nestingLevel + 1),
  );

  return [...rendered, ...childTabs];
}

export function renderGoogleDocsDocumentToHtml(
  document: GoogleDocsDocument,
): string {
  const tabs = document.tabs ?? [];

  if (tabs.length) {
    return tabs
      .flatMap((tab, index) => renderTab(tab, index))
      .join("\n\n__________\n\n")
      .trim();
  }

  return [
    document.title ? `<h1>${escapeHtml(document.title)}</h1>` : "",
    renderBody(document.body),
  ]
    .filter(Boolean)
    .join("\n")
    .trim();
}
