import random
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

ADJACENCY = {
    "a1": ["a2", "b1", "b2"],
    "b1": ["a1", "c1", "b2"],
    "c1": ["b1", "c2", "b2"],
    "a2": ["a1", "a3", "b2"],
    "b2": ["a1", "a2", "a3", "b1", "b3", "c1", "c2", "c3"],
    "c2": ["c1", "c3", "b2"],
    "a3": ["a2", "b3", "b2"],
    "b3": ["a3", "c3", "b2"],
    "c3": ["b3", "c2", "b2"],
}

WINNING_LINES = [
    ["a1", "b1", "c1"], ["a2", "b2", "c2"], ["a3", "b3", "c3"],
    ["a1", "a2", "a3"], ["b1", "b2", "b3"], ["c1", "c2", "c3"],
    ["a1", "b2", "c3"], ["c1", "b2", "a3"]
]

def check_winner(board):
    for line in WINNING_LINES:
        a, b, c = line
        if board[a] and board[a] == board[b] == board[c]:
            return board[a]
    return None

def get_valid_moves(board, player):
    moves = []
    for pos, current_owner in board.items():
        if current_owner == player:
            for neighbor in ADJACENCY[pos]:
                if board[neighbor] is None:
                    moves.append({"from": pos, "to": neighbor})
    return moves


# ==========================================
# 🆕 OUTILS DE CALCUL POUR L'ALPHA-BETA
# ==========================================

def evaluate_board(board, ai_player, human_player):
    """ Évalue l'état du plateau quand la profondeur max est atteinte """
    score = 0
    
    # 1. Valoriser énormément le contrôle de la case centrale (b2)
    if board["b2"] == ai_player:
        score += 40
    elif board["b2"] == human_player:
        score -= 40
        
    # 2. Compter les lignes contenant 2 pions alliés et 1 case vide (menace immédiate)
    for line in WINNING_LINES:
        pieces = [board[pos] for pos in line]
        if pieces.count(ai_player) == 2 and pieces.count(None) == 1:
            score += 20
        if pieces.count(human_player) == 2 and pieces.count(None) == 1:
            score -= 25  # Priorité légèrement plus forte sur la défense contre les menaces
            
    return score


def alpha_beta(board, depth, max_depth, alpha, beta, is_maximizing, phase, ai_player, human_player):
    """ Algorithme récursif Minimax avec élagage Alpha-Beta """
    winner = check_winner(board)
    if winner == ai_player:
        return 1000 - depth  # Gagner le plus vite possible
    if winner == human_player:
        return -1000 + depth # Perdre le plus tard possible

    # Condition d'arrêt de la simulation
    if depth >= max_depth:
        return evaluate_board(board, ai_player, human_player)

    current_player = ai_player if is_maximizing else human_player

    # --- SIMULATION EN PHASE PLACEMENT ---
    if phase == "placement":
        empty_cells = [k for k, v in board.items() if v is None]
        if not empty_cells:
            return 0

        if is_maximizing:
            max_eval = -float('inf')
            for cell in empty_cells:
                next_board = board.copy()
                next_board[cell] = current_player
                # Si 6 pions sont posés au total dans la simulation, on passe aux mouvements
                next_phase = "movement" if sum(1 for v in next_board.values() if v is not None) == 6 else "placement"
                
                evaluation = alpha_beta(next_board, depth + 1, max_depth, alpha, beta, False, next_phase, ai_player, human_player)
                max_eval = max(max_eval, evaluation)
                alpha = max(alpha, evaluation)
                if beta <= alpha:
                    break  # Élagage Beta
            return max_eval
        else:
            min_eval = float('inf')
            for cell in empty_cells:
                next_board = board.copy()
                next_board[cell] = current_player
                next_phase = "movement" if sum(1 for v in next_board.values() if v is not None) == 6 else "placement"
                
                evaluation = alpha_beta(next_board, depth + 1, max_depth, alpha, beta, True, next_phase, ai_player, human_player)
                min_eval = min(min_eval, evaluation)
                beta = min(beta, evaluation)
                if beta <= alpha:
                    break  # Élagage Alpha
            return min_eval

    # --- SIMULATION EN PHASE MOUVEMENT ---
    else:
        valid_moves = get_valid_moves(board, current_player)
        if not valid_moves:
            # Si un joueur est bloqué pendant la simulation, il passe son tour
            return alpha_beta(board, depth + 1, max_depth, alpha, beta, not is_maximizing, "movement", ai_player, human_player)

        if is_maximizing:
            max_eval = -float('inf')
            for move in valid_moves:
                next_board = board.copy()
                next_board[move["to"]] = current_player
                next_board[move["from"]] = None
                
                evaluation = alpha_beta(next_board, depth + 1, max_depth, alpha, beta, False, "movement", ai_player, human_player)
                max_eval = max(max_eval, evaluation)
                alpha = max(alpha, evaluation)
                if beta <= alpha:
                    break
            return max_eval
        else:
            min_eval = float('inf')
            for move in valid_moves:
                next_board = board.copy()
                next_board[move["to"]] = current_player
                next_board[move["from"]] = None
                
                evaluation = alpha_beta(next_board, depth + 1, max_depth, alpha, beta, True, "movement", ai_player, human_player)
                min_eval = min(min_eval, evaluation)
                beta = min(beta, evaluation)
                if beta <= alpha:
                    break
            return min_eval


