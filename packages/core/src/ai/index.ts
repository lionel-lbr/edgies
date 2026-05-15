import { NoLegalMovesError } from "../errors.js";
import { getLegalMoves, playMove } from "../game.js";
import type { AiDifficulty, Edge, EdgeId, Face, GameState, PlayerId } from "../types.js";

const DEFAULT_TIME_BUDGET_MS = 500;
const WIN_SCORE = 1_000_000;

type MoveEvaluation = {
  readonly edgeId: EdgeId;
  readonly completedFaces: number;
  readonly scoreSwing: number;
  readonly createsDanger: boolean;
  readonly resultingState: GameState;
};

type SearchContext = {
  readonly aiPlayer: PlayerId;
  readonly deadline: number;
  readonly cache: Map<string, number>;
};

export function chooseAiMove(state: GameState, difficulty: AiDifficulty): string {
  const legalMoves = getLegalMoves(state);

  if (legalMoves.length === 0) {
    throw new NoLegalMovesError();
  }

  if (difficulty === "easy") {
    return chooseEasyMove(legalMoves);
  }

  if (difficulty === "medium") {
    return chooseMediumMove(state, legalMoves);
  }

  return chooseDifficultMove(state, legalMoves);
}

function chooseEasyMove(legalMoves: readonly string[]): string {
  const index = Math.floor(Math.random() * legalMoves.length);
  const move = legalMoves[index];

  if (move === undefined) {
    throw new NoLegalMovesError();
  }

  return move;
}

function chooseMediumMove(state: GameState, legalMoves: readonly string[]): string {
  return rankMoves(state, legalMoves)[0]?.edgeId ?? failNoLegalMoves();
}

function chooseDifficultMove(state: GameState, legalMoves: readonly string[]): string {
  const rankedMoves = rankMoves(state, legalMoves);
  const fallbackMove = rankedMoves[0]?.edgeId ?? failNoLegalMoves();
  const context: SearchContext = {
    aiPlayer: state.currentPlayer,
    deadline: Date.now() + DEFAULT_TIME_BUDGET_MS,
    cache: new Map(),
  };
  const depth = searchDepthForBoard(state);
  let bestMove = fallbackMove;
  let bestScore = Number.NEGATIVE_INFINITY;
  let alpha = Number.NEGATIVE_INFINITY;

  for (const move of rankedMoves) {
    if (isTimeExpired(context)) {
      break;
    }

    const score = minimax(
      move.resultingState,
      depth - 1,
      Number.NEGATIVE_INFINITY,
      Number.POSITIVE_INFINITY,
      context,
    );

    if (score > bestScore) {
      bestScore = score;
      bestMove = move.edgeId;
    }

    alpha = Math.max(alpha, bestScore);
  }

  return bestMove;
}

function minimax(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  context: SearchContext,
): number {
  if (depth <= 0 || state.status === "FINISHED" || isTimeExpired(context)) {
    return evaluateState(state, context.aiPlayer);
  }

  const cacheKey = stateCacheKey(state, depth, context.aiPlayer);
  const cached = context.cache.get(cacheKey);

  if (cached !== undefined) {
    return cached;
  }

  const legalMoves = getLegalMoves(state);

  if (legalMoves.length === 0) {
    return evaluateState(state, context.aiPlayer);
  }

  const maximizing = state.currentPlayer === context.aiPlayer;
  let bestScore = maximizing ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY;

  for (const move of rankMoves(state, legalMoves)) {
    if (isTimeExpired(context)) {
      break;
    }

    const score = minimax(move.resultingState, depth - 1, alpha, beta, context);

    if (maximizing) {
      bestScore = Math.max(bestScore, score);
      alpha = Math.max(alpha, bestScore);
    } else {
      bestScore = Math.min(bestScore, score);
      beta = Math.min(beta, bestScore);
    }

    if (beta <= alpha) {
      break;
    }
  }

  context.cache.set(cacheKey, bestScore);
  return bestScore;
}

function rankMoves(state: GameState, legalMoves: readonly string[]): MoveEvaluation[] {
  const player = state.currentPlayer;

  return legalMoves
    .map((edgeId) => evaluateMove(state, edgeId, player))
    .sort((first, second) => compareMoveEvaluations(first, second));
}

function evaluateMove(state: GameState, edgeId: string, player: PlayerId): MoveEvaluation {
  const beforeScore = state.scores[player];
  const resultingState = playMove(state, edgeId);
  const move = resultingState.moveHistory.at(-1);

  if (move === undefined) {
    throw new Error("AI move evaluation expected playMove to record move history.");
  }

  return {
    edgeId,
    completedFaces: move.completedFaceIds.length,
    scoreSwing: move.scoresAfterMove[player] - beforeScore,
    createsDanger: createsThreeEdgeFaceForOpponent(resultingState),
    resultingState,
  };
}

