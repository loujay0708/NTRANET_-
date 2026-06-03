type GoogleDocsRgbColor = {
  red?: number;
  green?: number;
  blue?: number;
};

type GoogleDocsTextStyle = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  fontSize?: {
    magnitude?: number;
    unit?: string;
  };
  foregroundColor?: {
    color?: {
      rgbColor?: GoogleDocsRgbColor;
    };
  };
  backgroundColor?: {
    color?: {
      rgbColor?: GoogleDocsRgbColor;
    };
  };
  weightedFontFamily?: {
    fontFamily?: string;
  };
  link?: {
    url?: string;
    headingId?: string;
    bookmarkId?: string;
  };
};

type GoogleDocsParagraphStyle = {
  namedStyleType?: string;
  alignment?: string;
  direction?: string;
  indentStart?: GoogleDocsDimension;
  indentEnd?: GoogleDocsDimension;
  indentFirstLine?: GoogleDocsDimension;
  spaceAbove?: GoogleDocsDimension;
  spaceBelow?: GoogleDocsDimension;
  lineSpacing?: number;
};

type GoogleDocsTextRun = {
  content?: string;
  textStyle?: GoogleDocsTextStyle;
};

type GoogleDocsParagraphElement = {
  textRun?: GoogleDocsTextRun;
  inlineObjectElement?: {
    inlineObjectId?: string;
  };
  horizontalRule?: unknown;
};

type GoogleDocsParagraph = {
  elements?: GoogleDocsParagraphElement[];
  paragraphStyle?: GoogleDocsParagraphStyle;
  bullet?: unknown;
};