# --- PILOTAGE GENERAL DE L'IA ---
def calculate_ai_move(board, phase, ai_player, human_player, difficulty):
    # --- MODE FACILE ---
    if difficulty == "easy":
        if phase == "placement":
            empty_cells = [k for k, v in board.items() if v is None]
            return random.choice(empty_cells) if empty_cells else None
        else:
            valid_moves = get_valid_moves(board, ai_player)
            return random.choice(valid_moves) if valid_moves else None

    # --- MODE NORMAL ---
    if difficulty == "medium":
        if phase == "placement":
            empty_cells = [k for k, v in board.items() if v is None]
            for cell in empty_cells:
                sim = board.copy(); sim[cell] = ai_player
                if check_winner(sim) == ai_player: return cell
            for cell in empty_cells:
                sim = board.copy(); sim[cell] = human_player
                if check_winner(sim) == human_player: return cell
            if "b2" in empty_cells: return "b2"
            return random.choice(empty_cells) if empty_cells else None
        else:
            valid_moves = get_valid_moves(board, ai_player)
            if not valid_moves: return None
            for m in valid_moves:
                sim = board.copy(); sim[m["to"]] = ai_player; sim[m["from"]] = None
                if check_winner(sim) == ai_player: return m
            human_moves = get_valid_moves(board, human_player)
            for hm in human_moves:
                sim = board.copy(); sim[hm["to"]] = human_player; sim[hm["from"]] = None
                if check_winner(sim) == human_player:
                    block = next((m for m in valid_moves if m["to"] == hm["to"]), None)
                    if block: return block
            return random.choice(valid_moves)

    # ==========================================
    # 🆕 MODE DIFFICILE (ALPHA-BETA)
    # ==========================================
    if difficulty == "hard":
        if phase == "placement":
            empty_cells = [k for k, v in board.items() if v is None]
            if not empty_cells: return None
            
            best_score = -float('inf')
            best_cell = empty_cells[0]
            
            for cell in empty_cells:
                next_board = board.copy()
                next_board[cell] = ai_player
                next_phase = "movement" if sum(1 for v in next_board.values() if v is not None) == 6 else "placement"
                
                # Simulation sur 6 coups max en placement (suffisant pour voir la fin de la phase)
                score = alpha_beta(next_board, 1, 6, -float('inf'), float('inf'), False, next_phase, ai_player, human_player)
                if score > best_score:
                    best_score = score
                    best_cell = cell
            return best_cell
            
        else:
            valid_moves = get_valid_moves(board, ai_player)
            if not valid_moves: return None
            
            best_score = -float('inf')
            best_move = valid_moves[0]
            
            for move in valid_moves:
                next_board = board.copy()
                next_board[move["to"]] = ai_player
                next_board[move["from"]] = None
                
                # Simulation sur 7 coups à l'avance pour être imbattable tout en restant fluide (< 100ms)
                score = alpha_beta(next_board, 1, 7, -float('inf'), float('inf'), False, "movement", ai_player, human_player)
                if score > best_score:
                    best_score = score
                    best_move = move
            return best_move


@app.route('/api/ai-move', methods=['POST'])
def ai_move_endpoint():
    data = request.get_json()
    board = data.get("board")
    phase = data.get("phase")
    ai_player = data.get("ai_player", "O")
    human_player = data.get("human_player", "X")
    difficulty = data.get("difficulty", "medium")

    chosen_move = calculate_ai_move(board, phase, ai_player, human_player, difficulty)
    return jsonify({"move": chosen_move})

if __name__ == '__main__':
    app.run(debug=True, port=5000)