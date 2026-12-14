const WebSocket = require("ws");
const server = new WebSocket.Server({ host: "0.0.0.0", port: 3001 });
const players = new Map();
function broadcast(data, except) {
  const text = JSON.stringify(data);
  for (const [id, socket] of players) if (id !== except && socket.readyState === WebSocket.OPEN) socket.send(text);
}
server.on("connection", socket => {
  const id = Math.random().toString(36).slice(2, 10);
  players.set(id, socket);
  socket.send(JSON.stringify({ type: "welcome", id, players: [...players.keys()].filter(x => x !== id) }));
  broadcast({ type: "join", id }, id);
  socket.on("message", raw => {
    try {
      const msg = JSON.parse(raw);
      if (msg.type === "move" && Number.isFinite(msg.x) && Number.isFinite(msg.y) && Number.isFinite(msg.z)) {
        broadcast({ type: "move", id, x: msg.x, y: msg.y, z: msg.z }, id);
      } else if (msg.type === "chat" && typeof msg.text === "string") {
        broadcast({ type: "chat", id, text: msg.text.slice(0, 160) });
      }
    } catch {}
  });
  socket.on("close", () => { players.delete(id); broadcast({ type: "leave", id }); });
});
console.log("Minecraft multiplayer server listening on :3001");