type GoogleDocsTableCell = {
  content?: GoogleDocsStructuralElement[];
  tableCellStyle?: {
    rowSpan?: number;
    columnSpan?: number;
    backgroundColor?: {
      color?: {
        rgbColor?: GoogleDocsRgbColor;
      };
    };
    paddingTop?: GoogleDocsDimension;
    paddingBottom?: GoogleDocsDimension;
    paddingLeft?: GoogleDocsDimension;
    paddingRight?: GoogleDocsDimension;
    contentAlignment?: string;
  };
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

type GoogleDocsDimension = {
  magnitude?: number;
  unit?: string;
};

type GoogleDocsEmbeddedObject = {
  title?: string;
  description?: string;
  imageProperties?: {
    contentUri?: string;
    sourceUri?: string;
  };
  size?: {
    width?: GoogleDocsDimension;
    height?: GoogleDocsDimension;
  };
};

export type GoogleDocsDocument = {
  title?: string;
  body?: GoogleDocsBody;
  tabs?: GoogleDocsTab[];
  inlineObjects?: Record<
    string,
    {
      inlineObjectProperties?: {
        embeddedObject?: GoogleDocsEmbeddedObject;
      };
    }
  >;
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

function dimensionToCss(dimension?: GoogleDocsDimension) {
  if (!dimension?.magnitude) {
    return null;
  }

  const unit = dimension.unit === "PT" ? "pt" : dimension.unit?.toLowerCase() || "px";

  return `${dimension.magnitude}${unit}`;
}

function styleAttribute(styles: string[]) {
  const filtered = styles.filter(Boolean);

  return filtered.length ? ` style="${escapeHtml(filtered.join("; "))}"` : "";
}

function hrefForLink(link?: GoogleDocsTextStyle["link"]) {
  if (!link) {
    return null;
  }

  if (link.url) {
    return link.url;
  }

  if (link.headingId) {
    return `#${link.headingId}`;
  }

  if (link.bookmarkId) {
    return `#${link.bookmarkId}`;
  }

  return null;
}

function renderTextRun(run: GoogleDocsTextRun) {
  const text = (run.content ?? "").replace(/\n$/, "");

  if (!text) {
    return "";
  }

  const style = run.textStyle ?? {};
  const css: string[] = [];
  const color = rgbToCss(style.foregroundColor?.color?.rgbColor);
  const backgroundColor = rgbToCss(style.backgroundColor?.color?.rgbColor);
  const href = hrefForLink(style.link);

  if (color) {
    css.push(`color: ${color}`);
  }

  if (backgroundColor) {
    css.push(`background-color: ${backgroundColor}`);
  }

  if (style.fontSize?.magnitude) {
    css.push(`font-size: ${dimensionToCss(style.fontSize)}`);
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

  if (style.strikethrough) {
    html = `<s>${html}</s>`;
  }

  if (href) {
    html = `<a href="${escapeHtml(href)}" rel="noopener noreferrer">${html}</a>`;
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

  if (namedStyle === "HEADING_4") {
    return "h4";
  }

  if (namedStyle === "HEADING_5") {
    return "h5";
  }

  if (namedStyle === "HEADING_6") {
    return "h6";
  }

  return "p";
}

function alignmentCss(alignment?: string) {
  if (!alignment || alignment === "START") {
    return null;
  }

  return `text-align: ${alignment.toLowerCase()}`;
}

function paragraphCss(paragraph: GoogleDocsParagraph) {
  const style = paragraph.paragraphStyle ?? {};
  const css = [
    alignmentCss(style.alignment),
    style.direction === "RIGHT_TO_LEFT" ? "direction: rtl" : null,
    style.indentStart ? `margin-left: ${dimensionToCss(style.indentStart)}` : null,
    style.indentEnd ? `margin-right: ${dimensionToCss(style.indentEnd)}` : null,
    style.indentFirstLine ? `text-indent: ${dimensionToCss(style.indentFirstLine)}` : null,
    style.spaceAbove ? `margin-top: ${dimensionToCss(style.spaceAbove)}` : null,
    style.spaceBelow ? `margin-bottom: ${dimensionToCss(style.spaceBelow)}` : null,
    style.lineSpacing ? `line-height: ${style.lineSpacing / 100}` : null,
  ].filter(Boolean) as string[];

  return css;
}

function renderInlineObject(
  element: GoogleDocsParagraphElement,
  document: GoogleDocsDocument,
) {
  const objectId = element.inlineObjectElement?.inlineObjectId;
  const object = objectId
    ? document.inlineObjects?.[objectId]?.inlineObjectProperties?.embeddedObject
    : null;
  const source =
    object?.imageProperties?.contentUri ?? object?.imageProperties?.sourceUri;

  if (!source) {
    return '<span class="archive-inline-object" aria-label="Google Docs inline object"></span>';
  }

  const css = [
    object?.size?.width ? `width: ${dimensionToCss(object.size.width)}` : null,
    object?.size?.height ? `height: ${dimensionToCss(object.size.height)}` : null,
  ].filter(Boolean) as string[];
  const alt = object?.title ?? object?.description ?? "Google Docs inline image";

  return `<img src="${escapeHtml(source)}" alt="${escapeHtml(alt)}" class="archive-inline-image"${styleAttribute(css)}>`;
}

function renderParagraph(
  paragraph: GoogleDocsParagraph,
  document: GoogleDocsDocument,
) {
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
        return renderInlineObject(element, document);
      }

      return "";
    })
    .join("");
  const css = paragraphCss(paragraph);

  if (paragraph.bullet) {
    return `<ul><li${styleAttribute(css)}>${children}</li></ul>`;
  }

  const tag = paragraphTag(paragraph);
  return `<${tag}${styleAttribute(css)}>${children || "<br>"}</${tag}>`;
}

function cellCss(cell: GoogleDocsTableCell) {
  const style = cell.tableCellStyle ?? {};

  return [
    rgbToCss(style.backgroundColor?.color?.rgbColor)
      ? `background-color: ${rgbToCss(style.backgroundColor?.color?.rgbColor)}`
      : null,
    style.paddingTop ? `padding-top: ${dimensionToCss(style.paddingTop)}` : null,
    style.paddingBottom
      ? `padding-bottom: ${dimensionToCss(style.paddingBottom)}`
      : null,
    style.paddingLeft ? `padding-left: ${dimensionToCss(style.paddingLeft)}` : null,
    style.paddingRight ? `padding-right: ${dimensionToCss(style.paddingRight)}` : null,
    style.contentAlignment
      ? `vertical-align: ${style.contentAlignment.toLowerCase()}`
      : null,
  ].filter(Boolean) as string[];
}

function renderTable(table: GoogleDocsTable, document: GoogleDocsDocument): string {
  const rows = table.tableRows ?? [];

  return `<table class="archive-doc-table"><tbody>${rows
    .map(
      (row) =>
        `<tr>${(row.tableCells ?? [])
          .map((cell) => {
            const columnSpan = cell.tableCellStyle?.columnSpan;
            const rowSpan = cell.tableCellStyle?.rowSpan;
            const spanAttributes = [
              columnSpan && columnSpan > 1 ? ` colspan="${columnSpan}"` : "",
              rowSpan && rowSpan > 1 ? ` rowspan="${rowSpan}"` : "",
            ].join("");

            return `<td${spanAttributes}${styleAttribute(cellCss(cell))}>${renderBody(
              { content: cell.content ?? [] },
              document,
            )}</td>`;
          })
          .join("")}</tr>`,
    )
    .join("")}</tbody></table>`;
}

function renderStructuralElement(
  element: GoogleDocsStructuralElement,
  document: GoogleDocsDocument,
): string {
  if (element.paragraph) {
    return renderParagraph(element.paragraph, document);
  }

  if (element.table) {
    return renderTable(element.table, document);
  }

  return "";
}

function renderBody(body: GoogleDocsBody | undefined, document: GoogleDocsDocument): string {
  return (body?.content ?? [])
    .map((element) => renderStructuralElement(element, document))
    .filter(Boolean)
    .join("\n");
}

function tabBody(tab: GoogleDocsTab) {
  return tab.documentTab?.body ?? tab.body;
}

function renderTab(
  tab: GoogleDocsTab,
  index: number,
  document: GoogleDocsDocument,
  nestingLevel = 0,
): string[] {
  const title = tab.title?.trim() || `문서 탭 ${index + 1}`;
  const tag = nestingLevel > 0 ? "h2" : "h1";
  const rendered = [
    `<section class="archive-doc-tab" data-tab-id="${escapeHtml(tab.tabId ?? `tab-${index + 1}`)}">`,
    `<${tag}>${escapeHtml(title)}</${tag}>`,
    renderBody(tabBody(tab), document),
    "</section>",
  ].filter(Boolean);
  const childTabs = (tab.childTabs ?? []).flatMap((child, childIndex) =>
    renderTab(child, childIndex, document, nestingLevel + 1),
  );

  return [...rendered, ...childTabs];
}

export function renderGoogleDocsDocumentToHtml(
  document: GoogleDocsDocument,
): string {
  const tabs = document.tabs ?? [];

  if (tabs.length) {
    return tabs
      .flatMap((tab, index) => renderTab(tab, index, document))
      .join("\n\n__________\n\n")
      .trim();
  }

  return [
    document.title ? `<h1>${escapeHtml(document.title)}</h1>` : "",
    renderBody(document.body, document),
  ]
    .filter(Boolean)
    .join("\n")
    .trim();
}
