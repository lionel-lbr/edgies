export {
  calculateScores,
  createGame,
  deserializeGame,
  getLegalMoves,
  getWinner,
  isFaceCompleted,
  playMove,
  serializeGame,
} from "./game.js";
export { chooseAiMove } from "./ai/index.js";
export {
  EdgeAlreadyPlayedError,
  EdgiesDomainError,
  GameFinishedError,
  InvalidBoardSizeError,
  MalformedSerializedGameStateError,
  NoLegalMovesError,
  UnknownEdgeError,
} from "./errors.js";
export type {
  AiDifficulty,
  Board,
  Edge,
  EdgeId,
  Face,
  FaceId,
  GameState,
  GameStatus,
  Move,
  PlayerId,
  Scores,
  Vertex,
  VertexId,
  Winner,
} from "./types.js";
export type { ClientMessage, ServerMessage } from "./remote.js";
