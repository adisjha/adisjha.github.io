/* Runs the annihilator engine (WebAssembly) off the main thread.
 *
 * Every message carries the position: { id, type, fen, moves: ["e2e4", ...] }
 *   type "status"         -> { id, status: { fen, legal, check, repetitions } }
 *   type "search", depth  -> { id, bestmove, info }   (info = last "info" line)
 *   type "verify", n      -> { id, lost }  true if the side to move is mated or
 *                            loses to forced mate within n moves (exhaustive)
 * On load it posts { type: "ready" }.
 */
/* global createAnnihilator */
importScripts("annihilator.js");

let engine = null;
const queue = [];

const command = (line) => engine.ccall("anni_command", "string", ["string"], [line]);

function status() {
  const [fen, legal, check, reps] = engine.ccall("anni_status", "string", [], []).split("|");
  return { fen, legal: legal ? legal.split(" ") : [], check: check === "1", repetitions: Number(reps) };
}

function handle(msg) {
  const moves = msg.moves || [];
  command(`position fen ${msg.fen}${moves.length ? " moves " + moves.join(" ") : ""}`);

  if (msg.type === "status") {
    postMessage({ id: msg.id, status: status() });
  } else if (msg.type === "search") {
    const lines = command(`go depth ${msg.depth | 0}`).trim().split("\n");
    const best = lines.find((l) => l.startsWith("bestmove"));
    const info = lines.filter((l) => l.startsWith("info")).pop() || "";
    postMessage({ id: msg.id, bestmove: best ? best.split(" ")[1] : "0000", info });
  } else if (msg.type === "verify") {
    const lost = engine.ccall("anni_defences_lose", "number", ["number"], [msg.n | 0]) === 1;
    postMessage({ id: msg.id, lost });
  }
}

onmessage = (e) => (engine ? handle(e.data) : queue.push(e.data));

// The engine prints search timing diagnostics to stderr; keep the console quiet.
createAnnihilator({ print() {}, printErr() {} }).then((mod) => {
  engine = mod;
  engine.ccall("anni_init", null, [], []);
  postMessage({ type: "ready" });
  queue.splice(0).forEach(handle);
});
