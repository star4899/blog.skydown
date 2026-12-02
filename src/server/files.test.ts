// @vitest-environment node

import { beforeEach, expect, it, vi } from "vitest";
import { downloadFile, prepareUpload, uploadFile } from "./files";
import { getBlogEnvironment, HttpError, rpc } from "./data-api";
import { requireAdmin } from "./session";

const bucket = vi.hoisted(() => ({
  createSignedUploadUrl: vi.fn(),
  createSignedUrl: vi.fn(),
  info: vi.fn(),
}));
const from = vi.hoisted(() => vi.fn(() => bucket));
vi.mock("server-only", () => ({}));
vi.mock("./data-api", async (load) => ({
  ...(await load<typeof import("./data-api")>()),
  getBlogEnvironment: vi.fn(() => "dev"),
  getClient: () => ({ storage: { from } }),
  rpc: vi.fn(),
}));
vi.mock("./session", () => ({
  getAdminSession: vi.fn(async () => null),
  requireAdmin: vi.fn(),
}));

const session = { id: "admin-session", token: "admin-token" };
const metadata = { originalname: "사진.png", mimetype: "image/png", size: 32 };
const signedUrl = "https://example.supabase.co/storage/v1/object/sign/example";
const request = (body: unknown) =>
  new Request("https://blog.example/api/imgUpload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getBlogEnvironment).mockReturnValue("dev");
  from.mockReturnValue(bucket);
  vi.mocked(requireAdmin).mockResolvedValue(session);
  bucket.createSignedUploadUrl.mockResolvedValue({
    data: { signedUrl },
    error: null,
  });
  bucket.info.mockResolvedValue({
    data: { size: 32, contentType: "image/png" },
    error: null,
  });
});

it("creates attachment metadata only after an authenticated upload is present", async () => {
  const { proof, filename, uploadUrl } = await prepareUpload(
    request(metadata),
    "img",
  );
  expect(uploadUrl).toBe(signedUrl);
  expect(from).toHaveBeenCalledWith("dev-blog-attachments");
  expect(bucket.createSignedUploadUrl).toHaveBeenCalledWith(filename, {
    upsert: false,
  });
  expect(rpc).not.toHaveBeenCalled();

  const result = await uploadFile(
    request({ ...metadata, filename, proof }),
    "img",
  );
  expect(result).toEqual([{ ...metadata, filename }]);
  expect(rpc).toHaveBeenCalledWith("create_attachment", {
    p_session: session.id,
    p_filename: filename,
    p_originalname: metadata.originalname,
    p_mimetype: metadata.mimetype,
    p_size: metadata.size,
    p_kind: "img",
  });
});

it("rejects a mismatched object, modified metadata, and a different session", async () => {
  const { proof, filename } = await prepareUpload(request(metadata), "img");
  const completion = { ...metadata, filename, proof };
  bucket.info.mockResolvedValue({
    data: { size: 31, contentType: "image/png" },
    error: null,
  });
  await expect(uploadFile(request(completion), "img")).rejects.toMatchObject({
    status: 400,
  });
  await expect(
    uploadFile(request({ ...completion, size: 31 }), "img"),
  ).rejects.toMatchObject({ status: 403 });
  vi.mocked(requireAdmin).mockResolvedValue({
    id: "another",
    token: "another-token",
  });
  await expect(uploadFile(request(completion), "img")).rejects.toMatchObject({
    status: 403,
  });
  expect(bucket.info).toHaveBeenCalledTimes(1);
  expect(rpc).not.toHaveBeenCalled();
});

it("keeps a repeated finalization idempotent for the owning session", async () => {
  const { proof, filename } = await prepareUpload(request(metadata), "img");
  vi.mocked(rpc)
    .mockRejectedValueOnce(new HttpError(409, "duplicate"))
    .mockResolvedValueOnce({ ...metadata, filename, kind: "img" });
  await expect(
    uploadFile(request({ ...metadata, filename, proof }), "img"),
  ).resolves.toEqual([{ ...metadata, filename }]);
  expect(rpc).toHaveBeenLastCalledWith("read_attachment", {
    p_filename: filename,
    p_session: session.id,
    p_temp: true,
  });
});

it("signs access only when the Data API authorizes it", async () => {
  const filename = "12345678-1234-1234-1234-123456789abc.pdf";
  vi.mocked(getBlogEnvironment).mockReturnValue("live");
  vi.mocked(rpc).mockResolvedValueOnce(null).mockResolvedValueOnce({
    filename,
    originalname: "문서.pdf",
    mimetype: "application/pdf",
    kind: "file",
  });
  await expect(downloadFile(filename, true)).rejects.toMatchObject({
    status: 404,
  });
  expect(bucket.createSignedUrl).not.toHaveBeenCalled();
  bucket.createSignedUrl.mockResolvedValue({
    data: { signedUrl },
    error: null,
  });
  const response = await downloadFile(filename, false);
  expect(from).toHaveBeenCalledWith("blog-attachments");
  expect(bucket.createSignedUrl).toHaveBeenCalledWith(filename, 60);
  expect(response.status).toBe(302);
  const location = new URL(response.headers.get("Location")!);
  expect(location.searchParams.get("download")).toBe("문서.pdf");
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
});
