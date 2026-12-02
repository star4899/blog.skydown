import { respond } from "@/server/data-api";
import { sessionResponse } from "@/server/session";

export const GET = () => respond(sessionResponse);
