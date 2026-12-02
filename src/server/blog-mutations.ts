import "server-only";

import { randomUUID } from "node:crypto";
import { categorySlugError } from "@/data/categories";
import { sanitizePostHtml } from "@/components/post-content";
import { getPostDescription } from "@/lib/metadata";
import { HttpError, jsonBody, requiredText, rpc, uuid } from "./data-api";
import { fileName, prepareUpload, uploadFile } from "./files";
import { hashPassword, verifyPassword } from "./security";
import {
  getAdminSession,
  requireAdmin,
  requireOrigin,
  signIn,
  signOut,
} from "./session";
import type { Post, ReplyItem } from "@/types/api";

const positiveNumber = (value: unknown) => {
  const number =
    typeof value === "number" ||
    (typeof value === "string" && /^\d+$/.test(value))
      ? Number(value)
      : NaN;
  if (!Number.isSafeInteger(number) || number < 1 || number > 2147483647) {
    throw new HttpError(400, "번호를 확인해주세요.");
  }
  return number;
};

const savePost = async (request: Request, edit: boolean) => {
  const session = await requireAdmin(request);
  const body = await jsonBody(request);
  const id = body._id === undefined && !edit ? randomUUID() : uuid(body._id);
  const content = sanitizePostHtml(
    requiredText(body.content, 500_000).replace(/\/temp\//g, "/upload/"),
  );
  if (!getPostDescription(content) && !/<(?:img|iframe)\b/.test(content)) {
    throw new HttpError(400, "본문을 입력해주세요.");
  }
  const assets = (value: unknown, key: string) => {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > 100)
      throw new HttpError(400, "첨부 목록을 확인해주세요.");
    return value.map((item) => fileName(item?.[key]));
  };
  const names = [
    ...new Set([
      ...assets(body.images, "imgName"),
      ...assets(body.files, "fileName"),
    ]),
  ];
  const date = typeof body.date === "string" ? body.date : null;
  if (date && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(date)) {
    throw new HttpError(400, "작성일을 확인해주세요.");
  }
  const post = await rpc<Post>("save_post", {
    p_id: id,
    p_edit: edit,
    p_session: session.id,
    p_names: names,
    p_blog_post: {
      categoryId: body.categoryId ? uuid(body.categoryId) : null,
      category: requiredText(body.category, 80),
      subCategory: typeof body.subCategory === "string" ? body.subCategory : "",
      title: requiredText(body.title, 300).trim(),
      author: process.env.BLOG_USER_ID ?? "skydown",
      content,
      summary: getPostDescription(content),
      date: date ? `${date}+09:00` : null,
      fixed: body.fixed === true,
      complete: body.complete === true,
      auth: body.auth === true,
    },
  });
  return {
    status: 200,
    type: edit ? "update" : "write",
    loginState: true,
    redirect: false,
    post: [post],
  };
};

const changePost = async (request: Request) => {
  await requireAdmin(request);
  const body = await jsonBody(request);
  const post = await rpc<Post | null>("delete_post", { p_id: uuid(body._id) });
  if (!post) throw new HttpError(404, "등록된 게시물이 없습니다.");
  return {
    status: 200,
    type: false,
    loginState: true,
    redirect: true,
    post: [post],
  };
};

