// WebAssembly bridge for the annihilator chess engine.
//
// Replaces the engine's stdin UCI loop (src/main.cpp, src/uci/uci.cpp) with
// functions the browser can call:
//   anni_command(line) -> runs one UCI command, returns what it printed
//   anni_status()      -> describes the current position for the board UI
//   anni_defences_lose(n) -> exhaustive puzzle check (see below)
//
// Built by engine/build.sh; output goes to public/engine/.

#include <algorithm>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

#include "chess/attacks.hpp"
#include "chess/legality.hpp"
#include "chess/movegen.hpp"
#include "uci/book.hpp"
#include "uci/commands.hpp"

namespace {

uci::UciState state;
std::string out_buffer;

std::string square_name(chess::Square sq) {
    std::string s;
    s.push_back(char('a' + chess::f_of(sq)));
    s.push_back(char('1' + chess::r_of(sq)));
    return s;
}

std::string move_name(chess::Move m) {
    std::string s = square_name(chess::from(m)) + square_name(chess::to(m));
    if (chess::flags(m) & chess::PROMO) {
        switch ((chess::PieceType)chess::promo(m)) {
            case chess::KNIGHT: s.push_back('n'); break;
            case chess::BISHOP: s.push_back('b'); break;
            case chess::ROOK:   s.push_back('r'); break;
            default:            s.push_back('q'); break;
        }
    }
    return s;
}

// Exhaustive mate search over legal moves (no pruning), used to check puzzle
// answers exactly rather than trusting a pruned search.
bool forced_mate(chess::Position& pos, int n);

bool all_defences_lose(chess::Position& pos, int n) {
    std::vector<chess::Move> ms;
    chess::generate_legal(pos, ms);
    if (ms.empty()) return chess::in_check(pos, pos.stm);
    if (n == 0) return false;
    for (chess::Move d : ms) {
        chess::Undo u = chess::do_move(pos, d);
        bool lost = forced_mate(pos, n);
        chess::undo_move(pos, d, u);
        if (!lost) return false;
    }
    return true;
}

bool forced_mate(chess::Position& pos, int n) {
    if (n <= 0) return false;
    std::vector<chess::Move> ms;
    chess::generate_legal(pos, ms);
    for (chess::Move m : ms) {
        chess::Undo u = chess::do_move(pos, m);
        bool ok = all_defences_lose(pos, n - 1);
        chess::undo_move(pos, m, u);
        if (ok) return true;
    }
    return false;
}

} // namespace

extern "C" {

void anni_init() {
    chess::init_attack_tables();
    uci::book::init();
    uci::handle_command(state, "setoption name Hash value 16");
    uci::handle_command(state, "ucinewgame");
}

const char* anni_command(const char* line) {
    std::ostringstream captured;
    std::streambuf* previous = std::cout.rdbuf(captured.rdbuf());
    uci::handle_command(state, line);
    std::cout.rdbuf(previous);
    out_buffer = captured.str();
    return out_buffer.c_str();
}

// Format: "<fen>|<legal moves, space separated>|<in check 0/1>|<repetitions>"
const char* anni_status() {
    std::vector<chess::Move> moves;
    chess::generate_legal(state.pos, moves);

    std::string legal;
    for (chess::Move m : moves) {
        if (!legal.empty()) legal.push_back(' ');
        legal += move_name(m);
    }

    const bool check = chess::in_check(state.pos, state.pos.stm);
    const auto reps = std::count(state.position_keys.begin(),
                                 state.position_keys.end(), state.pos.key);

    out_buffer = state.pos.fen() + "|" + legal + "|" + (check ? "1" : "0") +
                 "|" + std::to_string(reps);
    return out_buffer.c_str();
}

// 1 if the side to move (the defender) is mated, or loses to forced mate
// within n more moves of the attacker, whatever it plays.
int anni_defences_lose(int n) {
    return all_defences_lose(state.pos, n) ? 1 : 0;
}

} // extern "C"
