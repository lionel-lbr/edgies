import type React from "react";
import { useState } from "react";

import { GameScreen } from "./components/GameScreen";
import { StartScreen } from "./components/StartScreen";
import type { GamePhase, StartGameOptions } from "./types";

export function App(): React.JSX.Element {
  const [phase, setPhase] = useState<GamePhase>("start");
  const [gameOptions, setGameOptions] = useState<StartGameOptions | null>(null);

  if (phase === "playing" && gameOptions !== null) {
    return (
      <GameScreen
        onQuitGame={() => {
          setPhase("start");
        }}
        options={gameOptions}
      />
    );
  }

  return (
    <StartScreen
      onStart={(options) => {
        setGameOptions(options);
        setPhase("playing");
      }}
    />
  );
}
