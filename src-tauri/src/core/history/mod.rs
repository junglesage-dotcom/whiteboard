use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use crate::core::objects::{CanvasObject, UpdateObjectPatch};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum HistoryOperation {
    CreateObjects {
        label: String,
        objects: Vec<CanvasObject>,
    },
    DeleteObjects {
        label: String,
        objects: Vec<CanvasObject>,
    },
    UpdateObjects {
        label: String,
        before: Vec<CanvasObject>,
        after: Vec<CanvasObject>,
    },
    ReplaceBoardObjects {
        label: String,
        before: Vec<CanvasObject>,
        after: Vec<CanvasObject>,
    },
}

impl HistoryOperation {
    pub fn label(&self) -> &str {
        match self {
            HistoryOperation::CreateObjects { label, .. }
            | HistoryOperation::DeleteObjects { label, .. }
            | HistoryOperation::UpdateObjects { label, .. }
            | HistoryOperation::ReplaceBoardObjects { label, .. } => label,
        }
    }
}

#[derive(Debug, Default)]
pub struct BoardHistory {
    undo_stack: Vec<HistoryOperation>,
    redo_stack: Vec<HistoryOperation>,
    max_entries: usize,
}

impl BoardHistory {
    pub fn new(max_entries: usize) -> Self {
        Self {
            undo_stack: Vec::new(),
            redo_stack: Vec::new(),
            max_entries: max_entries.max(20),
        }
    }

    pub fn push(&mut self, op: HistoryOperation) {
        self.redo_stack.clear();
        self.undo_stack.push(op);
        if self.undo_stack.len() > self.max_entries {
            self.undo_stack.remove(0);
        }
    }

    pub fn can_undo(&self) -> bool {
        !self.undo_stack.is_empty()
    }

    pub fn can_redo(&self) -> bool {
        !self.redo_stack.is_empty()
    }

    pub fn undo_label(&self) -> Option<String> {
        self.undo_stack.last().map(|op| op.label().to_string())
    }

    pub fn redo_label(&self) -> Option<String> {
        self.redo_stack.last().map(|op| op.label().to_string())
    }

    pub fn pop_undo(&mut self) -> Option<HistoryOperation> {
        let op = self.undo_stack.pop()?;
        self.redo_stack.push(op.clone());
        Some(op)
    }

    pub fn pop_redo(&mut self) -> Option<HistoryOperation> {
        let op = self.redo_stack.pop()?;
        self.undo_stack.push(op.clone());
        Some(op)
    }
}

#[derive(Debug, Default)]
pub struct HistoryManager {
    boards: HashMap<String, BoardHistory>,
}

impl HistoryManager {
    pub fn get_or_create(&mut self, board_id: &str) -> &mut BoardHistory {
        self.boards
            .entry(board_id.to_string())
            .or_insert_with(|| BoardHistory::new(200))
    }

    pub fn get(&self, board_id: &str) -> Option<&BoardHistory> {
        self.boards.get(board_id)
    }

    pub fn clear_board(&mut self, board_id: &str) {
        self.boards.remove(board_id);
    }
}

pub fn apply_patches_to_vec(
    objects: &mut Vec<CanvasObject>,
    updates: &[(String, UpdateObjectPatch)],
    now: &str,
) -> (Vec<CanvasObject>, Vec<CanvasObject>) {
    let mut before = Vec::new();
    let mut after = Vec::new();

    for (id, patch) in updates {
        if let Some(obj) = objects.iter_mut().find(|o| &o.id == id) {
            before.push(obj.clone());
            obj.apply_patch(patch, now);
            after.push(obj.clone());
        }
    }

    (before, after)
}
