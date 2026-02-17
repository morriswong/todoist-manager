import http from "node:http";
import crypto from "node:crypto";

const PORT = process.env.PORT || 3000;
const TODOIST_CLIENT_SECRET = process.env.TODOIST_CLIENT_SECRET || "";

function verifySignature(body, signature) {
  if (!TODOIST_CLIENT_SECRET) return true; // skip verification if no secret configured
  const hash = crypto
    .createHmac("sha256", TODOIST_CLIENT_SECRET)
    .update(body)
    .digest("base64");
  return hash === signature;
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString()));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  // Health check
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok" }));
    return;
  }

  // Webhook endpoint
  if (req.method === "POST" && req.url === "/webhook") {
    try {
      const rawBody = await parseBody(req);
      const signature = req.headers["x-todoist-hmac-sha256"];

      if (!verifySignature(rawBody, signature)) {
        console.error("Invalid webhook signature");
        res.writeHead(401);
        res.end("Unauthorized");
        return;
      }

      const payload = JSON.parse(rawBody);
      const { event_name, event_data } = payload;

      console.log(`Received event: ${event_name}`);

      if (event_name === "item:added") {
        console.log("New task added:", event_data.content);
        // TODO: Add your custom logic here
      }

      res.writeHead(200);
      res.end("OK");
    } catch (err) {
      console.error("Webhook error:", err);
      res.writeHead(500);
      res.end("Internal Server Error");
    }
    return;
  }

  res.writeHead(404);
  res.end("Not Found");
});

server.listen(PORT, () => {
  console.log(`Todoist webhook server listening on port ${PORT}`);
});
