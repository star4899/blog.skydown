type EditorBoxType = "code" | "background" | "border";

const EDITOR_BOX_CLASSES: Record<EditorBoxType, string> = {
  code: "code_box box",
  background: "background_box box",
  border: "border_box box",
};

export const createEditorBoxHtml = (type: EditorBoxType): string => {
  const content =
    type === "code" ? "<pre><code><p><br></p></code></pre>" : "<p><br></p>";
  return `<div class="${EDITOR_BOX_CLASSES[type]}">${content}</div><p><br></p>`;
};

export const createIframeHtml = (value: string): string | null => {
  try {
    if (/["'<>\s]/.test(value)) return null;
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return `<div class="iframe_wrap"><div><iframe src="${url.toString()}" title="삽입 콘텐츠" loading="lazy" allowfullscreen></iframe></div></div><p><br></p>`;
  } catch {
    return null;
  }
};
