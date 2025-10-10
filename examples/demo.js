import fetch from "node-fetch";

const memoryUrl = process.env.MEMORY_MCP_URL || "http://localhost:8015";
const proxyUrl = process.env.PROXY_BASE_URL || "http://localhost:8088";
const anthropicKey = process.env.ANTHROPIC_API_KEY || "sk-ant-...";

async function memoryDemo() {
  const pin = await fetch(`${memoryUrl}/tools/memory.pin`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "Brand voice: crisp, friendly, concise.", tags: ["brand"], kind: "pin" })
  }).then(r=>r.json());
  console.log("Pinned:", pin);
}

(async () => {
  await memoryDemo();
  try {
    const body = {
      model: "claude-3-5-haiku-latest",
      max_tokens: 120,
      messages: [{ role: "user", content: "Say hi in one sentence." }]
    };
    const resp = await fetch(`${proxyUrl}/v1/messages`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "anthropic-version": "2023-06-01",
        "x-api-key": anthropicKey
      },
      body: JSON.stringify(body)
    }).then(r=>r.json());
    console.log("Proxy response:", resp);
  } catch (e) {
    console.warn("Proxy demo skipped:", e.message);
  }
})();
