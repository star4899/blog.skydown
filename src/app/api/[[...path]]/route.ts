import { ApiError } from "@/lib/api";
import { getPostCollection } from "@/lib/server-api";
import { mutation } from "@/server/blog-mutations";
import { HttpError, respond } from "@/server/data-api";

type Context = RouteContext<"/api/[[...path]]">;

export const GET = (request: Request, context: Context) =>
  respond(async () => {
    const { path = [] } = await context.params;
    try {
      return await getPostCollection(path, {
        page: new URL(request.url).searchParams.get("page") ?? undefined,
        expandReplies: true,
      });
    } catch (error) {
      if (error instanceof ApiError)
        throw new HttpError(error.status, error.message);
      throw error;
    }
  });

const change = (request: Request, context: Context) =>
  respond(async () => mutation(request, (await context.params).path ?? []));

export const POST = change;
export const PUT = change;
export const DELETE = change;
export const PATCH = change;
