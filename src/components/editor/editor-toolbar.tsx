"use client";

import { useState } from "react";
import {
  ArrowUturnLeftIcon,
  ArrowsUpDownIcon,
  Bars3BottomLeftIcon,
  Bars3BottomRightIcon,
  Bars3Icon,
  BoldIcon,
  CodeBracketIcon,
  ItalicIcon,
  LinkIcon,
  LinkSlashIcon,
  PaintBrushIcon,
  PaperClipIcon,
  PhotoIcon,
  RectangleGroupIcon,
  StopIcon,
  StrikethroughIcon,
  UnderlineIcon,
  WindowIcon,
} from "@heroicons/react/24/outline";

import { createEditorBoxHtml, createIframeHtml } from "@/lib/editor";

interface EditorToolbarProps {
  isUploading?: boolean;
  onCommand: (command: string, value?: string) => void;
  onFileUploadRequest?: () => void;
  onImageUploadRequest?: () => void;
}

interface ToolbarButtonProps {
  children: React.ReactNode;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}

const TEXT_SIZES = [
  { commandValue: "1", label: "12px", className: "text-xs" },
  { commandValue: "2", label: "14px", className: "text-sm text-[#eb1e3c]" },
  { commandValue: "3", label: "16px", className: "text-base" },
  { commandValue: "4", label: "18px", className: "text-lg" },
  { commandValue: "5", label: "20px", className: "text-xl" },
];

const TEXT_COLORS = [
  { value: "#000000", className: "bg-black" },
  { value: "#c0c0c0", className: "bg-[#c0c0c0]" },
  { value: "#ff0000", className: "bg-red-600" },
];

const TOOLBAR_ITEM_CLASS =
  "relative h-7 border-l border-[#ccc] px-[3px] first:border-l-white";
const TOOLBAR_BUTTON_CLASS =
  "inline-flex size-7 min-h-7 min-w-7 items-center justify-center text-sm text-muted-foreground outline-none hover:bg-[#eee] hover:text-black focus-visible:bg-[#eee] disabled:cursor-not-allowed disabled:opacity-50";

const ToolbarButton = ({
  children,
  disabled = false,
  label,
  onClick,
}: ToolbarButtonProps) => {
  const handleMouseDown = (
    event: React.MouseEvent<HTMLButtonElement>,
  ): void => {
    event.preventDefault();
  };

  return (
    <li className={TOOLBAR_ITEM_CLASS}>
      <button
        type="button"
        title={label}
        aria-label={label}
        disabled={disabled}
        className={TOOLBAR_BUTTON_CLASS}
        onMouseDown={handleMouseDown}
        onClick={onClick}
      >
        {children}
      </button>
    </li>
  );
};

