import type React from "react";
import { useState } from "react";

import { GameScreen } from "./components/GameScreen";
import { RemoteGameScreen } from "./components/RemoteGameScreen";
import { StartScreen } from "./components/StartScreen";
import type { GamePhase, RemoteGameOptions, StartGameOptions } from "./types";

export function App(): React.JSX.Element {
  const [phase, setPhase] = useState<GamePhase>("start");
  const [gameOptions, setGameOptions] = useState<StartGameOptions | null>(null);
  const [remoteOptions, setRemoteOptions] = useState<RemoteGameOptions | null>(null);

  if (phase === "local" && gameOptions !== null) {
    return (
      <GameScreen
        onQuitGame={() => {
          setPhase("start");
        }}
        options={gameOptions}
      />
    );
  }

  if (phase === "remote" && remoteOptions !== null) {
    return (
      <RemoteGameScreen
        onQuitGame={() => {
          setPhase("start");
        }}
        options={remoteOptions}
      />
    );
  }

  return (
    <StartScreen
      onStart={(options) => {
        setGameOptions(options);
        setPhase("local");
      }}
      onStartRemote={(options) => {
        setRemoteOptions(options);
        setPhase("remote");
      }}
    />
  );
}
