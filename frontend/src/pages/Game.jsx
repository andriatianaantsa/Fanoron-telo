import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Board from "../components/Board";

const API_URL = 'http://127.0.0.1:5000/api';

const initialBoard = {
  a1: null, b1: null, c1: null,
  a2: null, b2: null, c2: null,
  a3: null, b3: null, c3: null,
};

const playerLabels = { X: "Noir", O: "Blanc" };

const adjacency = {
  a1: ["a2", "b1", "b2"],
  b1: ["a1", "c1", "b2"],
  c1: ["b1", "c2", "b2"],
  a2: ["a1", "a3", "b2"],
  b2: ["a1", "a2", "a3", "b1", "b3", "c1", "c2", "c3"],
  c2: ["c1", "c3", "b2"],
  a3: ["a2", "b3", "b2"],
  b3: ["a3", "c3", "b2"],
  c3: ["b3", "c2", "b2"],
};

const winningLines = [
  ["a1", "b1", "c1"], ["a2", "b2", "c2"], ["a3", "b3", "c3"],
  ["a1", "a2", "a3"], ["b1", "b2", "b3"], ["c1", "c2", "c3"],
  ["a1", "b2", "c3"], ["c1", "b2", "a3"],
];

const getActionBtnStyle = (isDisabled) => ({
    padding: "8px 18px",
    fontSize: "13px",
    fontWeight: "600",
    cursor: isDisabled ? "not-allowed" : "pointer",
    opacity: isDisabled ? 0.4 : 1,
    border: "1px solid #a07850",
    borderRadius: "20px",
    backgroundColor: "#fff",
    color: "#a07850",
    boxShadow: isDisabled ? "none" : "0 2px 5px rgba(160, 120, 80, 0.15)",
    transition: "all 0.2s ease",
    display: "flex",
    alignItems: "center",
    gap: "6px"
  });

function checkWinner(board) {
  for (const line of winningLines) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[b] === board[c]) {
      return { player: board[a], line };
    }
  }
  return null;
}

