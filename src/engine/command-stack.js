/**
 * Undo/redo command stack with coalescing, batch transactions, and bounded memory.
 * Used by the Stage Builder and replay tooling.
 */

export class CommandStack {
  constructor(options = {}) {
    this.undoStack = [];
    this.redoStack = [];
    this.maxDepth = Math.max(1, options.maxDepth ?? 60);
    this.activeBatch = null;
    this.onChange = typeof options.onChange === 'function' ? options.onChange : null;
  }

  execute(command) {
    if (!command || typeof command.execute !== 'function' || typeof command.undo !== 'function') {
      throw new TypeError('Command must provide execute() and undo() methods');
    }

    command.execute();

    if (this.activeBatch) {
      this.activeBatch.commands.push(command);
      return command;
    }

    const last = this.undoStack[this.undoStack.length - 1];
    if (
      last &&
      typeof last.merge === 'function' &&
      command.coalesceKey &&
      last.coalesceKey === command.coalesceKey
    ) {
      last.merge(command);
    } else {
      this.undoStack.push(command);
      if (this.undoStack.length > this.maxDepth) {
        this.undoStack.shift();
      }
    }

    this.redoStack = [];
    this._emitChange('execute');
    return command;
  }

  beginBatch(label = 'Batch edit') {
    if (this.activeBatch) return false;
    this.activeBatch = { label, commands: [] };
    return true;
  }

  commitBatch() {
    if (!this.activeBatch) return false;
    const batch = this.activeBatch;
    this.activeBatch = null;
    if (batch.commands.length === 0) return false;

    const compound = {
      label: batch.label,
      execute() {
        for (const cmd of batch.commands) cmd.execute();
      },
      undo() {
        for (let i = batch.commands.length - 1; i >= 0; i--) {
          batch.commands[i].undo();
        }
      }
    };

    this.undoStack.push(compound);
    if (this.undoStack.length > this.maxDepth) this.undoStack.shift();
    this.redoStack = [];
    this._emitChange('batch');
    return true;
  }

  rollbackBatch() {
    if (!this.activeBatch) return false;
    const batch = this.activeBatch;
    this.activeBatch = null;
    for (let i = batch.commands.length - 1; i >= 0; i--) {
      batch.commands[i].undo();
    }
    return true;
  }

  undo() {
    if (this.undoStack.length === 0) return false;
    const cmd = this.undoStack.pop();
    cmd.undo();
    this.redoStack.push(cmd);
    this._emitChange('undo');
    return true;
  }

  redo() {
    if (this.redoStack.length === 0) return false;
    const cmd = this.redoStack.pop();
    cmd.execute();
    this.undoStack.push(cmd);
    this._emitChange('redo');
    return true;
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  getLabels() {
    return {
      undo: this.undoStack.map(c => c.label || 'Edit'),
      redo: this.redoStack.map(c => c.label || 'Edit')
    };
  }

  clear() {
    this.undoStack = [];
    this.redoStack = [];
    this.activeBatch = null;
    this._emitChange('clear');
  }

  _emitChange(action) {
    if (this.onChange) {
      this.onChange({
        action,
        canUndo: this.canUndo(),
        canRedo: this.canRedo(),
        undoDepth: this.undoStack.length,
        redoDepth: this.redoStack.length
      });
    }
  }
}

export function createGridEditCommand(grid, row, col, prevValue, nextValue, label = 'Paint cell') {
  return {
    label,
    coalesceKey: `cell:${row}:${col}`,
    nextValue,
    execute() {
      grid[row][col] = this.nextValue;
    },
    undo() {
      grid[row][col] = prevValue;
    },
    merge(newer) {
      this.nextValue = newer.nextValue;
    }
  };
}
