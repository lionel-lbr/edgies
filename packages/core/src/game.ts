import {
  EdgeAlreadyPlayedError,
  GameFinishedError,
  InvalidBoardSizeError,
  MalformedSerializedGameStateError,
  UnknownEdgeError,
} from "./errors.js";
import type {
  Board,
  AiDifficulty,
  Edge,
  EdgeId,
  Face,
  FaceId,
  GameState,
  PlayerId,
  Scores,
  Vertex,
} from "./types.js";

const MIN_GRID_SIZE = 1;
const MAX_GRID_SIZE = 8;
const PLAYERS: readonly [PlayerId, PlayerId] = ["RED", "BLUE"];

export function createGame(width: number, height: number): GameState {
  assertValidBoardSize(width, height);

  return {
    board: createGridBoard(width, height),
    currentPlayer: "RED",
    scores: emptyScores(),
    status: "PLAYING",
    winner: null,
    moveHistory: [],
  };
}

export function getLegalMoves(state: GameState): string[] {
  if (state.status === "FINISHED") {
    return [];
  }

  return state.board.edges.filter((edge) => !edge.played).map((edge) => edge.id);
}

export function chooseAiMove(state: GameState, _difficulty: AiDifficulty): string {
  const legalMoves = getLegalMoves(state);
  const move = legalMoves[0];

  if (move === undefined) {
    throw new GameFinishedError();
  }

  return move;
}

export function playMove(state: GameState, edgeId: string): GameState {
  if (state.status === "FINISHED") {
    throw new GameFinishedError();
  }

  const selectedEdge = findEdge(state, edgeId);

  if (selectedEdge.played) {
    throw new EdgeAlreadyPlayedError(edgeId);
  }

  const edgesAfterSelection = state.board.edges.map((edge) =>
    edge.id === edgeId ? { ...edge, played: true, owner: state.currentPlayer } : edge,
  );
  const boardAfterSelection = {
    ...state.board,
    edges: edgesAfterSelection,
  };
  const completedFaceIds = selectedEdge.adjacentFaceIds.filter((faceId) =>
    isFaceCompletedOnBoard(boardAfterSelection, faceId),
  );
  const edgesAfterCaptures = applyCompletedFaces(
    boardAfterSelection.edges,
    state.board.faces,
    completedFaceIds,
    state.currentPlayer,
  );
  const boardAfterMove = {
    ...state.board,
    edges: edgesAfterCaptures,
  };
  const stateAfterMove = {
    ...state,
    board: boardAfterMove,
  };
  const scoresAfterMove = calculateScores(stateAfterMove);
  const nextStatus = edgesAfterCaptures.every((edge) => edge.played) ? "FINISHED" : "PLAYING";
  const nextWinner = nextStatus === "FINISHED" ? winnerFromScores(scoresAfterMove) : null;
  const nextMove = {
    player: state.currentPlayer,
    edgeId,
    completedFaceIds,
    scoresAfterMove,
  };

  return {
    board: boardAfterMove,
    currentPlayer: nextPlayer(state.currentPlayer),
    scores: scoresAfterMove,
    status: nextStatus,
    winner: nextWinner,
    moveHistory: [...state.moveHistory, nextMove],
  };
}

export function calculateScores(state: GameState): Record<PlayerId, number> {
  return state.board.edges.reduce<Record<PlayerId, number>>((scores, edge) => {
    if (edge.owner !== null) {
      scores[edge.owner] += 1;
    }

    return scores;
  }, emptyScores());
}

export function isFaceCompleted(state: GameState, faceId: string): boolean {
  return isFaceCompletedOnBoard(state.board, faceId);
}

export function getWinner(state: GameState): PlayerId | "DRAW" | null {
  if (state.status !== "FINISHED") {
    return null;
  }

  return winnerFromScores(calculateScores(state));
}

export function serializeGame(state: GameState): string {
  return JSON.stringify(state);
}

export function deserializeGame(serialized: string): GameState {
  try {
    const parsed: unknown = JSON.parse(serialized);

    if (!isGameState(parsed)) {
      throw new MalformedSerializedGameStateError();
    }

    return parsed;
  } catch (error) {
    if (error instanceof MalformedSerializedGameStateError) {
      throw error;
    }

    throw new MalformedSerializedGameStateError();
  }
}

function createGridBoard(width: number, height: number): Board {
  const vertices = createVertices(width, height);
  const faces = createFaces(width, height);
  const faceIdsByEdgeId = createFaceIdsByEdgeId(faces);

  return {
    width,
    height,
    vertices,
    edges: createEdges(width, height, faceIdsByEdgeId),
    faces,
  };
}

function createVertices(width: number, height: number): Vertex[] {
  const vertices: Vertex[] = [];

  for (let y = 0; y <= height; y += 1) {
    for (let x = 0; x <= width; x += 1) {
      vertices.push({ id: vertexId(x, y), x, y });
    }
  }

  return vertices;
}

function createEdges(
  width: number,
  height: number,
  faceIdsByEdgeId: ReadonlyMap<EdgeId, FaceId[]>,
): Edge[] {
  const edges: Edge[] = [];

  for (let y = 0; y <= height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const id = horizontalEdgeId(x, y);
      edges.push({
        id,
        vertices: [vertexId(x, y), vertexId(x + 1, y)],
        adjacentFaceIds: faceIdsByEdgeId.get(id) ?? [],
        owner: null,
        played: false,
      });
    }
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x <= width; x += 1) {
      const id = verticalEdgeId(x, y);
      edges.push({
        id,
        vertices: [vertexId(x, y), vertexId(x, y + 1)],
        adjacentFaceIds: faceIdsByEdgeId.get(id) ?? [],
        owner: null,
        played: false,
      });
    }
  }

  return edges;
}

