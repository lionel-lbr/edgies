import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../src/App";

describe("@edgies/web", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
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
