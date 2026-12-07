import { McpServer } from "@modelcontextprotocol/server";
import { finished, runTool } from "@speicherstadt/mcp";
import { type Aufruf, WERKZEUGE } from "./werkzeuge.ts";

/*
 * Builds one stateless McpServer per request for Soll's /mcp endpoint (S-607), backed by
 * @speicherstadt/mcp and the official TypeScript SDK v2 (@modelcontextprotocol/server).
 */

/** Calls the REST API with the caller's token and gives its status and JSON answer */
export type Api = (aufruf: Aufruf) => Promise<{ status: number; daten: unknown }>;

export type ServerAngaben = { version: string; api: Api };

const ANLEITUNG =
  "Soll erfasst Arbeitszeit nach dem Arbeitszeitgesetz. Zeiten in ganzen Minuten, Tage als YYYY-MM-DD in Europe/Berlin. Was ein Werkzeug darf, entscheidet die Rolle der Person des Tokens; ein abgeschaltetes Modul antwortet mit modul_aus.";

const istObjekt = (wert: unknown): wert is Record<string, unknown> =>
  typeof wert === "object" && wert !== null && Object.getPrototypeOf(wert) === Object.prototype;

/** One fresh MCP server per request with all tools bound to the caller's API handle. */
export const mcpServerFuer = ({ version, api }: ServerAngaben): McpServer => {
  const server = new McpServer(
    { name: "soll", title: "Soll", version },
    { capabilities: { tools: { listChanged: false } }, instructions: ANLEITUNG },
  );
  for (const werkzeug of WERKZEUGE) {
    server.registerTool(
      werkzeug.name,
      {
        title: werkzeug.title,
        description: werkzeug.description,
        inputSchema: werkzeug.eingabe,
        annotations: {
          readOnlyHint: werkzeug.lesend,
          destructiveHint: false,
          idempotentHint: werkzeug.lesend,
          openWorldHint: false,
        },
      },
      (eingabe) =>
        runTool(async () => {
          const { status, daten } = await api(werkzeug.aufruf(eingabe));
          return finished({
            content: [{ type: "text", text: JSON.stringify(daten) }],
            ...(istObjekt(daten) ? { structuredContent: daten } : {}),
            isError: status >= 400,
          });
        }),
    );
  }
  return server;
};
