use std::path::Path;
use std::sync::Mutex;

use crate::core::error::AidwResult;
use crate::core::history::HistoryManager;
use crate::core::storage::StorageEngine;

pub struct AppState {
    pub storage: Mutex<StorageEngine>,
    pub history: Mutex<HistoryManager>,
}

impl AppState {
    pub fn initialize(data_dir: &Path) -> AidwResult<Self> {
        let storage = StorageEngine::open(data_dir)?;
        Ok(Self {
            storage: Mutex::new(storage),
            history: Mutex::new(HistoryManager::default()),
        })
    }
}
