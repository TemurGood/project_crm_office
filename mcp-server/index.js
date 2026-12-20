import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  assignRequestToFreeStaff,
  attendanceSummary,
  findEmployee,
  listLateToday,
  listWhereabouts,
  loadEnvFile,
  readToken,
} from "./office.js";

loadEnvFile();

const PORT = Number(process.env.MCP_PORT || 3002);
const STDIO = process.argv.includes("--stdio");

function textResult(payload) {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
  };
}

function errorResult(payload) {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    isError: true,
  };
}

async function runTool(work) {
  try {
    const payload = await work();
    if (payload && payload.ok === false) return errorResult(payload);
    return textResult(payload);
  } catch (err) {
    console.error(err);
    return errorResult({
      error: "Не получилось выполнить запрос",
      message: "Сервер не смог обработать запрос.",
    });
  }
}

function tokensMatch(given, expected) {
  const left = Buffer.from(given);
  const right = Buffer.from(expected);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function createServer() {
  const server = new McpServer({
    name: "Офис-CRM",
    version: "1.0.0",
  });

  server.tool(
    "where_employees",
    "Показать, где сейчас сотрудники и в каком они статусе: не на работе, в офисе или вне офиса.",
    async () => runTool(() => listWhereabouts()),
  );

  server.tool(
    "find_employee",
    "Найти сотрудника по имени или логину.",
    {
      name: z.string().min(2).max(80).describe("Имя, часть имени или логин сотрудника"),
    },
    async ({ name }) => runTool(() => findEmployee(name)),
  );

  server.tool(
    "late_today",
    "Показать, кто сегодня опоздал и на сколько минут. Опоздание считается после 09:05, минуты — от 09:00.",
    async () => runTool(() => listLateToday()),
  );

  server.tool(
    "attendance_period",
    "Сводка прихода и ухода за период: кто когда пришёл, когда ушёл и на сколько минут опоздал.",
    {
      from: z.string().max(10).describe("Начало периода, дата ГГГГ-ММ-ДД"),
      to: z.string().max(10).describe("Конец периода, дата ГГГГ-ММ-ДД"),
    },
    async ({ from, to }) => runTool(() => attendanceSummary(from, to)),
  );

  server.tool(
    "assign_request",
    "Назначить заявку свободному сотруднику, который сейчас в офисе. Если сотрудник не указан, выбирается первый свободный.",
    {
      request: z.string().min(2).max(120).describe("Номер заявки, имя клиента или часть описания"),
      employee: z.string().max(80).optional().describe("Имя сотрудника, если нужно выбрать конкретного"),
    },
    async ({ request, employee }) => runTool(() => assignRequestToFreeStaff({ request, employee })),
  );

  return server;
}

async function startStdio() {
  if (!readToken()) {
    console.error("MCP_TOKEN не задан. Сервер никого не пускает. Вставьте ключ в .env.local.");
    process.exit(1);
  }
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

function checkAuth(req, res) {
  const token = readToken();
  if (!token) {
    res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        error: "MCP_TOKEN не задан",
        message: "Сервер никого не пускает, пока ключ не вставлен в .env.local.",
      }),
    );
    return false;
  }
  const header = String(req.headers.authorization || "");
  const given = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!tokensMatch(given, token)) {
    res.writeHead(401, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        error: "Нет доступа",
        message: "Нужен заголовок Authorization: Bearer <MCP_TOKEN>.",
      }),
    );
    return false;
  }
  return true;
}

const MAX_BODY = 64 * 1024;

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) {
      const error = new Error("body too large");
      error.code = "BODY_TOO_LARGE";
      throw error;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return undefined;
  return JSON.parse(raw);
}

async function handleMcp(req, res) {
  if (!checkAuth(req, res)) return;

  const server = createServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  res.on("close", () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });

  try {
    const body = req.method === "POST" ? await readJsonBody(req) : undefined;
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      const tooLarge = err && err.code === "BODY_TOO_LARGE";
      res.writeHead(tooLarge ? 413 : 500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          error: tooLarge ? "Слишком большой запрос" : "Внутренняя ошибка",
          message: "Сервер не смог обработать запрос.",
        }),
      );
    }
  }
}

function startHttp() {
  const httpServer = http.createServer((req, res) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname === "/mcp") {
      handleMcp(req, res);
      return;
    }
    if (url.pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, name: "Офис-CRM" }));
      return;
    }
    res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Не найдено", message: "Откройте адрес /mcp." }));
  });

  httpServer.listen(PORT, "127.0.0.1", () => {
    console.error(`MCP «Офис-CRM» http://127.0.0.1:${PORT}/mcp`);
  });
}

if (STDIO) {
  void startStdio();
} else {
  startHttp();
}
