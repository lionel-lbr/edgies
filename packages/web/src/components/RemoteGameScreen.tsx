import type React from "react";

import { useRemoteGame } from "../hooks/useRemoteGame";
import type { RemoteGameOptions } from "../types";
import { Board } from "./Board";
import { MoveHistory } from "./MoveHistory";
import { ScorePanel } from "./ScorePanel";

type RemoteGameScreenProps = {
  readonly options: RemoteGameOptions;
  readonly onQuitGame: () => void;
};

export function RemoteGameScreen({
  options,
  onQuitGame,
}: RemoteGameScreenProps): React.JSX.Element {
  const { connectionStatus, roomId, player, game, errors, legalMoves, canClickEdges, playEdge } =
    useRemoteGame(options);

  return (
    <main className="game-screen">
      <header className="game-header">
        <div>
          <p className="eyebrow">Edgies</p>
          <h1>Remote human vs human</h1>
        </div>
        <button className="secondary-button" onClick={onQuitGame} type="button">
          Quit game
        </button>
      </header>

      <div className="game-layout">
        {game === null ? (
          <section className="remote-waiting" aria-label="Remote game state">
            Waiting for server game state.
          </section>
        ) : (
          <Board
            disabled={!canClickEdges}
            game={game}
            legalMoves={legalMoves}
            onEdgeClick={playEdge}
          />
        )}

        <aside className="side-panel">
          <section className="score-panel" aria-label="Remote connection">
            <div>
              <span>Connection</span>
              <strong>{connectionStatus}</strong>
            </div>
            <div>
              <span>Room id</span>
              <strong>{roomId ?? "None"}</strong>
            </div>
            <div>
              <span>Assigned player</span>
              <strong>{player ?? "None"}</strong>
            </div>
          </section>

          {game === null ? null : <ScorePanel game={game} isAiThinking={false} />}
          {errors.length === 0 ? null : (
            <section className="remote-errors" aria-label="Remote errors">
              {errors.map((error, index) => (
                <p key={`${error}-${String(index)}`}>{error}</p>
              ))}
            </section>
          )}
          <MoveHistory moves={game?.moveHistory ?? []} />
        </aside>
      </div>
    </main>
  );
}
