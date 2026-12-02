import "server-only";

import { createHmac, randomUUID } from "node:crypto";
import path from "node:path";
import type { UploadResponse } from "@/types/api";
import {
  getBlogEnvironment,
  getClient,
  HttpError,
  jsonBody,
  requiredText,
  rpc,
} from "./data-api";
import { matchesSecret } from "./security";
import { getAdminSession, requireAdmin } from "./session";

const limit = 10 * 1024 * 1024;
const octetStream = "application/octet-stream";
const storage = () =>
  getClient().storage.from(
    getBlogEnvironment() === "dev"
      ? "dev-blog-attachments"
      : "blog-attachments",
  );
const imageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
]);

export const fileName = (value: unknown) => {
  if (
    typeof value !== "string" ||
    !/^[a-f\d-]{36}(?:\.[a-z\d]{1,10})?$/.test(value)
  ) {
    throw new HttpError(404, "파일을 찾을 수 없습니다.");
  }
  return value;
};

type Kind = "img" | "file";
type FileInfo = Omit<UploadResponse, "size"> & { kind: Kind };
type UploadMetadata = Omit<UploadResponse, "filename">;

const storageError = ({
  status,
  statusCode,
}: {
  status?: number;
  statusCode?: string;
}) => {
  if (status === 404 || statusCode === "404" || statusCode === "NoSuchKey")
    return new HttpError(404, "파일을 찾을 수 없습니다.");
  if (status === 413 || statusCode === "413" || statusCode === "EntityTooLarge")
    return new HttpError(413, "첨부 파일은 최대 10MB입니다.");
  return new HttpError(503, "첨부 파일 저장소에 연결하지 못했습니다.");
};

const uploadMetadata = (
  body: Record<string, unknown>,
  kind: Kind,
): UploadMetadata => {
  const originalname = requiredText(body.originalname, 255);
  const mimetype = requiredText(body.mimetype, 255);
  if (originalname.includes("\0") || !originalname.isWellFormed())
    throw new HttpError(400, "파일 이름을 확인해주세요.");
  const { size } = body;
  if (typeof size !== "number" || !Number.isSafeInteger(size) || size < 1)
    throw new HttpError(400, "파일 용량을 확인해주세요.");
  if (size > limit) throw new HttpError(413, "첨부 파일은 최대 10MB입니다.");
  if (kind === "img" && !imageTypes.has(mimetype))
    throw new HttpError(400, "이미지 형식을 확인해주세요.");
  return { originalname, mimetype, size };
};

const newFileName = (originalname: string) => {
  const suffix = path.extname(originalname).toLowerCase();
  return randomUUID() + (/^\.[a-z\d]{1,10}$/.test(suffix) ? suffix : "");
};

const uploadProof = (sessionToken: string, kind: Kind, file: UploadResponse) =>
  createHmac("sha256", sessionToken)
    .update(
      JSON.stringify([
        getBlogEnvironment(),
        kind,
        file.filename,
        file.originalname,
        file.mimetype,
        file.size,
      ]),
    )
    .digest("hex");

export const prepareUpload = async (request: Request, kind: Kind) => {
  const session = await requireAdmin(request);
  const metadata = uploadMetadata(await jsonBody(request), kind);
  const filename = newFileName(metadata.originalname);
  const { data, error } = await storage().createSignedUploadUrl(filename, {
    upsert: false,
  });
  if (error) throw storageError(error);
  return {
    filename,
    uploadUrl: data.signedUrl,
    proof: uploadProof(session.token, kind, { ...metadata, filename }),
  };
};

const readUpload = async (request: Request, kind: "img" | "file") => {
  const type = request.headers.get("content-type") ?? "";
  if (!request.body || !type.startsWith("multipart/form-data;"))
    throw new HttpError(400, "파일을 선택해주세요.");
  const reader = request.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit + 65536) {
      await reader.cancel().catch(() => {});
      throw new HttpError(413, "첨부 파일은 최대 10MB입니다.");
    }
    chunks.push(new Uint8Array(value));
  }
  try {
    const form = await new Response(new Blob(chunks), {
      headers: { "Content-Type": type },
    }).formData();
    const file = form.get(kind);
    if (
      file instanceof File &&
      file.size > 0 &&
      file.size <= limit &&
      (kind === "file" || imageTypes.has(file.type))
    )
      return file;
  } catch {
    throw new HttpError(400, "첨부 파일을 읽지 못했습니다.");
  }
  throw new HttpError(400, "파일 형식 또는 용량을 확인해주세요.");
};

const getAttachment = (name: string, session: string | null, temp: boolean) =>
  rpc<FileInfo | null>("read_attachment", {
    p_filename: name,
    p_session: session,
    p_temp: temp,
  });

const recordAttachment = async (
  session: string,
  kind: Kind,
  file: UploadResponse,
) => {
  try {
    await rpc("create_attachment", {
      p_session: session,
      p_filename: file.filename,
      p_originalname: file.originalname,
      p_mimetype: file.mimetype,
      p_size: file.size,
      p_kind: kind,
    });
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 409) throw error;
    const existing = await getAttachment(file.filename, session, true);
    if (
      !existing ||
      existing.kind !== kind ||
      existing.mimetype !== file.mimetype ||
      existing.originalname !== file.originalname
    )
      throw error;
  }
  return [file];
};

export const uploadFile = async (request: Request, kind: Kind) => {
  const session = await requireAdmin(request);
  if (request.headers.get("content-type")?.startsWith("multipart/form-data;")) {
    const file = await readUpload(request, kind);
    const originalname = file.name.slice(0, 255).toWellFormed();
    const filename = newFileName(originalname);
    const mimetype = file.type || octetStream;
    const { error } = await storage().upload(
      filename,
      await file.arrayBuffer(),
      {
        contentType: kind === "img" ? mimetype : octetStream,
        cacheControl: "0",
        upsert: false,
      },
    );
    if (error) throw storageError(error);
    return recordAttachment(session.id, kind, {
      filename,
      originalname,
      mimetype,
      size: file.size,
    });
  }

  const body = await jsonBody(request);
  const file = {
    ...uploadMetadata(body, kind),
    filename: fileName(body.filename),
  };
  const proof = requiredText(body.proof, 64);
  if (!matchesSecret(proof, uploadProof(session.token, kind, file)))
    throw new HttpError(403, "업로드 요청을 확인할 수 없습니다.");
  const { data, error } = await storage().info(file.filename);
  if (error) throw storageError(error);
  if (
    data.size !== file.size ||
    data.contentType !== (kind === "img" ? file.mimetype : octetStream)
  )
    throw new HttpError(400, "저장된 파일의 용량 또는 형식을 확인해주세요.");
  return recordAttachment(session.id, kind, file);
};

export const downloadFile = async (name: string, temp: boolean) => {
  const key = fileName(name);
  const session = await getAdminSession();
  const file = await getAttachment(key, session?.id ?? null, temp);
  if (!file) throw new HttpError(404, "파일을 찾을 수 없습니다.");
  const inlineImage = file.kind === "img" && imageTypes.has(file.mimetype);
  const { data, error } = await storage().createSignedUrl(key, 60);
  if (error) throw storageError(error);
  const location = new URL(data.signedUrl);
  if (!inlineImage) location.searchParams.set("download", file.originalname);
  return new Response(null, {
    status: 302,
    headers: {
      Location: location.href,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
};
