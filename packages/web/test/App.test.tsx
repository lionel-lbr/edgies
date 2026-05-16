import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { createGame, type ClientMessage, type ServerMessage } from "@edgies/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../src/App";

describe("@edgies/web", () => {
  beforeEach(() => {
    vi.useRealTimers();
    MockWebSocket.instances = [];
    vi.stubGlobal("WebSocket", MockWebSocket);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("renders the start screen", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Edgies" })).toBeInTheDocument();
    expect(screen.getByLabelText("Local: human vs human")).toBeChecked();
    expect(screen.getByRole("button", { name: "Start game" })).toBeInTheDocument();
  });

  it("can start a local human vs human game", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Start game" }));

    expect(screen.getByRole("heading", { name: "Local: human vs human" })).toBeInTheDocument();
    expect(screen.getByLabelText("Edgies board")).toBeInTheDocument();
    expect(screen.getByText("Current player")).toBeInTheDocument();
    expect(screen.getByText("RED")).toBeInTheDocument();
  });

  it("renders the correct number of edges for a 4x4 board", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Start game" }));

    expect(screen.getAllByLabelText(/^Edge /u)).toHaveLength(40);
  });

  it("clicking an edge updates the score and current player", () => {
    render(<App />);
    startGame();

    fireEvent.click(screen.getByLabelText("Edge h:0:0"));

    expect(scoreValue("RED score")).toHaveTextContent("1");
    expect(screen.getByText("BLUE")).toBeInTheDocument();
    expect(screen.getByText("RED claimed h:0:0")).toBeInTheDocument();
  });

  it("played edges cannot be clicked again", () => {
    render(<App />);
    startGame();

    fireEvent.click(screen.getByLabelText("Edge h:0:0"));
    fireEvent.click(screen.getByLabelText("Edge h:0:0"));

    expect(screen.getAllByText(/claimed h:0:0/u)).toHaveLength(1);
    expect(scoreValue("RED score")).toHaveTextContent("1");
    expect(scoreValue("BLUE score")).toHaveTextContent("0");
  });

  it("quit game returns to the start screen", () => {
    render(<App />);
    startGame();

    fireEvent.click(screen.getByRole("button", { name: "Quit game" }));

    expect(screen.getByRole("heading", { name: "Edgies" })).toBeInTheDocument();
  });

  it("local human vs AI disables input while AI is thinking", () => {
    vi.useFakeTimers();
    render(<App />);
    startAiGame();

    fireEvent.click(screen.getByLabelText("Edge h:0:0"));

    expect(screen.getByText("AI thinking")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: /^Edge /u })).toHaveLength(0);
  });

  it("local human vs AI eventually applies an AI move", () => {
    vi.useFakeTimers();
    render(<App />);
    startAiGame();

    fireEvent.click(screen.getByLabelText("Edge h:0:0"));
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(screen.getByText(/^BLUE claimed /u)).toBeInTheDocument();
    expect(scoreValue("RED score")).toHaveTextContent("1");
    expect(scoreValue("BLUE score")).toHaveTextContent("1");
  });

  it("finished game displays winner or draw", () => {
    render(<App />);
    selectGridSize(1, 1);
    fireEvent.click(screen.getByRole("button", { name: "Start game" }));

    fireEvent.click(screen.getByLabelText("Edge h:0:0"));
    fireEvent.click(screen.getByLabelText("Edge v-edge:1:0"));
    fireEvent.click(screen.getByLabelText("Edge h:0:1"));
    fireEvent.click(screen.getByLabelText("Edge v-edge:0:0"));

    expect(screen.getByText("BLUE wins")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New game" })).toBeInTheDocument();
  });

  it("new game after finish restarts with the same mode and grid size", () => {
    render(<App />);
    selectGridSize(1, 1);
    fireEvent.click(screen.getByRole("button", { name: "Start game" }));

    fireEvent.click(screen.getByLabelText("Edge h:0:0"));
    fireEvent.click(screen.getByLabelText("Edge v-edge:1:0"));
    fireEvent.click(screen.getByLabelText("Edge h:0:1"));
    fireEvent.click(screen.getByLabelText("Edge v-edge:0:0"));
    fireEvent.click(screen.getByRole("button", { name: "New game" }));

    expect(screen.getByRole("heading", { name: "Local: human vs human" })).toBeInTheDocument();
    expect(screen.getAllByLabelText(/^Edge /u)).toHaveLength(4);
    expect(scoreValue("RED score")).toHaveTextContent("0");
    expect(scoreValue("BLUE score")).toHaveTextContent("0");
    expect(screen.getByText("No moves yet.")).toBeInTheDocument();
  });

  it("remote mode controls render", () => {
    render(<App />);

    fireEvent.click(screen.getByLabelText("Remote human vs human"));

    expect(screen.getByLabelText("Server URL")).toHaveValue("ws://localhost:3000/ws");
    expect(screen.getByRole("button", { name: "Create room" })).toBeInTheDocument();
    expect(screen.getByLabelText("Room id")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join room" })).toBeInTheDocument();
  });

  it("create room sends CREATE_ROOM", () => {
    render(<App />);
    openRemoteCreate();
    const socket = latestSocket();

    act(() => {
      socket.emitOpen();
    });

    expect(socket.sentMessages).toContainEqual({
      type: "CREATE_ROOM",
      payload: { width: 4, height: 4 },
    });
  });

  it("join room sends JOIN_ROOM", () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText("Remote human vs human"));
    fireEvent.change(screen.getByLabelText("Room id"), { target: { value: "room-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Join room" }));
    const socket = latestSocket();

    act(() => {
      socket.emitOpen();
    });

    expect(socket.sentMessages).toContainEqual({
      type: "JOIN_ROOM",
      payload: { roomId: "room-1" },
    });
  });

  it("receiving ROOM_CREATED shows room id and assigned player", () => {
    render(<App />);
    openRemoteCreate();
    const socket = latestSocket();

    act(() => {
      socket.emitOpen();
      socket.emitMessage({ type: "ROOM_CREATED", payload: { roomId: "abc", player: "RED" } });
    });

    expect(screen.getByText("abc")).toBeInTheDocument();
    expect(screen.getByText("RED")).toBeInTheDocument();
  });

  it("receiving ROOM_JOINED shows room id and assigned player", () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText("Remote human vs human"));
    fireEvent.change(screen.getByLabelText("Room id"), { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Join room" }));
    const socket = latestSocket();

    act(() => {
      socket.emitOpen();
      socket.emitMessage({ type: "ROOM_JOINED", payload: { roomId: "abc", player: "BLUE" } });
    });

    expect(screen.getByText("abc")).toBeInTheDocument();
    expect(screen.getByText("BLUE")).toBeInTheDocument();
  });

  it("receiving GAME_STATE renders the board", () => {
    render(<App />);
    openRemoteCreate();
    const socket = latestSocket();

    act(() => {
      socket.emitOpen();
      socket.emitMessage({ type: "ROOM_CREATED", payload: { roomId: "abc", player: "RED" } });
      socket.emitMessage({ type: "GAME_STATE", payload: { state: createGame(1, 1) } });
    });

    expect(screen.getByLabelText("Edgies board")).toBeInTheDocument();
    expect(screen.getAllByLabelText(/^Edge /u)).toHaveLength(4);
  });

  it("edge click sends PLAY_MOVE only when it is the local player's turn", () => {
    render(<App />);
    openRemoteCreate();
    const socket = latestSocket();

    act(() => {
      socket.emitOpen();
      socket.emitMessage({ type: "ROOM_CREATED", payload: { roomId: "abc", player: "RED" } });
      socket.emitMessage({ type: "GAME_STATE", payload: { state: createGame(1, 1) } });
    });
    fireEvent.click(screen.getByLabelText("Edge h:0:0"));

    expect(socket.sentMessages).toContainEqual({
      type: "PLAY_MOVE",
      payload: { roomId: "abc", edgeId: "h:0:0" },
    });
  });

  it("edge click is disabled when it is not the local player's turn", () => {
    render(<App />);
    openRemoteCreate();
    const socket = latestSocket();

    act(() => {
      socket.emitOpen();
      socket.emitMessage({ type: "ROOM_CREATED", payload: { roomId: "abc", player: "BLUE" } });
      socket.emitMessage({ type: "GAME_STATE", payload: { state: createGame(1, 1) } });
    });
    fireEvent.click(screen.getByLabelText("Edge h:0:0"));

    expect(socket.sentMessages.some((message) => message.type === "PLAY_MOVE")).toBe(false);
  });

  it("ERROR message is displayed", () => {
    render(<App />);
    openRemoteCreate();
    const socket = latestSocket();

    act(() => {
      socket.emitOpen();
      socket.emitMessage({ type: "ERROR", payload: { message: "Invalid move" } });
    });

    expect(screen.getByText("Invalid move")).toBeInTheDocument();
  });

  it("disconnected state is displayed", () => {
    render(<App />);
    openRemoteCreate();
    const socket = latestSocket();

    act(() => {
      socket.emitOpen();
      socket.emitClose();
    });

    expect(screen.getByText("disconnected")).toBeInTheDocument();
  });
});

