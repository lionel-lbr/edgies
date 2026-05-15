import type React from "react";
import { useState } from "react";

import type { GameMode, StartGameOptions } from "../types";

type StartScreenProps = {
  readonly onStart: (options: StartGameOptions) => void;
};

const GRID_SIZES = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export function StartScreen({ onStart }: StartScreenProps): React.JSX.Element {
  const [mode, setMode] = useState<GameMode>("human-vs-human");
  const [width, setWidth] = useState(4);
  const [height, setHeight] = useState(4);
  const [aiDifficulty, setAiDifficulty] = useState<StartGameOptions["aiDifficulty"]>("easy");

  return (
    <main className="start-screen">
      <section className="start-panel" aria-labelledby="game-title">
        <p className="eyebrow">Edge control strategy</p>
        <h1 id="game-title">Edgies</h1>

        <form
          className="start-form"
          onSubmit={(event) => {
            event.preventDefault();
            onStart({ mode, width, height, aiDifficulty });
          }}
        >
          <fieldset>
            <legend>Mode</legend>
            <label>
              <input
                checked={mode === "human-vs-human"}
                name="mode"
                onChange={() => {
                  setMode("human-vs-human");
                }}
                type="radio"
              />
              Local: human vs human
            </label>
            <label>
              <input
                checked={mode === "human-vs-ai"}
                name="mode"
                onChange={() => {
                  setMode("human-vs-ai");
                }}
                type="radio"
              />
              Local: human vs AI
            </label>
          </fieldset>

          <div className="form-grid">
            <label>
              Grid width
              <select
                aria-label="Grid width"
                onChange={(event) => {
                  setWidth(Number(event.target.value));
                }}
                value={width}
              >
                {GRID_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Grid height
              <select
                aria-label="Grid height"
                onChange={(event) => {
                  setHeight(Number(event.target.value));
                }}
                value={height}
              >
                {GRID_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {mode === "human-vs-ai" ? (
            <label>
              AI difficulty
              <select
                aria-label="AI difficulty"
                onChange={(event) => {
                  setAiDifficulty(event.target.value as StartGameOptions["aiDifficulty"]);
                }}
                value={aiDifficulty}
              >
                <option value="easy">easy</option>
                <option value="medium">medium</option>
                <option value="difficult">difficult</option>
              </select>
            </label>
          ) : null}

          <button type="submit">Start game</button>
        </form>
      </section>
    </main>
  );
}
