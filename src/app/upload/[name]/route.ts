import { respond } from "@/server/data-api";
import { downloadFile } from "@/server/files";

export const GET = (
  _request: Request,
  context: RouteContext<"/upload/[name]">,
) => respond(async () => downloadFile((await context.params).name, false));
