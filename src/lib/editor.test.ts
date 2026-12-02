import { describe, expect, it } from "vitest";

import { createEditorBoxHtml, createIframeHtml } from "@/lib/editor";

describe("createEditorBoxHtml", () => {
  it("기존 게시물과 호환되는 박스 클래스를 만든다", () => {
    expect(createEditorBoxHtml("code")).toContain('class="code_box box"');
    expect(createEditorBoxHtml("background")).toContain(
      'class="background_box box"',
    );
    expect(createEditorBoxHtml("border")).toContain('class="border_box box"');
  });
});

describe("createIframeHtml", () => {
  it("http와 https URL만 iframe으로 만든다", () => {
    expect(createIframeHtml("https://example.com/video")).toContain(
      'src="https://example.com/video"',
    );
    expect(createIframeHtml("https://example.com")).toContain(
      'src="https://example.com/"',
    );
    expect(createIframeHtml("javascript:alert(1)")).toBeNull();
    expect(createIframeHtml('https://example.com/\" title=\"bad')).toBeNull();
  });
});