function startGame(): void {
  selectGridSize(4, 4);
  fireEvent.click(screen.getByRole("button", { name: "Start game" }));
}

function startAiGame(): void {
  fireEvent.click(screen.getByLabelText("Local: human vs AI"));
  selectGridSize(4, 4);
  fireEvent.click(screen.getByRole("button", { name: "Start game" }));
}

function selectGridSize(width: number, height: number): void {
  fireEvent.change(screen.getByLabelText("Grid width"), { target: { value: String(width) } });
  fireEvent.change(screen.getByLabelText("Grid height"), { target: { value: String(height) } });
}

function scoreValue(label: string): HTMLElement {
  const row = screen.getByText(label).closest("div");

  if (row === null) {
    throw new Error(`Missing score row: ${label}`);
  }

  return within(row).getByText(/\d+/u);
}

function openRemoteCreate(): void {
  fireEvent.click(screen.getByLabelText("Remote human vs human"));
  fireEvent.click(screen.getByRole("button", { name: "Create room" }));
}

function latestSocket(): MockWebSocket {
  const socket = MockWebSocket.instances.at(-1);

  if (socket === undefined) {
    throw new Error("Expected a WebSocket instance.");
  }

  return socket;
}

class MockWebSocket {
  public static instances: MockWebSocket[] = [];

  public readonly sentMessages: ClientMessage[] = [];
  private readonly listeners = new Map<string, Set<(event: MessageEvent | Event) => void>>();

  public constructor(public readonly url: string) {
    MockWebSocket.instances.push(this);
  }

  public addEventListener(type: string, listener: (event: MessageEvent | Event) => void): void {
    const listeners = this.listeners.get(type) ?? new Set();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  public removeEventListener(type: string, listener: (event: MessageEvent | Event) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  public send(message: string): void {
    this.sentMessages.push(JSON.parse(message) as ClientMessage);
  }

  public close(): void {
    this.emitClose();
  }

  public emitOpen(): void {
    this.emit("open", new Event("open"));
  }

  public emitClose(): void {
    this.emit("close", new Event("close"));
  }

  public emitMessage(message: ServerMessage): void {
    this.emit("message", new MessageEvent("message", { data: JSON.stringify(message) }));
  }

  private emit(type: string, event: MessageEvent | Event): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }
}
