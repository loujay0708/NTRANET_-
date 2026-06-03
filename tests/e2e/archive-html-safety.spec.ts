import { expect, test } from "@playwright/test";
import { sanitizeArchiveHtml } from "../../src/lib/archive-html-safety";

test.describe("archive HTML safety", () => {
  test("removes executable HTML while preserving document formatting", () => {
    const sanitized = sanitizeArchiveHtml(`
      <section data-tab-id="tab:1" onclick="steal()">
        <h1 style="font-size: 22pt; background-image: url(javascript:bad)">문서개요</h1>
        <script>alert("x")</script>
        <p onmouseover='bad()'>본문 <strong>굵게</strong> <u>밑줄</u></p>
        <a href="javascript:alert(1)" target="_blank">위험 링크</a>
        <a href="#safe-heading" target="_blank">문서 내부 링크</a>
        <table class="archive-doc-table"><tbody><tr><td colspan="2">표</td></tr></tbody></table>
        <pre class="archive-doc-tree">이사회
└─ 교장</pre>
        <img src="https://example.com/poster.png" onerror="bad()" alt="포스터">
        <svg><circle onload="bad()" /></svg>
      </section>
    `);

    expect(sanitized).toContain("<section data-tab-id=\"tab:1\">");
    expect(sanitized).toContain("<strong>굵게</strong>");
    expect(sanitized).toContain("<u>밑줄</u>");
    expect(sanitized).toContain("href=\"#safe-heading\"");
    expect(sanitized).toContain("rel=\"noopener noreferrer\"");
    expect(sanitized).toContain("<table class=\"archive-doc-table\">");
    expect(sanitized).toContain("<pre class=\"archive-doc-tree\">");
    expect(sanitized).toContain("src=\"https://example.com/poster.png\"");
    expect(sanitized).not.toContain("script");
    expect(sanitized).not.toContain("onclick");
    expect(sanitized).not.toContain("onmouseover");
    expect(sanitized).not.toContain("onerror");
    expect(sanitized).not.toContain("javascript:");
    expect(sanitized).not.toContain("<svg");
    expect(sanitized).not.toContain("background-image");
  });

  test("rejects unsafe image and CSS URL payloads", () => {
    const sanitized = sanitizeArchiveHtml(`
      <p style="color: rgb(1, 2, 3); width: expression(alert(1)); background-color: #fff">색상</p>
      <img src="data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+" alt="bad">
      <img src="data:image/png;base64,iVBORw0KGgo=" alt="safe">
    `);

    expect(sanitized).toContain("color: rgb(1, 2, 3)");
    expect(sanitized).toContain("background-color: #fff");
    expect(sanitized).not.toContain("expression");
    expect(sanitized).not.toContain("image/svg+xml");
    expect(sanitized).toContain("data:image/png;base64,iVBORw0KGgo=");
  });
});
