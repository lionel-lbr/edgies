export class EdgiesDomainError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidBoardSizeError extends EdgiesDomainError {
  public constructor(width: number, height: number) {
    super(
      `Invalid board size ${String(width)}x${String(height)}. Width and height must be from 1 to 8.`,
    );
  }
}

export class UnknownEdgeError extends EdgiesDomainError {
  public constructor(edgeId: string) {
    super(`Unknown edge id: ${edgeId}`);
  }
}

export class EdgeAlreadyPlayedError extends EdgiesDomainError {
  public constructor(edgeId: string) {
    super(`Edge already played: ${edgeId}`);
  }
}

export class GameFinishedError extends EdgiesDomainError {
  public constructor() {
    super("Cannot play a move after the game is finished.");
  }
}

export class NoLegalMovesError extends EdgiesDomainError {
  public constructor() {
    super("Cannot choose an AI move because no legal moves are available.");
  }
}

export class MalformedSerializedGameStateError extends EdgiesDomainError {
  public constructor() {
    super("Malformed serialized game state.");
  }
}