export default function Game() {
  const navigate   = useNavigate();
  const location   = useLocation();
  const mode       = location.state?.mode ?? "pvp";
  
  // 🆕 CENTRALISATION : Un seul historique contenant tous les états critiques à chaque tour
  const [history, setHistory] = useState([
    {
      board: initialBoard,
      currentPlayer: "X",
      phase: "placement",
      placedPieces: { X: 0, O: 0 }
    }
  ]);
  const [step, setStep]                   = useState(0); // Index du coup actuel
  const [selected, setSelected]           = useState(null);
  const [difficulty, setDifficulty]       = useState("medium");
  const [isGameStarted, setIsGameStarted] = useState(false);

  // 🆕 EXTRACTION DES ÉTATS COURANTS : On lit directement dans l'historique selon l'étape actuelle
  const currentSnapshot = history[step];
  const board           = currentSnapshot.board;
  const currentPlayer   = currentSnapshot.currentPlayer;
  const phase           = currentSnapshot.phase;
  const placedPieces     = currentSnapshot.placedPieces;

  const result = checkWinner(board);
  const winner = result ? result.player : null;
  const winLine = result ? result.line : [];

  useEffect(() => {
    if (mode === "eve" && !isGameStarted) return;

    const isAiTurn = (mode === "pve" && currentPlayer === "O") || (mode === "eve");
    
    if (isAiTurn && !winner) {
      const timer = setTimeout(() => {
        makeAiMove();
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [currentPlayer, mode, winner, isGameStarted]);

  const makeAiMove = async () => {
    const aiPlayer = currentPlayer;
    const opponentPlayer = aiPlayer === "X" ? "O" : "X";

    try {
      const response = await fetch(`${API_URL}/ai-move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ board, phase, ai_player: aiPlayer, human_player: opponentPlayer, difficulty })
      });

      const data = await response.json();
      const aiMove = data.move;

      if (!aiMove) {
        // IA Bloquée -> On ajoute un état où le tour passe à l'adversaire
        const nextHistory = history.slice(0, step + 1);
        setHistory([...nextHistory, { board, currentPlayer: opponentPlayer, phase, placedPieces }]);
        setStep(nextHistory.length);
        return;
      }

      const nextHistory = history.slice(0, step + 1);

      if (phase === "placement") {
        const position = aiMove;
        const newBoard = { ...board, [position]: aiPlayer };
        const newPlaced = { ...placedPieces, [aiPlayer]: placedPieces[aiPlayer] + 1 };
        const nextPhase = (newPlaced.X + newPlaced.O === 6) ? "movement" : "placement";

        setHistory([...nextHistory, { board: newBoard, currentPlayer: opponentPlayer, phase: nextPhase, placedPieces: newPlaced }]);
        setStep(nextHistory.length);
      } else {
        const { from, to } = aiMove;
        const newBoard = { ...board, [to]: aiPlayer, [from]: null };
        
        setHistory([...nextHistory, { board: newBoard, currentPlayer: opponentPlayer, phase: "movement", placedPieces }]);
        setStep(nextHistory.length);
      }
    } catch (error) {
      console.error("Erreur de communication avec l'IA Python :", error);
    }
  };

  const handleNodeClick = (position) => {
    if (winner) return;
    if (mode === "eve") return;
    if (mode === "pve" && currentPlayer === "O") return;

    const nextHistory = history.slice(0, step + 1);

    if (phase === "placement") {
      if (board[position] !== null) return;

      const newBoard = { ...board, [position]: currentPlayer };
      const newPlaced = { ...placedPieces, [currentPlayer]: placedPieces[currentPlayer] + 1 };
      const nextPhase = (newPlaced.X + newPlaced.O === 6) ? "movement" : "placement";
      const nextPlayer = (currentPlayer === "X" ? "O" : "X");

      setHistory([...nextHistory, { board: newBoard, currentPlayer: nextPlayer, phase: nextPhase, placedPieces: newPlaced }]);
      setStep(nextHistory.length);
      return;
    }

    if (board[position] === currentPlayer) {
      setSelected(position);
      return;
    }

    if (selected && board[position] === null && adjacency[selected].includes(position)) {
      const newBoard = { ...board, [position]: currentPlayer, [selected]: null };
      const nextPlayer = (currentPlayer === "X" ? "O" : "X");

      setHistory([...nextHistory, { board: newBoard, currentPlayer: nextPlayer, phase: "movement", placedPieces }]);
      setStep(nextHistory.length);
      setSelected(null);
    }
  };

  // 🆕 FONCTION UNDO (ANNULER)
  const handleUndo = () => {
    setSelected(null);
    if (mode === "pve") {
      if (step >= 2) setStep(step - 2); // Recule du coup du Bot + du coup du Joueur
      else if (step === 1) setStep(0);
    } else {
      if (step >= 1) setStep(step - 1); // Recule d'un seul coup (PvP ou EvE)
    }
  };

  // 🆕 FONCTION REDO (RÉTABLIR)
  const handleRedo = () => {
    setSelected(null);
    if (mode === "pve") {
      if (step + 2 < history.length) setStep(step + 2); // Avance du coup du Joueur + du coup du Bot
    } else {
      if (step + 1 < history.length) setStep(step + 1); // Avance d'un seul coup
    }
  };

  const resetGame = () => {
    setHistory([{ board: initialBoard, currentPlayer: "X", phase: "placement", placedPieces: { X: 0, O: 0 } }]);
    setStep(0);
    setSelected(null);
    setIsGameStarted(false);
  };

  const modeLabel = { pvp: "Humain vs Humain", pve: "Humain vs IA", eve: "IA vs IA" }[mode];

  const getAiBtnStyle = (level) => ({
    padding: "6px 14px",
    fontSize: "12px",
    fontWeight: "bold",
    cursor: "pointer",
    border: "1px solid #a07850",
    borderRadius: "20px",
    backgroundColor: difficulty === level ? "#a07850" : "transparent",
    color: difficulty === level ? "#fff" : "#a07850",
    transition: "all 0.2s ease",
    margin: "0 4px"
  });

  return (
    <div className="game">
      <div className="game__header">
        <h1 className="game__title">Fanoron-Telo</h1>
        <p style={{ fontSize: "11px", color: "#a07850", letterSpacing: "3px", textTransform: "uppercase", marginTop: "4px" }}>
          {modeLabel}
        </p>

        {(mode === "pve" || mode === "eve") && (
          <div className="game__difficulty" style={{ marginTop: "12px", display: "flex", justifyContent: "center", alignItems: "center" }}>
            <button style={getAiBtnStyle("easy")} onClick={() => setDifficulty("easy")}>Facile</button>
            <button style={getAiBtnStyle("medium")} onClick={() => setDifficulty("medium")}>Normal</button>
            <button style={getAiBtnStyle("hard")} onClick={() => setDifficulty("hard")}>Difficile</button>
            
            {mode === "eve" && !isGameStarted && (
              <button 
                onClick={() => setIsGameStarted(true)}
                style={{ padding: "6px 16px", fontSize: "12px", fontWeight: "bold", cursor: "pointer", border: "none", borderRadius: "20px", backgroundColor: "#27ae60", color: "#fff", marginLeft: "12px", boxShadow: "0 2px 4px rgba(0,0,0,0.15)" }}
              >
                ▶ Lancer le combat
              </button>
            )}
          </div>
        )}
      </div>

      {winner ? (
        <div className="game__winner" style={{ margin: "15px 0", fontSize: "18px", color: "#27ae60", fontWeight: "bold" }}>
          🏆 Victoire : Joueur {playerLabels[winner]}
        </div>
      ) : (
        <div className="game__status">
          {mode === "eve" && !isGameStarted ? (
            <span style={{ color: "#e67e22", fontWeight: "bold" }}>
              En attente — Choisissez le niveau puis lancez le match
            </span>
          ) : (
            <>
              <span>
                Phase : <span className="game__badge">{phase === "placement" ? "Placement" : "Mouvement"}</span>
              </span>
              {" | "}
              <span>
                Tour : <span className="game__player">Joueur {playerLabels[currentPlayer]}</span>
              </span>
            </>
          )}
        </div>
      )}

      <div className="game__pions" style={{ fontSize: "13px", color: "#666", marginBottom: "10px" }}>
        {phase === "placement" && (
          <span>Pions posés — Noir : {placedPieces.X}/3 | Blanc : {placedPieces.O}/3</span>
        )}
      </div>

     {/* 🆕 SECTION DES BOUTONS UNDO / REDO STYLISÉS */}
      <div style={{ display: "flex", justifyContent: "center", gap: "12px", marginBottom: "20px" }}>
        <button 
          onClick={handleUndo} 
          disabled={step === 0 || (mode === "pve" && currentPlayer === "O")}
          style={getActionBtnStyle(step === 0 || (mode === "pve" && currentPlayer === "O"))}
          className="game__btn-action"
        >
          <span style={{ fontSize: "14px" }}>↩</span> Annuler
        </button>
        
        <button 
          onClick={handleRedo} 
          disabled={step === history.length - 1 || (mode === "pve" && currentPlayer === "O")}
          style={getActionBtnStyle(step === history.length - 1 || (mode === "pve" && currentPlayer === "O"))}
          className="game__btn-action"
        >
          Rétablir <span style={{ fontSize: "14px" }}>↪</span>
        </button>
      </div>
      <Board
        board={board}
        selected={selected}
        onNodeClick={handleNodeClick}
        winLine={winLine}
      />

      <div className="game__actions">
        <button className="game__btn game__btn--back" onClick={() => navigate("/")}>
          ← Menu
        </button>
        <button className="game__btn" onClick={resetGame}>
          ↺ Recommencer
        </button>
      </div>
    </div>
  );
}