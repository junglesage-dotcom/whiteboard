use serde::Serialize;

use crate::core::mathematics::{evaluate_expression, sample_function};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MathPlotSeries {
    pub xs: Vec<f64>,
    pub ys: Vec<f64>,
}

#[tauri::command]
pub fn evaluate_math_expression(expr: String, x_value: Option<f64>) -> Result<f64, String> {
    evaluate_expression(&expr, x_value).map_err(Into::into)
}

#[tauri::command]
pub fn sample_math_function(
    expr: String,
    x_min: f64,
    x_max: f64,
    samples: usize,
) -> Result<MathPlotSeries, String> {
    let pts = sample_function(&expr, x_min, x_max, samples).map_err(String::from)?;
    let mut xs = Vec::with_capacity(pts.len());
    let mut ys = Vec::with_capacity(pts.len());
    for (x, y) in pts {
        xs.push(x);
        ys.push(y);
    }
    Ok(MathPlotSeries { xs, ys })
}
