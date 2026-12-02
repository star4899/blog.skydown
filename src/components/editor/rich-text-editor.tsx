"use client";

import { ClipboardEvent, FormEvent, useEffect, useRef } from "react";

import { EditorToolbar } from "@/components/editor/editor-toolbar";

interface RichTextEditorProps {
  isUploading?: boolean;
  value: string;
  onChange: (html: string) => void;
  onFileUploadRequest?: () => void;
  onImageUploadRequest?: () => void;
}

export const RichTextEditor = ({
  isUploading = false,
  value,
  onChange,
  onFileUploadRequest,
  onImageUploadRequest,
}: RichTextEditorProps) => {
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value)
      editorRef.current.innerHTML = value;
  }, [value]);

  const handleInput = (event: FormEvent<HTMLDivElement>): void =>
    onChange(event.currentTarget.innerHTML);
  const handleCommand = (command: string, commandValue?: string): void => {
    editorRef.current?.focus();
    if (command === "inlineCode" || command === "linkCode") {
      const selection = window.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed) return;
      const codeElement = document.createElement("code");
      codeElement.className = "code_node";
      codeElement.textContent = selection.toString();
      if (command === "linkCode" && commandValue) {
        const linkElement = document.createElement("a");
        linkElement.href = commandValue;
        linkElement.target = "_blank";
        linkElement.rel = "noreferrer";
        linkElement.appendChild(codeElement);
        document.execCommand("insertHTML", false, linkElement.outerHTML);
      } else {
        document.execCommand("insertHTML", false, codeElement.outerHTML);
      }
    } else {
      document.execCommand(command, false, commandValue);
    }
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };
  const handlePaste = (event: ClipboardEvent<HTMLDivElement>): void => {
    event.preventDefault();
    document.execCommand(
      "insertText",
      false,
      event.clipboardData.getData("text/plain"),
    );
  };

  return (
    <div id="editor-wrap">
      <EditorToolbar
        isUploading={isUploading}
        onCommand={handleCommand}
        onFileUploadRequest={onFileUploadRequest}
        onImageUploadRequest={onImageUploadRequest}
      />
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label="게시물 본문"
        aria-multiline="true"
        onInput={handleInput}
        onPaste={handlePaste}
        className="post-content min-h-[300px] overflow-hidden border border-dashed border-[#888] p-[10px] text-sm leading-[180%] break-words outline-none lg:min-h-[500px]"
      />
    </div>
  );
};
