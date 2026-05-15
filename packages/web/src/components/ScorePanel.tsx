import type { GameState } from "@edgies/core";
import type React from "react";

type ScorePanelProps = {
  readonly game: GameState;
  readonly isAiThinking: boolean;
};

export function ScorePanel({ game, isAiThinking }: ScorePanelProps): React.JSX.Element {
  return (
    <section className="score-panel" aria-label="Game status">
      <div>
        <span>Current player</span>
        <strong>{game.status === "FINISHED" ? "Game over" : game.currentPlayer}</strong>
      </div>
      <div>
        <span>RED score</span>
        <strong>{game.scores.RED}</strong>
      </div>
      <div>
        <span>BLUE score</span>
        <strong>{game.scores.BLUE}</strong>
      </div>
      <div>
        <span>Status</span>
        <strong>{statusText(game, isAiThinking)}</strong>
      </div>
    </section>
  );
}

function statusText(game: GameState, isAiThinking: boolean): string {
  if (isAiThinking) {
    return "AI thinking";
  }

  if (game.status === "FINISHED") {
    if (game.winner === "DRAW") {
      return "Draw";
    }

    return `${game.winner ?? "No one"} wins`;
  }

  return "Playing";
}