const comments = async (request: Request, operation: string) => {
  requireOrigin(request);
  const admin = Boolean(await getAdminSession());
  if (admin) await requireAdmin(request);
  const body = await jsonBody(request);
  const postId = uuid(body._id);
  const password = requiredText(body.password, 120);
  const content =
    operation === "reply-delete" ? null : requiredText(body.content, 5000);
  if (operation === "reply-write" || operation === "re-reply-write") {
    const isAnswer = operation === "re-reply-write";
    const reply = await rpc<ReplyItem>("write_comment", {
      p_post: postId,
      p_admin: admin,
      p_parent: isAnswer ? positiveNumber(body.idx) : null,
      p_reply_to: isAnswer ? uuid(body.replyToId) : null,
      p_name: requiredText(body.name, 40).trim(),
      p_content: content,
      p_hash: await hashPassword(password),
    });
    return {
      status: 200,
      type: "reply",
      loginState: admin,
      reply: isAnswer ? reply : { ...reply, slaveLength: 0, slave: [] },
    };
  }
  const parent = positiveNumber(body.idx);
  const child =
    body.slaveIdx === undefined ||
    body.slaveIdx === null ||
    body.slaveIdx === 0 ||
    body.slaveIdx === "0"
      ? null
      : positiveNumber(body.slaveIdx);
  const record = await rpc<{ id: string; hash: string } | null>(
    "comment_credential",
    {
      p_post: postId,
      p_admin: admin,
      p_parent: parent,
      p_child: child,
    },
  );
  if (!record) throw new HttpError(404, "댓글을 찾을 수 없습니다.");
  if (!(await verifyPassword(password, record.hash)))
    throw new HttpError(403, "비밀번호를 확인해주세요.");
  const reply = await rpc<Record<string, unknown>>("change_comment", {
    p_id: record.id,
    p_hash: record.hash,
    p_admin: admin,
    p_content: content,
    p_delete: operation === "reply-delete",
  });
  return {
    status: 200,
    type: "replyModify",
    loginState: admin,
    reply: {
      ...reply,
      parentIdx: parent,
      ...(child === null ? {} : { slaveIdx: child }),
    },
  };
};

export const mutation = async (request: Request, segments: string[]) => {
  const route = segments.join("/");
  switch (`${request.method} ${route}`) {
    case "POST login": {
      const body = await jsonBody(request);
      return signIn(
        request,
        requiredText(body.id, 120).trim(),
        requiredText(body.password, 512),
        requiredText(body.grecaptcha, 12000),
      );
    }
    case "POST admin/categories": {
      await requireAdmin(request);
      const body = await jsonBody(request);
      const name = requiredText(body.name, 80).trim();
      const slug = requiredText(body.slug, 80).trim();
      const parentId = body.parentId === null ? null : uuid(body.parentId);
      const error = categorySlugError(slug, parentId);
      if (error) throw new HttpError(400, error);
      return {
        categories: await rpc("create_category", {
          p_parent: parentId,
          p_name: name,
          p_slug: slug,
        }),
      };
    }
    case "POST logout":
      return signOut(request);
    case "POST write":
      return savePost(request, false);
    case "PUT update":
      return savePost(request, true);
    case "DELETE delete":
      return changePost(request);
    case "POST imgUpload/prepare":
      return prepareUpload(request, "img");
    case "POST fileUpload/prepare":
      return prepareUpload(request, "file");
    case "POST imgUpload":
      return uploadFile(request, "img");
    case "POST fileUpload":
      return uploadFile(request, "file");
    case "PUT reply-write":
    case "PUT re-reply-write":
    case "PUT reply-modify":
    case "DELETE reply-delete":
      return comments(request, route);
    default:
      if (
        request.method === "PATCH" &&
        segments.length === 3 &&
        segments[0] === "admin" &&
        segments[1] === "categories"
      ) {
        await requireAdmin(request);
        const id = uuid(segments[2]);
        const body = await jsonBody(request);
        if (
          body.name === undefined &&
          body.position === undefined &&
          body.slug === undefined
        )
          throw new HttpError(400, "변경값을 입력해주세요.");
        const changes = {
          p_id: id,
          p_name: body.name === undefined ? null : requiredText(body.name, 80),
          p_position:
            body.position === undefined ? null : positiveNumber(body.position),
        };
        return {
          categories:
            body.slug === undefined
              ? await rpc("save_category", changes)
              : await rpc("update_category", {
                  ...changes,
                  p_slug: requiredText(body.slug, 80).trim(),
                }),
        };
      }
      throw new HttpError(404, "해당 요청을 찾을 수 없습니다.");
  }
};
