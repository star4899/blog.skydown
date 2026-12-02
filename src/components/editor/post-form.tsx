"use client";

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { BlogCategory } from "@/data/categories";
import { requestMutation } from "@/lib/client-api";
import { getPostPath } from "@/lib/metadata";
import {
  preparePostContent,
  removeManagedImages,
  validatePostDraft,
} from "@/lib/posts";
import { dateFormat } from "@/lib/util";
import { cn } from "@/lib/utils";
import type {
  FileAsset,
  ImageAsset,
  MutationResponse,
  Post,
  UploadResponse,
} from "@/types/api";

interface PostFormProps {
  initialPost?: Post;
  categories: BlogCategory[];
}

interface PostToggleProps {
  checked: boolean;
  id: string;
  label: string;
  offLabel: string;
  onChange: (checked: boolean) => void;
  onLabel: string;
}

const POST_FIELD_CELL_CLASS =
  "h-[51px] border-b border-border pt-[10px] align-top";
const POST_INPUT_CLASS =
  "h-10 w-full border-0 bg-muted px-[10px] text-xs text-foreground outline-none";

const toDateTimeLocalValue = (value?: string): string =>
  value ? dateFormat(value).replace(" ", "T").slice(0, 16) : "";

const formatFileSize = (size: number): string => {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.ceil(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const PostToggle = ({
  checked,
  id,
  label,
  offLabel,
  onChange,
  onLabel,
}: PostToggleProps) => (
  <label
    htmlFor={id}
    className="relative block h-[30px] w-full max-w-[100px] cursor-pointer"
  >
    <input
      id={id}
      type="checkbox"
      checked={checked}
      aria-label={label}
      onChange={(event) => onChange(event.target.checked)}
      className="peer sr-only"
    />
    <span
      aria-hidden="true"
      className="absolute inset-0 rounded-[20px] border border-[#ccc] bg-[#eee] transition-colors duration-200 peer-checked:bg-[#eb1e3c]"
    />
    <span
      aria-hidden="true"
      className="absolute top-px left-px z-10 size-7 rounded-full bg-white shadow-[1px_1px_3px_rgba(50,50,50,0.5)] transition-[left] duration-200 peer-checked:left-[calc(100%-29px)] peer-checked:shadow-[-1px_1px_3px_rgba(50,50,50,0.5)]"
    />
    <span
      aria-hidden="true"
      className={cn(
        "absolute top-0 right-[8%] text-[11px] leading-7 text-[#aaa]",
        checked && "right-auto left-[10px] text-white",
      )}
    >
      {checked ? onLabel : offLabel}
    </span>
  </label>
);

export const PostForm = ({ initialPost, categories }: PostFormProps) => {
  const router = useRouter();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const draftId = useRef<string | null>(null);
  const author = initialPost?.author ?? "skydown";
  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [category, setCategory] = useState(initialPost?.category ?? "");
  const [subCategory, setSubCategory] = useState(
    initialPost?.subCategory ?? "",
  );
  const [writeTime, setWriteTime] = useState(
    toDateTimeLocalValue(initialPost?.date),
  );
  const [content, setContent] = useState(initialPost?.content ?? "");
  const [images, setImages] = useState(initialPost?.images ?? []);
  const [files, setFiles] = useState(initialPost?.files ?? []);
  const [fixed, setFixed] = useState(initialPost?.fixed ?? false);
  const [complete, setComplete] = useState(initialPost?.complete ?? false);
  const [auth, setAuth] = useState(initialPost?.auth ?? false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const selectedCategory = categories.find((item) => item.slug === category);
  const canKeepRootCategory =
    initialPost?.category === category && !initialPost.subCategory;

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent): void => {
      if (!isDirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const markDirty = (): void => setIsDirty(true);
  const handleCategoryChange = (
    event: ChangeEvent<HTMLSelectElement>,
  ): void => {
    const nextCategory = event.target.value;
    const nextCategoryItem = categories.find(
      (item) => item.slug === nextCategory,
    );
    setCategory(nextCategory);
    setSubCategory(nextCategoryItem?.children[0]?.slug ?? "");
  };
  const handleUploadRequest = (kind: "img" | "file"): void => {
    if (kind === "img") imageInputRef.current?.click();
    else fileInputRef.current?.click();
  };
  const handleUpload = async (
    event: ChangeEvent<HTMLInputElement>,
    kind: "img" | "file",
  ): Promise<void> => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile || isUploading || isSubmitting) return;
    setIsUploading(true);
    setErrorMessage(null);
    try {
      const route = `/api/${kind === "img" ? "imgUpload" : "fileUpload"}`;
      const metadata = {
        originalname: selectedFile.name.slice(0, 255).toWellFormed(),
        mimetype: selectedFile.type || "application/octet-stream",
        size: selectedFile.size,
      };
      const { filename, uploadUrl, proof } = await requestMutation<{
        filename: string;
        uploadUrl: string;
        proof: string;
      }>(`${route}/prepare`, "POST", metadata);
      const transfer = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type":
            kind === "img" ? metadata.mimetype : "application/octet-stream",
          "Cache-Control": "max-age=0",
        },
        body: selectedFile,
        credentials: "omit",
      });
      if (!transfer.ok) throw new Error("파일 업로드에 실패했습니다.");
      const [uploaded] = await requestMutation<UploadResponse[]>(
        route,
        "POST",
        {
          ...metadata,
          filename,
          proof,
        },
      );
      if (!uploaded) return;
      if (kind === "img") {
        const image: ImageAsset = {
          imgName: uploaded.filename,
          registered: false,
        };
        setImages((currentImages) => [...currentImages, image]);
        setContent(
          (currentContent) =>
            `${currentContent}<p><img src="/temp/${image.imgName}" alt="" /></p>`,
        );
      } else {
        const file: FileAsset = {
          fileName: uploaded.filename,
          fileOriginName: uploaded.originalname,
          size: uploaded.size,
          registered: false,
        };
        setFiles((currentFiles) => [...currentFiles, file]);
      }
      markDirty();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "파일 업로드에 실패했습니다.",
      );
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  };
  const handleImageRemove = (image: ImageAsset): void => {
    const nextImages = images.filter((item) => item.imgName !== image.imgName);
    setContent(removeManagedImages(content, images, nextImages));
    setImages(nextImages);
    markDirty();
  };
  const handleFileRemove = (file: FileAsset): void => {
    setFiles((currentFiles) =>
      currentFiles.filter((item) => item.fileName !== file.fileName),
    );
    markDirty();
  };
  const handleCancel = (): void => router.back();

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    if (isUploading || isSubmitting) return;
    const validationMessage = validatePostDraft(
      {
        title,
        author,
        category,
        subCategory,
        content,
      },
      Boolean(selectedCategory?.children.length) && !canKeepRootCategory,
    );
    if (validationMessage) {
      setErrorMessage(validationMessage);
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const payload = {
        _id: initialPost?._id ?? (draftId.current ??= crypto.randomUUID()),
        categoryId:
          selectedCategory?.children.find((item) => item.slug === subCategory)
            ?.id ?? selectedCategory?.id,
        title: title.trim(),
        author,
        category,
        subCategory,
        content: preparePostContent(content),
        images,
        files,
        fixed,
        complete,
        auth,
        date: writeTime || null,
        view: true,
      };
      const response = await requestMutation<MutationResponse>(
        initialPost ? "/api/update" : "/api/write",
        initialPost ? "PUT" : "POST",
        payload,
      );
      const savedPost = response.post?.[0];
      if (!savedPost) throw new Error("저장된 게시물 정보를 받지 못했습니다.");
      setIsDirty(false);
      router.replace(getPostPath(savedPost));
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "게시물 저장에 실패했습니다.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      className="overflow-hidden"
      onSubmit={handleSubmit}
      onChange={markDirty}
    >
      <input type="hidden" name="author" value={author} />
      {errorMessage && (
        <Alert variant="destructive" className="mb-[10px]">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">
          {initialPost ? "포스트 수정" : "포스트 작성"}
        </caption>
        <colgroup>
          <col className="w-[15%]" />
          <col className="w-[35%]" />
          <col className="w-[15%]" />
          <col className="w-[35%]" />
        </colgroup>
        <tbody>
          <tr>
            <th
              scope="row"
              className={cn(POST_FIELD_CELL_CLASS, "text-center font-bold")}
            >
              <label htmlFor="post-category">카테고리</label>
            </th>
            <td className={POST_FIELD_CELL_CLASS}>
              <select
                id="post-category"
                value={category}
                onChange={handleCategoryChange}
                className="h-10 w-full border-0 bg-muted text-xs text-foreground outline-none"
              >
                <option value="">카테고리 선택</option>
                {categories.map((item) => (
                  <option key={item.href} value={item.slug}>
                    {item.label}
                  </option>
                ))}
              </select>
            </td>
            <th
              scope="row"
              className={cn(POST_FIELD_CELL_CLASS, "text-center font-bold")}
            >
              <label htmlFor="post-sub-category">서브 카테고리</label>
            </th>
            <td className={POST_FIELD_CELL_CLASS}>
              <select
                id="post-sub-category"
                value={subCategory}
                disabled={!selectedCategory?.children.length}
                onChange={(event) => setSubCategory(event.target.value)}
                className="h-10 w-full border-0 bg-muted text-xs text-foreground outline-none disabled:cursor-not-allowed disabled:opacity-50"
              >
                {canKeepRootCategory &&
                  Boolean(selectedCategory?.children.length) && (
                    <option value="">기존 최상위 카테고리 유지</option>
                  )}
                {selectedCategory?.children.map((item) => (
                  <option key={item.href} value={item.slug}>
                    {item.label}
                  </option>
                ))}
              </select>
            </td>
          </tr>
          <tr>
            <th
              scope="row"
              className={cn(POST_FIELD_CELL_CLASS, "text-center font-bold")}
            >
              등록된 작성일
            </th>
            <td className={POST_FIELD_CELL_CLASS}>
              {initialPost && (
                <time dateTime={initialPost.date}>{initialPost.date}</time>
              )}
            </td>
            <th
              scope="row"
              className={cn(POST_FIELD_CELL_CLASS, "text-center font-bold")}
            >
              공개여부
            </th>
            <td className={POST_FIELD_CELL_CLASS}>
              <PostToggle
                id="post-auth"
                label="공개여부"
                checked={auth}
                offLabel="전체공개"
                onLabel="비공개"
                onChange={setAuth}
              />
            </td>
          </tr>
          <tr>
            <th
              scope="row"
              className={cn(POST_FIELD_CELL_CLASS, "text-center font-bold")}
            >
              <label htmlFor="post-write-time">작성일</label>
            </th>
            <td colSpan={3} className={POST_FIELD_CELL_CLASS}>
              <input
                id="post-write-time"
                type="datetime-local"
                value={writeTime}
                onChange={(event) => setWriteTime(event.target.value)}
                className={POST_INPUT_CLASS}
              />
            </td>
          </tr>
          <tr>
            <th
              scope="row"
              className={cn(POST_FIELD_CELL_CLASS, "text-center font-bold")}
            >
              <label htmlFor="post-title">제목</label>
            </th>
            <td colSpan={3} className={POST_FIELD_CELL_CLASS}>
              <input
                id="post-title"
                type="text"
                value={title}
                maxLength={200}
                placeholder="제목 입력"
                onChange={(event) => setTitle(event.target.value)}
                className={POST_INPUT_CLASS}
              />
            </td>
          </tr>
          <tr>
            <th
              scope="row"
              className={cn(POST_FIELD_CELL_CLASS, "text-center font-bold")}
            >
              상단고정
            </th>
            <td className={POST_FIELD_CELL_CLASS}>
              <PostToggle
                id="post-fixed"
                label="상단고정"
                checked={fixed}
                offLabel="고정해제"
                onLabel="상단고정"
                onChange={setFixed}
              />
            </td>
            <th
              scope="row"
              className={cn(POST_FIELD_CELL_CLASS, "text-center font-bold")}
            >
              작성완료
            </th>
            <td className={POST_FIELD_CELL_CLASS}>
              <PostToggle
                id="post-complete"
                label="작성완료"
                checked={complete}
                offLabel="미완료"
                onLabel="작성완료"
                onChange={setComplete}
              />
            </td>
          </tr>
          <tr>
            <td colSpan={4} className="h-auto border-0 pt-[10px] align-top">
              <RichTextEditor
                value={content}
                isUploading={isUploading}
                onImageUploadRequest={() => handleUploadRequest("img")}
                onFileUploadRequest={() => handleUploadRequest("file")}
                onChange={(html) => {
                  setContent(html);
                  markDirty();
                }}
              />
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => void handleUpload(event, "img")}
              />
              <input
                ref={fileInputRef}
                type="file"
                className="sr-only"
                onChange={(event) => void handleUpload(event, "file")}
              />
              {files.length > 0 && (
                <div className="my-5 max-h-[190px] overflow-x-auto border border-dashed border-border">
                  <table className="w-full table-fixed text-center">
                    <caption className="sr-only">업로드 파일 목록</caption>
                    <thead>
                      <tr>
                        <th className="h-[30px] w-1/2 p-[5px]">파일명</th>
                        <th className="h-[30px] w-1/5 p-[5px]">용량</th>
                        <th className="h-[30px] w-[15%] p-[5px]">상태</th>
                        <th className="h-[30px] w-[15%] p-[5px]">업로드</th>
                      </tr>
                    </thead>
                    <tbody>
                      {files.map((file) => (
                        <tr key={file.fileName}>
                          <td className="border-t border-border p-[5px]">
                            <a
                              href={`/${file.registered ? "upload" : "temp"}/${file.fileName}`}
                              download={file.fileOriginName}
                              className="text-blue-700 hover:underline"
                            >
                              {file.fileOriginName}
                            </a>
                          </td>
                          <td className="border-t border-border p-[5px]">
                            {formatFileSize(file.size)}
                          </td>
                          <td className="border-t border-border p-[5px]">
                            200
                          </td>
                          <td className="border-t border-border p-[5px]">
                            <input
                              type="checkbox"
                              defaultChecked
                              aria-label={`${file.fileOriginName} 업로드 유지`}
                              onChange={(event) => {
                                if (!event.target.checked)
                                  handleFileRemove(file);
                              }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {images.length > 0 && (
                <div className="my-5 flex flex-wrap gap-0 overflow-hidden border-[3px] border-border p-[5px]">
                  {images.map((image) => (
                    <button
                      key={image.imgName}
                      type="button"
                      className="group relative h-[50px] w-[70px] overflow-hidden"
                      aria-label={`${image.imgName} 이미지 제거`}
                      onClick={() => handleImageRemove(image)}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`${image.registered ? "/upload" : "/temp"}/${image.imgName}`}
                        alt=""
                        className="h-[50px] w-[70px] object-cover group-hover:opacity-30"
                      />
                    </button>
                  ))}
                </div>
              )}
            </td>
          </tr>
        </tbody>
      </table>
      <div className="flex justify-end pt-5 leading-10">
        <button
          type="submit"
          disabled={isUploading || isSubmitting}
          className="ml-[10px] h-10 w-20 bg-primary text-center text-xs text-white disabled:opacity-50"
        >
          {isSubmitting ? "저장 중…" : "저장"}
        </button>
        <button
          type="button"
          className="ml-[10px] h-10 w-20 bg-primary text-center text-xs text-white"
          onClick={handleCancel}
        >
          취소
        </button>
      </div>
    </form>
  );
};
