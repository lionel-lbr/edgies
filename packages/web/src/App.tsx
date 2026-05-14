import { createGame } from "@edgies/core";
import type React from "react";

export function App(): React.JSX.Element {
  const game = createGame();

  return (
    <main className="app-shell">
      <section className="status-panel" aria-labelledby="title">
        <p className="eyebrow">Edgies prototype</p>
        <h1 id="title">Edge control starts here.</h1>
        <dl>
          <div>
            <dt>Current player</dt>
            <dd>{game.currentPlayer}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{game.status.kind}</dd>
          </div>
          <div>
            <dt>Scores</dt>
            <dd>
              RED {game.scores.RED} / BLUE {game.scores.BLUE}
            </dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
