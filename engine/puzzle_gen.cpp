// Generates mate puzzles for the site from annihilator self-play.
//
// 1. Plays noisy self-play games (random openings, occasional random moves,
//    otherwise a shallow annihilator search) so tactical chances come up.
//    Positions where the attacker is already far ahead, or that are bare
//    endgames, are skipped.
// 2. Whenever annihilator's search reports a forced mate in 2 or 3 for the
//    side to move, the position becomes a candidate.
// 3. Each candidate is re-checked by an exhaustive mate solver over legal
//    moves only (no pruning), and kept only if:
//      - mate in exactly N is forced (no shorter mate exists), and
//      - exactly one first move forces it.
//
// Output: JSON array of {"fen","mate","first"} on stdout.
// Built and run by engine/gen_puzzles.sh.

#include <cstdio>
#include <random>
#include <set>
#include <string>
#include <vector>

#include "chess/attacks.hpp"
#include "chess/legality.hpp"
#include "chess/movegen.hpp"
#include "search/search.hpp"

using namespace chess;

static constexpr int MATE = 900'000;

static std::string sq_name(Square s) {
    return {char('a' + f_of(s)), char('1' + r_of(s))};
}

static std::string uci(Move m) {
    std::string s = sq_name(from(m)) + sq_name(to(m));
    if (flags(m) & PROMO) {
        switch ((PieceType)promo(m)) {
            case KNIGHT: s += 'n'; break;
            case BISHOP: s += 'b'; break;
            case ROOK:   s += 'r'; break;
            default:     s += 'q'; break;
        }
    }
    return s;
}

static bool checkmated(Position& pos) {
    std::vector<Move> ms;
    generate_legal(pos, ms);
    return ms.empty() && in_check(pos, pos.stm);
}

// Can the side to move force mate within n of its own moves? Exhaustive.
static bool forced_mate(Position& pos, int n);

// After the attacker's move: does every defence lose within n more attacker moves?
static bool all_defences_lose(Position& pos, int n) {
    std::vector<Move> ms;
    generate_legal(pos, ms);
    if (ms.empty()) return in_check(pos, pos.stm);  // mate yes, stalemate no
    if (n == 0) return false;
    for (Move d : ms) {
        Undo u = do_move(pos, d);
        bool lost = forced_mate(pos, n);
        undo_move(pos, d, u);
        if (!lost) return false;
    }
    return true;
}

static bool forced_mate(Position& pos, int n) {
    if (n <= 0) return false;
    std::vector<Move> ms;
    generate_legal(pos, ms);
    for (Move m : ms) {
        Undo u = do_move(pos, m);
        bool ok = all_defences_lose(pos, n - 1);
        undo_move(pos, m, u);
        if (ok) return true;
    }
    return false;
}

// Returns the unique first move forcing mate in exactly n, or NO_MOVE.
static Move unique_solution(Position& pos, int n) {
    if (forced_mate(pos, n - 1)) return NO_MOVE;  // a shorter mate exists
    std::vector<Move> ms;
    generate_legal(pos, ms);
    Move found = NO_MOVE;
    for (Move m : ms) {
        Undo u = do_move(pos, m);
        bool ok = all_defences_lose(pos, n - 1);
        undo_move(pos, m, u);
        if (ok) {
            if (found != NO_MOVE) return NO_MOVE;  // more than one solution
            found = m;
        }
    }
    return found;
}

int main(int argc, char** argv) {
    const int want2 = argc > 1 ? std::atoi(argv[1]) : 40;
    const int want3 = argc > 2 ? std::atoi(argv[2]) : 20;
    const int max_games = argc > 3 ? std::atoi(argv[3]) : 4000;

    init_attack_tables();
    search::set_hash_mb(16);

    std::set<std::string> seen;
    std::vector<std::string> out;
    int got2 = 0, got3 = 0;

    for (int g = 0; g < max_games && (got2 < want2 || got3 < want3); ++g) {
        std::mt19937 rng(1000 + g);
        search::new_game();
        Position pos;
        pos.set_fen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");

        const int opening = 4 + (int)(rng() % 7);
        for (int ply = 0; ply < 160; ++ply) {
            std::vector<Move> ms;
            generate_legal(pos, ms);
            if (ms.empty()) break;

            if (ply >= 10) {
                search::Limits lim;
                lim.depth = 5;
                search::Result r = search::think(pos, lim);
                // Skip positions that are already lopsided: the puzzle should
                // be the tactic, not a huge material edge.
                const int edge = pos.material_cp[pos.stm] - pos.material_cp[~pos.stm];
                if (r.score >= MATE - 1000 && edge <= 400 && pos.phase_units >= 6) {
                    const int n = (MATE - r.score + 1) / 2;
                    if ((n == 2 && got2 < want2) || (n == 3 && got3 < want3)) {
                        Move sol = unique_solution(pos, n);
                        std::string key = pos.fen();
                        key = key.substr(0, key.find(' ', key.find(' ') + 1));
                        if (sol != NO_MOVE && seen.insert(key).second) {
                            out.push_back("  {\"fen\": \"" + pos.fen() + "\", \"mate\": " +
                                          std::to_string(n) + ", \"first\": \"" + uci(sol) + "\"}");
                            (n == 2 ? got2 : got3)++;
                            std::fprintf(stderr, "game %d: mate in %d (%d/%d, %d/%d)\n",
                                         g, n, got2, want2, got3, want3);
                            break;  // one puzzle per game keeps the set varied
                        }
                    }
                }
            }

            Move pick;
            if (ply < opening || rng() % 100 < 6) {
                pick = ms[rng() % ms.size()];
            } else {
                search::Limits lim;
                lim.depth = 2 + (int)(rng() % 3);
                pick = search::think(pos, lim).best;
                if (pick == NO_MOVE) pick = ms[0];
            }
            do_move(pos, pick);
            if (pos.halfmove_clock >= 100) break;
        }
    }

    std::printf("[\n");
    for (size_t i = 0; i < out.size(); ++i)
        std::printf("%s%s\n", out[i].c_str(), i + 1 < out.size() ? "," : "");
    std::printf("]\n");
    return 0;
}
