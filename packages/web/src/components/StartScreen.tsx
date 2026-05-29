import type React from "react";
import { useState } from "react";

import type { GameMode, RemoteGameOptions, StartGameOptions, StartMode } from "../types";

type StartScreenProps = {
  readonly onStart: (options: StartGameOptions) => void;
  readonly onStartRemote: (options: RemoteGameOptions) => void;
};

const GRID_SIZES = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const DEFAULT_SERVER_URL = import.meta.env.VITE_EDGIES_API_WS_URL ?? "ws://localhost:3000/ws";

export function StartScreen({ onStart, onStartRemote }: StartScreenProps): React.JSX.Element {
  const [mode, setMode] = useState<StartMode>("human-vs-human");
  const [width, setWidth] = useState(4);
  const [height, setHeight] = useState(4);
  const [aiDifficulty, setAiDifficulty] = useState<StartGameOptions["aiDifficulty"]>("easy");
  const [serverUrl, setServerUrl] = useState(DEFAULT_SERVER_URL);
  const [roomId, setRoomId] = useState("");

  return (
    <main className="start-screen">
      <section className="start-panel" aria-labelledby="game-title">
        <p className="eyebrow">Edge control strategy</p>
        <h1 id="game-title">Edgies</h1>

        <form
          className="start-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (isLocalMode(mode)) {
              onStart({ mode, width, height, aiDifficulty });
            }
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
            <label>
              <input
                checked={mode === "remote-human-vs-human"}
                name="mode"
                onChange={() => {
                  setMode("remote-human-vs-human");
                }}
                type="radio"
              />
              Remote human vs human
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

          {mode === "remote-human-vs-human" ? (
            <>
              <label>
                Server URL
                <input
                  aria-label="Server URL"
                  onChange={(event) => {
                    setServerUrl(event.target.value);
                  }}
                  type="url"
                  value={serverUrl}
                />
              </label>
              <div className="remote-actions">
                <button
                  type="button"
                  onClick={() => {
                    onStartRemote({ action: "create", serverUrl, width, height });
                  }}
                >
                  Create room
                </button>
                <label>
                  Room id
                  <input
                    aria-label="Room id"
                    onChange={(event) => {
                      setRoomId(event.target.value);
                    }}
                    value={roomId}
                  />
                </label>
                <button
                  disabled={roomId.trim().length === 0}
                  type="button"
                  onClick={() => {
                    onStartRemote({ action: "join", serverUrl, roomId: roomId.trim() });
                  }}
                >
                  Join room
                </button>
              </div>
            </>
          ) : (
            <button type="submit">Start game</button>
          )}
        </form>
      </section>
    </main>
  );
}

function isLocalMode(mode: StartMode): mode is GameMode {
  return mode === "human-vs-human" || mode === "human-vs-ai";
}
