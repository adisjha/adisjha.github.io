import React, { useCallback, useEffect, useRef, useState } from "react";
import PUZZLES from "../assets/puzzles.json";

type Color = "w" | "b";
type Phase = "loading" | "solving" | "checking" | "good" | "wrong" | "solved";
interface Puzzle { fen: string; mate: number; first: string; }
interface Status { fen: string; legal: string[]; check: boolean; }

const GLYPH: Record<string, string> = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const NAME: Record<string, string> = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
const FILES = "abcdefgh";
const SOLVED_KEY = "puzzles-solved";

function parseBoard(fen: string): Record<string, string> {
  const board: Record<string, string> = {};
  fen.split(" ")[0].split("/").forEach((row, i) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) file += Number(ch);
      else board[FILES[file++] + (8 - i)] = ch;
    }
  });
  return board;
}

function randomPuzzle(except?: Puzzle): Puzzle {
  const list = PUZZLES as Puzzle[];
  let p = list[Math.floor(Math.random() * list.length)];
  while (list.length > 1 && p === except) p = list[Math.floor(Math.random() * list.length)];
  return p;
}

export default function ChessPuzzle() {
  const rootRef = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, (data: any) => void>());
  const nextId = useRef(1);
  const run = useRef(0); // bumps on every new puzzle so stale replies are ignored

  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [puzzle, setPuzzle] = useState<Puzzle>(() => randomPuzzle());
  const [moves, setMoves] = useState<string[]>([]);
  const [status, setStatus] = useState<Status | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [left, setLeft] = useState(puzzle.mate); // your moves still needed
  const [selected, setSelected] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [solved, setSolved] = useState(() => Number(localStorage.getItem(SOLVED_KEY) || 0));

  const player = puzzle.fen.split(" ")[1] as Color;

  // Load the engine only once the puzzle scrolls near the viewport.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let worker: Worker;
    try {
      worker = new Worker(`${process.env.PUBLIC_URL}/engine/annihilator-worker.js`);
    } catch {
      setFailed(true);
      return;
    }
    workerRef.current = worker;
    worker.onmessage = (e) => {
      if (e.data.type === "ready") { setReady(true); return; }
      const resolve = pending.current.get(e.data.id);
      if (resolve) { pending.current.delete(e.data.id); resolve(e.data); }
    };
    worker.onerror = () => setFailed(true);
    return () => { worker.terminate(); workerRef.current = null; };
  }, [visible]);

  const request = useCallback((msg: object): Promise<any> => new Promise((resolve) => {
    const id = nextId.current++;
    pending.current.set(id, resolve);
    workerRef.current?.postMessage({ id, ...msg });
  }), []);

  const start = useCallback(async (p: Puzzle) => {
    const me = ++run.current;
    setPuzzle(p);
    setMoves([]);
    setLeft(p.mate);
    setSelected(null);
    setHint(null);
    setPhase("loading");
    const { status: s } = await request({ type: "status", fen: p.fen, moves: [] });
    if (me !== run.current) return;
    setStatus(s);
    setPhase("solving");
  }, [request]);

  useEffect(() => { if (ready) start(puzzle); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = async (move: string) => {
    if (!status) return;
    const me = run.current;
    const before = { moves, status };
    const list = [...moves, move];
    setSelected(null);
    setHint(null);
    setPhase("checking");

    const { status: s } = await request({ type: "status", fen: puzzle.fen, moves: list });
    if (me !== run.current) return;
    setMoves(list);
    setStatus(s);

    if (s.legal.length === 0 && s.check) {
      setPhase("solved");
      const n = solved + 1;
      setSolved(n);
      localStorage.setItem(SOLVED_KEY, String(n));
      return;
    }

    // The first move is unique (checked when the puzzle was generated); later
    // moves are checked exhaustively: every defence must still lose in time.
    const correct = moves.length === 0
      ? move === puzzle.first
      : left > 1 && (await request({ type: "verify", fen: puzzle.fen, moves: list, n: left - 1 })).lost;
    if (me !== run.current) return;

    if (!correct) {
      setPhase("wrong");
      setTimeout(() => {
        if (me !== run.current) return;
        setMoves(before.moves);
        setStatus(before.status);
        setPhase("solving");
      }, 900);
      return;
    }

    // annihilator defends with its best (longest-lasting) reply.
    const { bestmove } = await request({ type: "search", fen: puzzle.fen, moves: list, depth: 5 });
    if (me !== run.current) return;
    const after = [...list, bestmove];
    const { status: s2 } = await request({ type: "status", fen: puzzle.fen, moves: after });
    if (me !== run.current) return;
    setMoves(after);
    setStatus(s2);
    setLeft(left - 1);
    setPhase("good");
  };

  const showHint = async () => {
    if (moves.length === 0) { setHint(puzzle.first.slice(0, 2)); return; }
    const me = run.current;
    const { bestmove } = await request({ type: "search", fen: puzzle.fen, moves, depth: 2 * left });
    if (me === run.current) setHint(bestmove.slice(0, 2));
  };

  const board = status ? parseBoard(status.fen) : parseBoard(puzzle.fen);
  const myTurn = (phase === "solving" || phase === "good") && !!status;
  const targets = selected && status ? status.legal.filter((m) => m.startsWith(selected)).map((m) => m.slice(2, 4)) : [];
  const last = moves[moves.length - 1];
  const toMove = status?.fen.split(" ")[1];
  const isMine = (piece?: string) => !!piece && (piece === piece.toUpperCase()) === (player === "w");

  const onSquare = (sq: string) => {
    if (!myTurn || !status) return;
    if (selected && targets.includes(sq)) {
      const options = status.legal.filter((m) => m.startsWith(selected + sq));
      play(options.find((m) => m.endsWith("q")) ?? options[0]);
      return;
    }
    if (isMine(board[sq]) && status.legal.some((m) => m.startsWith(sq))) setSelected(sq === selected ? null : sq);
    else setSelected(null);
  };

  const ranks = player === "w" ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const files = player === "w" ? FILES.split("") : FILES.split("").reverse();

  const message = failed ? "Couldn't load the engine in this browser."
    : phase === "loading" ? "Loading annihilator…"
    : phase === "checking" ? "…"
    : phase === "wrong" ? "Not quite. Try again."
    : phase === "solved" ? "Checkmate. Solved!"
    : phase === "good" ? `Good. Mate in ${left} more.`
    : "Find the best move.";

  return (
    <div className="puzzle" ref={rootRef}>
      <div className={`chess__board${myTurn ? " is-live" : ""}`} role="grid" aria-label="Chess puzzle board">
        {ranks.map((rank) => (
          <div className="chess__rank" role="row" key={rank}>
            {files.map((file) => {
              const sq = file + rank;
              const piece = board[sq];
              const cls = [
                "chess__sq",
                (FILES.indexOf(file) + rank) % 2 === 0 ? "is-dark" : "is-light",
                selected === sq && "is-selected",
                hint === sq && "is-hint",
                targets.includes(sq) && (piece ? "is-capture" : "is-target"),
                last && (last.slice(0, 2) === sq || last.slice(2, 4) === sq) && "is-last",
                status?.check && piece === (toMove === "w" ? "K" : "k") && "is-check",
              ].filter(Boolean).join(" ");
              const label = piece ? `${sq}, ${piece === piece.toUpperCase() ? "white" : "black"} ${NAME[piece.toLowerCase()]}` : sq;
              return (
                <button type="button" role="gridcell" key={sq} className={cls} aria-label={label} onClick={() => onSquare(sq)}>
                  {piece && (
                    <span className={`chess__piece ${piece === piece.toUpperCase() ? "is-white" : "is-black"}`} aria-hidden="true">
                      {GLYPH[piece.toLowerCase()]}{"︎"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="puzzle__panel">
        <p>
          <span className={`puzzle__side is-${player}`} aria-hidden="true" />
          {player === "w" ? "White" : "Black"} to move &middot; mate in {puzzle.mate}
        </p>
        <p className={`puzzle__status is-${phase}`} role="status">{message}</p>
        <div className="puzzle__actions">
          <button type="button" onClick={() => start(randomPuzzle(puzzle))} disabled={!ready}>
            {phase === "solved" ? "Next" : "New"}
          </button>
          <button type="button" onClick={showHint} disabled={!myTurn || !!hint}>Hint</button>
          <span className="puzzle__count">Solved: {solved}</span>
        </div>
      </div>
    </div>
  );
}