function compareMoveEvaluations(first: MoveEvaluation, second: MoveEvaluation): number {
  return (
    second.completedFaces - first.completedFaces ||
    second.scoreSwing - first.scoreSwing ||
    Number(first.createsDanger) - Number(second.createsDanger) ||
    first.edgeId.localeCompare(second.edgeId)
  );
}

function createsThreeEdgeFaceForOpponent(stateAfterMove: GameState): boolean {
  return stateAfterMove.board.faces.some((face) => {
    if (isFaceCompleted(stateAfterMove, face)) {
      return false;
    }

    return countPlayedFaceEdges(stateAfterMove, face) === 3;
  });
}

function evaluateState(state: GameState, aiPlayer: PlayerId): number {
  const opponent = otherPlayer(aiPlayer);
  const scoreDifference = state.scores[aiPlayer] - state.scores[opponent];

  if (state.status === "FINISHED") {
    if (state.winner === aiPlayer) {
      return WIN_SCORE + scoreDifference;
    }

    if (state.winner === opponent) {
      return -WIN_SCORE + scoreDifference;
    }
  }

  const aiCapturePotential = immediateCapturePotential(state, aiPlayer);
  const opponentCaptureRisk = immediateCapturePotential(state, opponent);
  const dangerousFaces = countDangerousFaces(state);
  const safeMoves = countSafeMoves(state);
  const sharedEdgeScore = sharedEdgeOwnershipScore(state, aiPlayer);

  return (
    scoreDifference * 100 +
    aiCapturePotential * 35 -
    opponentCaptureRisk * 40 -
    dangerousFaces * 12 +
    safeMoves * 3 +
    sharedEdgeScore * 2
  );
}

function immediateCapturePotential(state: GameState, player: PlayerId): number {
  return state.board.faces.reduce((total, face) => {
    if (isFaceCompleted(state, face)) {
      return total;
    }

    const playedEdges = countPlayedFaceEdges(state, face);

    if (playedEdges !== face.edgeIds.length - 1) {
      return total;
    }

    return total + scoreSwingForFaceCapture(state, face, player);
  }, 0);
}

function countDangerousFaces(state: GameState): number {
  return state.board.faces.filter(
    (face) => !isFaceCompleted(state, face) && countPlayedFaceEdges(state, face) === 3,
  ).length;
}

function countSafeMoves(state: GameState): number {
  return getLegalMoves(state).filter(
    (move) => !createsThreeEdgeFaceForOpponent(playMove(state, move)),
  ).length;
}

function sharedEdgeOwnershipScore(state: GameState, player: PlayerId): number {
  return state.board.edges.reduce((total, edge) => {
    if (edge.adjacentFaceIds.length < 2) {
      return total;
    }

    if (edge.owner === player) {
      return total + 1;
    }

    if (edge.owner !== null) {
      return total - 1;
    }

    return total;
  }, 0);
}

function scoreSwingForFaceCapture(state: GameState, face: Face, player: PlayerId): number {
  return face.edgeIds.reduce((swing, edgeId) => {
    const edge = findEdge(state, edgeId);

    if (edge.owner === player) {
      return swing;
    }

    if (edge.owner === null) {
      return swing + 1;
    }

    return swing + 2;
  }, 0);
}

function countPlayedFaceEdges(state: GameState, face: Face): number {
  return face.edgeIds.filter((edgeId) => findEdge(state, edgeId).played).length;
}

function isFaceCompleted(state: GameState, face: Face): boolean {
  return face.edgeIds.every((edgeId) => findEdge(state, edgeId).played);
}

function findEdge(state: GameState, edgeId: string): Edge {
  const edge = state.board.edges.find((candidate) => candidate.id === edgeId);

  if (edge === undefined) {
    throw new Error(`AI referenced an unknown edge: ${edgeId}`);
  }

  return edge;
}

function searchDepthForBoard(state: GameState): number {
  const legalMoveCount = getLegalMoves(state).length;
  const area = state.board.width * state.board.height;

  if (area <= 2) {
    return legalMoveCount;
  }

  if (area <= 4) {
    return Math.min(10, legalMoveCount);
  }

  if (area <= 16) {
    return Math.min(6, legalMoveCount);
  }

  return Math.min(3, legalMoveCount);
}

function stateCacheKey(state: GameState, depth: number, aiPlayer: PlayerId): string {
  const edges = state.board.edges
    .map((edge) => `${edge.played ? "1" : "0"}${ownerToken(edge.owner)}`)
    .join("");

  return `${String(depth)}|${aiPlayer}|${state.currentPlayer}|${state.status}|${edges}`;
}

function ownerToken(player: PlayerId | null): string {
  if (player === "RED") {
    return "R";
  }

  if (player === "BLUE") {
    return "B";
  }

  return "_";
}

function otherPlayer(player: PlayerId): PlayerId {
  return player === "RED" ? "BLUE" : "RED";
}

function isTimeExpired(context: SearchContext): boolean {
  return Date.now() >= context.deadline;
}

function failNoLegalMoves(): never {
  throw new NoLegalMovesError();
}
