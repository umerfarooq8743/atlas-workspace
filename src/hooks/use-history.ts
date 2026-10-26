"use client";

import { useCallback, useMemo, useReducer } from "react";

/**
 * Undo/redo state container.
 *
 * Consecutive updates that share a `group` key within `coalesceMs` are merged
 * into one history entry, so typing a sentence is undone in one step rather
 * than letter by letter.
 */
export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
  lastGroup: string | null;
  lastAt: number;
}

type Action<T> =
  | { type: "set"; updater: (prev: T) => T; group?: string; now: number; coalesceMs: number; limit: number }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset"; value: T };

export function historyReducer<T>(state: HistoryState<T>, action: Action<T>): HistoryState<T> {
  switch (action.type) {
    case "set": {
      const next = action.updater(state.present);
      if (Object.is(next, state.present)) return state;
      const canCoalesce =
        action.group !== undefined &&
        action.group === state.lastGroup &&
        action.now - state.lastAt < action.coalesceMs &&
        state.past.length > 0;
      if (canCoalesce) {
        return { ...state, present: next, future: [], lastAt: action.now };
      }
      const past = [...state.past, state.present];
      if (past.length > action.limit) past.splice(0, past.length - action.limit);
      return { past, present: next, future: [], lastGroup: action.group ?? null, lastAt: action.now };
    }
    case "undo": {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1] as T;
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future],
        lastGroup: null,
        lastAt: 0,
      };
    }
    case "redo": {
      if (state.future.length === 0) return state;
      const [next, ...rest] = state.future;
      return {
        past: [...state.past, state.present],
        present: next as T,
        future: rest,
        lastGroup: null,
        lastAt: 0,
      };
    }
    case "reset":
      return { past: [], present: action.value, future: [], lastGroup: null, lastAt: 0 };
  }
}

export interface UseHistoryResult<T> {
  value: T;
  set: (updater: T | ((prev: T) => T), group?: string) => void;
  undo: () => void;
  redo: () => void;
  reset: (value: T) => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function useHistory<T>(initial: T, options: { coalesceMs?: number; limit?: number } = {}): UseHistoryResult<T> {
  const { coalesceMs = 900, limit = 150 } = options;
  const [state, dispatch] = useReducer(historyReducer<T>, {
    past: [],
    present: initial,
    future: [],
    lastGroup: null,
    lastAt: 0,
  });

  const set = useCallback(
    (updater: T | ((prev: T) => T), group?: string) => {
      const fn = typeof updater === "function" ? (updater as (prev: T) => T) : () => updater;
      dispatch({ type: "set", updater: fn, group, now: Date.now(), coalesceMs, limit });
    },
    [coalesceMs, limit],
  );
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);
  const reset = useCallback((value: T) => dispatch({ type: "reset", value }), []);

  return useMemo(
    () => ({
      value: state.present,
      set,
      undo,
      redo,
      reset,
      canUndo: state.past.length > 0,
      canRedo: state.future.length > 0,
    }),
    [state.present, state.past.length, state.future.length, set, undo, redo, reset],
  );
}
