import {
  chooseAiMove,
  createGame,
  getLegalMoves,
  playMove,
  type GameState,
  type PlayerId,
} from "@edgies/core";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { GameMode, StartGameOptions } from "../types";

const AI_DELAY_MS = 250;

export type LocalGameController = {
  readonly game: GameState;
  readonly mode: GameMode;
  readonly isAiThinking: boolean;
  readonly canClickEdges: boolean;
  readonly legalMoves: readonly string[];
  readonly playEdge: (edgeId: string) => void;
  readonly resetGame: () => void;
};

export function useLocalGame(options: StartGameOptions): LocalGameController {
  const [game, setGame] = useState(() => createGame(options.width, options.height));
  const [isAiThinking, setIsAiThinking] = useState(false);
  const isHumanVsAi = options.mode === "human-vs-ai";
  const isAiTurn = isHumanVsAi && game.currentPlayer === "BLUE" && game.status === "PLAYING";

  useEffect(() => {
    setGame(createGame(options.width, options.height));
    setIsAiThinking(false);
  }, [options.width, options.height, options.mode, options.aiDifficulty]);

  useEffect(() => {
    if (!isAiTurn) {
      return undefined;
    }

    setIsAiThinking(true);

    const timer = window.setTimeout(() => {
      setGame((currentGame) => {
        if (currentGame.status === "FINISHED" || currentGame.currentPlayer !== "BLUE") {
          return currentGame;
        }

        return playMove(currentGame, chooseAiMove(currentGame, options.aiDifficulty));
      });
      setIsAiThinking(false);
    }, AI_DELAY_MS);

    return () => {
      window.clearTimeout(timer);
      setIsAiThinking(false);
    };
  }, [isAiTurn, options.aiDifficulty]);

  const legalMoves = useMemo(() => getLegalMoves(game), [game]);
  const canClickEdges = game.status === "PLAYING" && !isAiThinking && !isAiTurn;

  const playEdge = useCallback(
    (edgeId: string) => {
      if (!canClickEdges) {
        return;
      }

      setGame((currentGame) => {
        if (!canHumanPlay(currentGame, options.mode)) {
          return currentGame;
        }

        return playMove(currentGame, edgeId);
      });
    },
    [canClickEdges, options.mode],
  );

  const resetGame = useCallback(() => {
    setGame(createGame(options.width, options.height));
    setIsAiThinking(false);
  }, [options.width, options.height]);

  return {
    game,
    mode: options.mode,
    isAiThinking,
    canClickEdges,
    legalMoves,
    playEdge,
    resetGame,
  };
}

function canHumanPlay(game: GameState, mode: GameMode): boolean {
  if (game.status === "FINISHED") {
    return false;
  }

  return mode === "human-vs-human" || isHumanPlayer(game.currentPlayer);
}

function isHumanPlayer(player: PlayerId): boolean {
  return player === "RED";
}
