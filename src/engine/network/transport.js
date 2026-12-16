/**
 * Multiplayer-Extensible Game Transport Layer
 *
 * Decouples the UI from where the Game Engine executes:
 *  - `LocalGameTransport`: Runs the authoritative engine locally with AI Bots.
 *  - `WebSocketGameTransport`: Drop-in WebSocket client adapter using the exact
 *    same subscribe / dispatchAction / getView interface for remote rooms.
 */
import { PHASES } from '../constants.js';
import { createGame, dispatchAction } from '../engine.js';
import { sanitizeStateForPlayer } from '../view.js';
import { decideNextAIAction } from '../ai.js';

/**
 * Determine which player ID needs to act right now (for AI scheduling).
 */
export function getActiveActorId(state) {
  if (!state || state.phase === PHASES.GAME_OVER) return null;
  if (state.pending) return state.pending.playerId;
  return state.currentTurnPlayerId;
}

/**
 * Local singleplayer session controller hosting authoritative state + AI loop.
 */
export class LocalGameTransport {
  constructor(config = {}) {
    this.listeners = new Set();
    const { state, events } = createGame(config);
    this.authoritativeState = state;
    this.humanPlayerId = state.players.find((p) => p.isHuman)?.id || state.players[0].id;
    this.lastEvents = events;
    this.botTimer = null;
    this.botDelayMs = config.botDelayMs ?? 750;
  }

  getViewerId() {
    return this.humanPlayerId;
  }

  getView(revealAllRoles = false) {
    return sanitizeStateForPlayer(this.authoritativeState, this.humanPlayerId, {
      revealAllRoles,
    });
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener({
      view: this.getView(),
      events: this.lastEvents,
    });
    return () => this.listeners.delete(listener);
  }

  emit(events) {
    const view = this.getView();
    for (const listener of this.listeners) {
      listener({ view, events });
    }
  }

  setBotDelay(ms) {
    this.botDelayMs = Math.max(150, Number(ms) || 750);
  }

  dispatch(action) {
    const result = dispatchAction(this.authoritativeState, action);
    if (result.error) {
      return { ok: false, error: result.error };
    }
    this.authoritativeState = result.state;
    this.lastEvents = result.events;
    this.emit(result.events);
    this.scheduleNextBotStep();
    return { ok: true, events: result.events };
  }

  scheduleNextBotStep() {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    if (this.authoritativeState.phase === PHASES.GAME_OVER) return;

    const actorId = getActiveActorId(this.authoritativeState);
    const actor = this.authoritativeState.players.find((p) => p.id === actorId);
    if (!actor || actor.isHuman || !actor.isAlive) return;

    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      this.stepAI();
    }, this.botDelayMs);
  }

  stepAI() {
    if (this.authoritativeState.phase === PHASES.GAME_OVER) return;
    const actorId = getActiveActorId(this.authoritativeState);
    const actor = this.authoritativeState.players.find((p) => p.id === actorId);
    if (!actor || actor.isHuman || !actor.isAlive) return;

    const botView = sanitizeStateForPlayer(this.authoritativeState, actor.id);
    const aiAction = decideNextAIAction(botView, actor.id);
    if (aiAction) {
      this.dispatch(aiAction);
    }
  }

  destroy() {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    this.listeners.clear();
  }
}

/**
 * WebSocket Client Transport blueprint for future network multiplayer.
 * Server maintains authoritative `state` via `createGame` / `dispatchAction`
 * and sends `STATE_VIEW` (generated via `sanitizeStateForPlayer(state, socketPlayerId)`)
 * plus `EVENTS` to each connected client.
 */
export class WebSocketGameTransport {
  constructor({ url, roomId, playerId }) {
    this.url = url;
    this.roomId = roomId;
    this.playerId = playerId;
    this.listeners = new Set();
    this.currentView = null;
    this.socket = null;
  }

  connect() {
    if (typeof WebSocket === 'undefined') {
      throw new Error('WebSocket is not available in this environment.');
    }
    this.socket = new WebSocket(this.url);
    this.socket.onopen = () => {
      this.socket.send(
        JSON.stringify({
          type: 'JOIN_ROOM',
          roomId: this.roomId,
          playerId: this.playerId,
        })
      );
    };
    this.socket.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.type === 'STATE_UPDATE') {
        this.currentView = data.view;
        for (const listener of this.listeners) {
          listener({ view: data.view, events: data.events || [] });
        }
      }
    };
  }

  getViewerId() {
    return this.playerId;
  }

  getView() {
    return this.currentView;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    if (this.currentView) {
      listener({ view: this.currentView, events: [] });
    }
    return () => this.listeners.delete(listener);
  }

  dispatch(action) {
    if (!this.socket || this.socket.readyState !== 1) {
      return { ok: false, error: 'Chưa kết nối tới máy chủ.' };
    }
    this.socket.send(
      JSON.stringify({
        type: 'GAME_ACTION',
        roomId: this.roomId,
        action,
      })
    );
    return { ok: true, events: [] };
  }

  destroy() {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.listeners.clear();
  }
}
