use thiserror::Error;

#[derive(Debug, Error)]
pub enum AidwError {
    #[error("Not found: {0}")]
    NotFound(String),

    #[error("Validation error: {0}")]
    Validation(String),

    #[error("Board is locked: {0}")]
    BoardLocked(String),

    #[error("Database error: {0}")]
    Database(#[from] rusqlite::Error),

    #[error("Serialization error: {0}")]
    Serialization(#[from] serde_json::Error),

    #[error("I/O error: {0}")]
    Io(#[from] std::io::Error),

    #[error("Archive error: {0}")]
    Zip(#[from] zip::result::ZipError),

    #[error("Image error: {0}")]
    Image(#[from] image::ImageError),
}

pub type AidwResult<T> = Result<T, AidwError>;

impl From<AidwError> for String {
    fn from(err: AidwError) -> Self {
        err.to_string()
    }
}
