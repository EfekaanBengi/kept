import { actionJson, preflight } from "@/lib/actions";

/** Maps website invite links to the Actions API so blink clients can unfurl them. */
export function GET() {
  return actionJson({
    rules: [
      { pathPattern: "/join/*", apiPath: "/api/actions/join/*" },
      { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
    ],
  });
}

export const OPTIONS = preflight;