function createFaces(width: number, height: number): Face[] {
  const faces: Face[] = [];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      faces.push({
        id: faceId(x, y),
        edgeIds: [
          horizontalEdgeId(x, y),
          verticalEdgeId(x + 1, y),
          horizontalEdgeId(x, y + 1),
          verticalEdgeId(x, y),
        ],
      });
    }
  }

  return faces;
}

function createFaceIdsByEdgeId(faces: readonly Face[]): Map<EdgeId, FaceId[]> {
  const faceIdsByEdgeId = new Map<EdgeId, FaceId[]>();

  for (const face of faces) {
    for (const edgeId of face.edgeIds) {
      const faceIds = faceIdsByEdgeId.get(edgeId) ?? [];
      faceIds.push(face.id);
      faceIdsByEdgeId.set(edgeId, faceIds);
    }
  }

  return faceIdsByEdgeId;
}

function applyCompletedFaces(
  edges: readonly Edge[],
  faces: readonly Face[],
  completedFaceIds: readonly FaceId[],
  player: PlayerId,
): Edge[] {
  if (completedFaceIds.length === 0) {
    return [...edges];
  }

  const completedEdgeIds = new Set(
    faces.filter((face) => completedFaceIds.includes(face.id)).flatMap((face) => face.edgeIds),
  );

  return edges.map((edge) => (completedEdgeIds.has(edge.id) ? { ...edge, owner: player } : edge));
}

function isFaceCompletedOnBoard(board: Board, faceId: string): boolean {
  const face = board.faces.find((candidate) => candidate.id === faceId);

  if (face === undefined) {
    return false;
  }

  return face.edgeIds.every((edgeId) => {
    const edge = board.edges.find((candidate) => candidate.id === edgeId);
    return edge?.played === true;
  });
}

function findEdge(state: GameState, edgeId: string): Edge {
  const edge = state.board.edges.find((candidate) => candidate.id === edgeId);

  if (edge === undefined) {
    throw new UnknownEdgeError(edgeId);
  }

  return edge;
}

function assertValidBoardSize(width: number, height: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height)) {
    throw new InvalidBoardSizeError(width, height);
  }

  if (
    width < MIN_GRID_SIZE ||
    width > MAX_GRID_SIZE ||
    height < MIN_GRID_SIZE ||
    height > MAX_GRID_SIZE
  ) {
    throw new InvalidBoardSizeError(width, height);
  }
}

function nextPlayer(player: PlayerId): PlayerId {
  return player === PLAYERS[0] ? PLAYERS[1] : PLAYERS[0];
}

function winnerFromScores(scores: Scores): PlayerId | "DRAW" {
  if (scores.RED > scores.BLUE) {
    return "RED";
  }

  if (scores.BLUE > scores.RED) {
    return "BLUE";
  }

  return "DRAW";
}

function emptyScores(): Record<PlayerId, number> {
  return {
    RED: 0,
    BLUE: 0,
  };
}

function vertexId(x: number, y: number): string {
  return `v:${String(x)}:${String(y)}`;
}

function horizontalEdgeId(x: number, y: number): string {
  return `h:${String(x)}:${String(y)}`;
}

function verticalEdgeId(x: number, y: number): string {
  return `v-edge:${String(x)}:${String(y)}`;
}

function faceId(x: number, y: number): string {
  return `f:${String(x)}:${String(y)}`;
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isBoard(value.board) &&
    isPlayerId(value.currentPlayer) &&
    isScores(value.scores) &&
    (value.status === "PLAYING" || value.status === "FINISHED") &&
    (value.winner === null || value.winner === "DRAW" || isPlayerId(value.winner)) &&
    Array.isArray(value.moveHistory) &&
    value.moveHistory.every(isMove)
  );
}

function isBoard(value: unknown): value is Board {
  if (!isRecord(value)) {
    return false;
  }

  return (
    Number.isInteger(value.width) &&
    Number.isInteger(value.height) &&
    Array.isArray(value.vertices) &&
    Array.isArray(value.edges) &&
    Array.isArray(value.faces) &&
    value.vertices.every(isVertex) &&
    value.edges.every(isEdge) &&
    value.faces.every(isFace)
  );
}

function isVertex(value: unknown): value is Vertex {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.x === "number" &&
    typeof value.y === "number"
  );
}

function isEdge(value: unknown): value is Edge {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isStringTuple(value.vertices) &&
    Array.isArray(value.adjacentFaceIds) &&
    value.adjacentFaceIds.every((faceId) => typeof faceId === "string") &&
    (value.owner === null || isPlayerId(value.owner)) &&
    typeof value.played === "boolean"
  );
}

function isFace(value: unknown): value is Face {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    Array.isArray(value.edgeIds) &&
    value.edgeIds.every((edgeId) => typeof edgeId === "string")
  );
}

function isMove(value: unknown): boolean {
  return (
    isRecord(value) &&
    isPlayerId(value.player) &&
    typeof value.edgeId === "string" &&
    Array.isArray(value.completedFaceIds) &&
    value.completedFaceIds.every((faceId) => typeof faceId === "string") &&
    isScores(value.scoresAfterMove)
  );
}

function isScores(value: unknown): value is Scores {
  return isRecord(value) && typeof value.RED === "number" && typeof value.BLUE === "number";
}

function isPlayerId(value: unknown): value is PlayerId {
  return value === "RED" || value === "BLUE";
}

function isStringTuple(value: unknown): value is readonly [string, string] {
  return (
    Array.isArray(value) && value.length === 2 && value.every((item) => typeof item === "string")
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