export const EditorToolbar = ({
  isUploading = false,
  onCommand,
  onFileUploadRequest,
  onImageUploadRequest,
}: EditorToolbarProps) => {
  const [sizeMenuOpen, setSizeMenuOpen] = useState(false);
  const [colorMenuOpen, setColorMenuOpen] = useState(false);

  const handleLink = (): void => {
    const href = window.prompt("Link URL 입력(http/https 포함)");
    if (href && /^https?:\/\//i.test(href)) onCommand("createLink", href);
  };
  const handleLinkCode = (): void => {
    const href = window.prompt("LinkCode URL 입력(http/https 포함)");
    if (href && /^https?:\/\//i.test(href)) onCommand("linkCode", href);
  };
  const handleIframe = (): void => {
    const value = window.prompt("iframe URL 입력(http/https 포함)");
    if (!value) return;
    const iframeHtml = createIframeHtml(value);
    if (iframeHtml) onCommand("insertHTML", iframeHtml);
  };
  const handleMenuMouseDown = (
    event: React.MouseEvent<HTMLButtonElement>,
  ): void => {
    event.preventDefault();
  };

  return (
    <div className="mb-[10px]">
      <ul
        className="flex flex-wrap border border-white"
        role="toolbar"
        aria-label="본문 서식"
      >
        <li className={TOOLBAR_ITEM_CLASS}>
          <button
            type="button"
            title="글자크기"
            aria-label="글자크기"
            aria-expanded={sizeMenuOpen}
            className={TOOLBAR_BUTTON_CLASS}
            onMouseDown={handleMenuMouseDown}
            onClick={() => setSizeMenuOpen((current) => !current)}
          >
            <ArrowsUpDownIcon className="size-[15px]" aria-hidden="true" />
          </button>
          {sizeMenuOpen && (
            <ul className="absolute top-full left-0 z-10 w-[62px] border border-border bg-white shadow-[2px_2px_3px_rgba(0,0,0,0.3)]">
              {TEXT_SIZES.map((size, index) => (
                <li
                  key={size.commandValue}
                  className={index === 0 ? "" : "border-t border-[#ccc]"}
                >
                  <button
                    type="button"
                    aria-label={size.label}
                    className={`h-7 w-[60px] text-center leading-7 text-foreground hover:bg-[#eee] ${size.className}`}
                    onMouseDown={handleMenuMouseDown}
                    onClick={() => {
                      onCommand("fontSize", size.commandValue);
                      setSizeMenuOpen(false);
                    }}
                  >
                    {size.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </li>
        <ToolbarButton label="볼드" onClick={() => onCommand("bold")}>
          <BoldIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton label="이탤릭" onClick={() => onCommand("italic")}>
          <ItalicIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton label="언더라인" onClick={() => onCommand("underline")}>
          <UnderlineIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="삭제선"
          onClick={() => onCommand("strikeThrough")}
        >
          <StrikethroughIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <li className={TOOLBAR_ITEM_CLASS}>
          <button
            type="button"
            title="글자색"
            aria-label="글자색"
            aria-expanded={colorMenuOpen}
            className={TOOLBAR_BUTTON_CLASS}
            onMouseDown={handleMenuMouseDown}
            onClick={() => setColorMenuOpen((current) => !current)}
          >
            <PaintBrushIcon className="size-[15px]" aria-hidden="true" />
          </button>
          {colorMenuOpen && (
            <ul className="absolute top-full left-1/2 z-10 flex -translate-x-1/2 border border-border shadow-[2px_2px_3px_rgba(0,0,0,0.3)]">
              {TEXT_COLORS.map((color) => (
                <li key={color.value} className="size-[30px] overflow-hidden">
                  <button
                    type="button"
                    aria-label={`글자색 ${color.value}`}
                    className={`size-[30px] ${color.className}`}
                    onMouseDown={handleMenuMouseDown}
                    onClick={() => {
                      onCommand("foreColor", color.value);
                      setColorMenuOpen(false);
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </li>
        <ToolbarButton label="윗첨자" onClick={() => onCommand("superscript")}>
          <span aria-hidden="true" className="text-[15px]">
            A<sup className="text-[8px]">T</sup>
          </span>
        </ToolbarButton>
        <ToolbarButton label="아래첨자" onClick={() => onCommand("subscript")}>
          <span aria-hidden="true" className="text-[15px]">
            A<sub className="text-[8px]">T</sub>
          </span>
        </ToolbarButton>
        <ToolbarButton
          label="왼쪽정렬"
          onClick={() => onCommand("justifyLeft")}
        >
          <Bars3BottomLeftIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="가운데정렬"
          onClick={() => onCommand("justifyCenter")}
        >
          <Bars3Icon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="오른쪽정렬"
          onClick={() => onCommand("justifyRight")}
        >
          <Bars3BottomRightIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="스타일 삭제"
          onClick={() => onCommand("removeFormat")}
        >
          <ArrowUturnLeftIcon
            className="size-[15px] text-[#eb1e3c]"
            aria-hidden="true"
          />
        </ToolbarButton>
        <ToolbarButton label="링크 입력" onClick={handleLink}>
          <LinkIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton label="링크 삭제" onClick={() => onCommand("unlink")}>
          <LinkSlashIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton label="링크 코드" onClick={handleLinkCode}>
          <span
            aria-hidden="true"
            className="bg-[#888] px-1 text-xs text-white"
          >
            L
          </span>
        </ToolbarButton>
        <ToolbarButton label="코드" onClick={() => onCommand("inlineCode")}>
          <span
            aria-hidden="true"
            className="bg-[#888] px-1 text-xs text-white"
          >
            C
          </span>
        </ToolbarButton>
        <ToolbarButton
          label="skycode box"
          onClick={() => onCommand("insertHTML", createEditorBoxHtml("code"))}
        >
          <CodeBracketIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="배경색 박스"
          onClick={() =>
            onCommand("insertHTML", createEditorBoxHtml("background"))
          }
        >
          <RectangleGroupIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="테두리 박스"
          onClick={() => onCommand("insertHTML", createEditorBoxHtml("border"))}
        >
          <StopIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="이미지 추가"
          disabled={isUploading}
          onClick={() => onImageUploadRequest?.()}
        >
          <PhotoIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="파일 첨부"
          disabled={isUploading}
          onClick={() => onFileUploadRequest?.()}
        >
          <PaperClipIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton label="iframe URL" onClick={handleIframe}>
          <WindowIcon className="size-[15px]" aria-hidden="true" />
        </ToolbarButton>
      </ul>
    </div>
  );
};
