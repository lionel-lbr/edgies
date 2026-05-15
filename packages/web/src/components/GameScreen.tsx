import type React from "react";

import { useLocalGame } from "../hooks/useLocalGame";
import type { StartGameOptions } from "../types";
import { Board } from "./Board";
import { MoveHistory } from "./MoveHistory";
import { ScorePanel } from "./ScorePanel";

type GameScreenProps = {
  readonly options: StartGameOptions;
  readonly onQuitGame: () => void;
};

export function GameScreen({ options, onQuitGame }: GameScreenProps): React.JSX.Element {
  const { game, isAiThinking, canClickEdges, legalMoves, playEdge, resetGame } =
    useLocalGame(options);
  const isFinished = game.status === "FINISHED";

  return (
    <main className="game-screen">
      <header className="game-header">
        <div>
          <p className="eyebrow">Edgies</p>
          <h1>{options.mode === "human-vs-ai" ? "Local: human vs AI" : "Local: human vs human"}</h1>
        </div>
        <button
          className="secondary-button"
          onClick={isFinished ? resetGame : onQuitGame}
          type="button"
        >
          {isFinished ? "New game" : "Quit game"}
        </button>
      </header>

      <div className="game-layout">
        <Board
          disabled={!canClickEdges}
          game={game}
          legalMoves={legalMoves}
          onEdgeClick={playEdge}
        />
        <aside className="side-panel">
          <ScorePanel game={game} isAiThinking={isAiThinking} />
          <MoveHistory moves={game.moveHistory} />
        </aside>
      </div>
    </main>
  );
}
