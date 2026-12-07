use serde::{Deserialize, Serialize};
use std::io::Write;
use std::path::Path;

use crate::core::error::{AidwError, AidwResult};
use crate::core::objects::{CanvasObject, ObjectPayload, ShapeKind};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetRecord {
    pub id: String,
    pub project_id: String,
    pub file_name: String,
    pub mime_type: String,
    pub byte_size: i64,
    pub relative_path: String,
    pub created_at: String,
}

/// Validates safe archive entry names to prevent path traversal (zip-slip).
pub fn is_safe_archive_path(entry_name: &str) -> bool {
    if entry_name.is_empty() || entry_name.starts_with('/') || entry_name.starts_with('\\') {
        return false;
    }
    let path = Path::new(entry_name);
    for comp in path.components() {
        match comp {
            std::path::Component::ParentDir
            | std::path::Component::RootDir
            | std::path::Component::Prefix(_) => return false,
            _ => {}
        }
    }
    true
}

/// Generates a clean SVG representation of a board's objects.
pub fn export_board_svg(
    board_name: &str,
    background_color: &str,
    objects: &[CanvasObject],
) -> String {
    let (min_x, min_y, width, height) = compute_scene_bounds(objects);
    let mut svg = String::new();
    svg.push_str(&format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="{min_x} {min_y} {width} {height}" width="{width}" height="{height}">"#,
    ));
    svg.push('\n');
    svg.push_str(&format!(
        r#"  <title>{}</title>"#,
        escape_xml(board_name)
    ));
    svg.push('\n');
    svg.push_str(&format!(
        r#"  <rect x="{min_x}" y="{min_y}" width="{width}" height="{height}" fill="{background_color}" />"#
    ));
    svg.push('\n');

    let mut sorted = objects.to_vec();
    sorted.sort_by_key(|o| o.z_index);

    for obj in sorted.iter().filter(|o| o.visible) {
        let opacity = obj.style.opacity;
        let stroke = &obj.style.stroke_color;
        let fill = if obj.style.fill_color == "transparent" {
            "none"
        } else {
            &obj.style.fill_color
        };
        let sw = obj.style.stroke_width;

        match &obj.payload {
            ObjectPayload::Stroke { points, .. } => {
                if points.len() >= 4 {
                    let mut d = String::new();
                    for (idx, chunk) in points.chunks_exact(2).enumerate() {
                        let px = obj.x + chunk[0];
                        let py = obj.y + chunk[1];
                        if idx == 0 {
                            d.push_str(&format!("M {px:.2} {py:.2}"));
                        } else {
                            d.push_str(&format!(" L {px:.2} {py:.2}"));
                        }
                    }
                    svg.push_str(&format!(
                        r#"  <path d="{d}" fill="none" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" opacity="{opacity}" />"#
                    ));
                    svg.push('\n');
                }
            }
            ObjectPayload::Shape {
                shape_kind, label, ..
            } => {
                match shape_kind {
                    ShapeKind::Circle | ShapeKind::Ellipse => {
                        let cx = obj.x + obj.width / 2.0;
                        let cy = obj.y + obj.height / 2.0;
                        let rx = obj.width / 2.0;
                        let ry = obj.height / 2.0;
                        svg.push_str(&format!(
                            r#"  <ellipse cx="{cx:.2}" cy="{cy:.2}" rx="{rx:.2}" ry="{ry:.2}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{opacity}" />"#
                        ));
                    }
                    ShapeKind::Triangle => {
                        let p1 = format!("{:.2},{:.2}", obj.x + obj.width / 2.0, obj.y);
                        let p2 = format!("{:.2},{:.2}", obj.x + obj.width, obj.y + obj.height);
                        let p3 = format!("{:.2},{:.2}", obj.x, obj.y + obj.height);
                        svg.push_str(&format!(
                            r#"  <polygon points="{p1} {p2} {p3}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{opacity}" />"#
                        ));
                    }
                    ShapeKind::Diamond | ShapeKind::FlowchartDecision => {
                        let p1 = format!("{:.2},{:.2}", obj.x + obj.width / 2.0, obj.y);
                        let p2 = format!("{:.2},{:.2}", obj.x + obj.width, obj.y + obj.height / 2.0);
                        let p3 = format!("{:.2},{:.2}", obj.x + obj.width / 2.0, obj.y + obj.height);
                        let p4 = format!("{:.2},{:.2}", obj.x, obj.y + obj.height / 2.0);
                        svg.push_str(&format!(
                            r#"  <polygon points="{p1} {p2} {p3} {p4}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{opacity}" />"#
                        ));
                    }
                    _ => {
                        let rx = if matches!(shape_kind, ShapeKind::FlowchartTerminator) {
                            obj.height / 2.0
                        } else {
                            8.0
                        };
                        svg.push_str(&format!(
                            r#"  <rect x="{:.2}" y="{:.2}" width="{:.2}" height="{:.2}" rx="{rx:.2}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{opacity}" />"#,
                            obj.x, obj.y, obj.width, obj.height
                        ));
                    }
                }
                svg.push('\n');
                if let Some(text) = label {
                    if !text.is_empty() {
                        let tx = obj.x + obj.width / 2.0;
                        let ty = obj.y + obj.height / 2.0 + 5.0;
                        svg.push_str(&format!(
                            r#"  <text x="{tx:.2}" y="{ty:.2}" text-anchor="middle" font-size="{}" fill="{}">{}</text>"#,
                            obj.style.font_size,
                            obj.style.text_color,
                            escape_xml(text)
                        ));
                        svg.push('\n');
                    }
                }
            }
            ObjectPayload::Text { content, .. } => {
                svg.push_str(&format!(
                    r#"  <text x="{:.2}" y="{:.2}" font-size="{}" fill="{}" opacity="{opacity}">{}</text>"#,
                    obj.x,
                    obj.y + obj.style.font_size,
                    obj.style.font_size,
                    obj.style.text_color,
                    escape_xml(content)
                ));
                svg.push('\n');
            }
            ObjectPayload::Math { latex, .. } => {
                svg.push_str(&format!(
                    r#"  <rect x="{:.2}" y="{:.2}" width="{:.2}" height="{:.2}" rx="8" fill="{fill}" stroke="{stroke}" stroke-width="1.5" />"#,
                    obj.x, obj.y, obj.width, obj.height
                ));
                svg.push('\n');
                svg.push_str(&format!(
                    r#"  <text x="{:.2}" y="{:.2}" font-size="16" fill="{}">{}</text>"#,
                    obj.x + 14.0,
                    obj.y + obj.height / 2.0 + 5.0,
                    obj.style.text_color,
                    escape_xml(latex)
                ));
                svg.push('\n');
            }
            ObjectPayload::Connector {
                from_point,
                to_point,
                ..
            } => {
                svg.push_str(&format!(
                    r#"  <line x1="{:.2}" y1="{:.2}" x2="{:.2}" y2="{:.2}" stroke="{stroke}" stroke-width="{sw}" opacity="{opacity}" />"#,
                    from_point.x, from_point.y, to_point.x, to_point.y
                ));
                svg.push('\n');
            }
            ObjectPayload::DiagramNode { title, .. } => {
                svg.push_str(&format!(
                    r#"  <rect x="{:.2}" y="{:.2}" width="{:.2}" height="{:.2}" rx="12" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" />"#,
                    obj.x, obj.y, obj.width, obj.height
                ));
                svg.push('\n');
                svg.push_str(&format!(
                    r#"  <text x="{:.2}" y="{:.2}" text-anchor="middle" font-size="16" fill="{}">{}</text>"#,
                    obj.x + obj.width / 2.0,
                    obj.y + obj.height / 2.0 + 5.0,
                    obj.style.text_color,
                    escape_xml(title)
                ));
                svg.push('\n');
            }
            ObjectPayload::Frame { title, .. } => {
                svg.push_str(&format!(
                    r#"  <rect x="{:.2}" y="{:.2}" width="{:.2}" height="{:.2}" rx="6" fill="none" stroke="{stroke}" stroke-dasharray="8 4" stroke-width="2" />"#,
                    obj.x, obj.y, obj.width, obj.height
                ));
                svg.push('\n');
                svg.push_str(&format!(
                    r#"  <text x="{:.2}" y="{:.2}" font-size="14" fill="{stroke}">{}</text>"#,
                    obj.x + 8.0,
                    obj.y - 6.0,
                    escape_xml(title)
                ));
                svg.push('\n');
            }
            _ => {}
        }
    }

    svg.push_str("</svg>\n");
    svg
}

/// Builds a valid, self-contained PDF 1.4 document embedding an RGB JPEG snapshot of the board.
/// Uses standard PDF DCTDecode so it renders crisply in any PDF viewer without external font files.
pub fn write_png_bytes_as_pdf(png_bytes: &[u8], out_path: &Path) -> AidwResult<u64> {
    let img = image::load_from_memory(png_bytes)?;
    let rgb = img.to_rgb8();
    let width = rgb.width();
    let height = rgb.height();

    let mut jpeg_bytes = Vec::new();
    {
        let mut encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut jpeg_bytes, 92);
        encoder.encode(&rgb, width, height, image::ExtendedColorType::Rgb8)?;
    }

    // Fit onto landscape or portrait page in PDF points (72 dpi, capped nicely)
    let page_w = (width as f64 * 0.75).max(300.0);
    let page_h = (height as f64 * 0.75).max(200.0);

    let content_stream = format!("q\n{page_w:.2} 0 0 {page_h:.2} 0 0 cm\n/Im1 Do\nQ\n");

    let mut pdf = Vec::<u8>::new();
    pdf.extend_from_slice(b"%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

    let mut offsets = vec![0usize];

    // 1: Catalog
    offsets.push(pdf.len());
    pdf.extend_from_slice(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

    // 2: Pages
    offsets.push(pdf.len());
    pdf.extend_from_slice(b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

    // 3: Page
    offsets.push(pdf.len());
    pdf.extend_from_slice(
        format!(
            "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {page_w:.2} {page_h:.2}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n"
        )
        .as_bytes(),
    );

    // 4: Image XObject
    offsets.push(pdf.len());
    pdf.extend_from_slice(
        format!(
            "4 0 obj\n<< /Type /XObject /Subtype /Image /Width {width} /Height {height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length {} >>\nstream\n",
            jpeg_bytes.len()
        )
        .as_bytes(),
    );
    pdf.extend_from_slice(&jpeg_bytes);
    pdf.extend_from_slice(b"\nendstream\nendobj\n");

    // 5: Content stream
    offsets.push(pdf.len());
    pdf.extend_from_slice(
        format!(
            "5 0 obj\n<< /Length {} >>\nstream\n{}endstream\nendobj\n",
            content_stream.len(),
            content_stream
        )
        .as_bytes(),
    );

    let xref_offset = pdf.len();
    pdf.extend_from_slice(format!("xref\n0 {}\n", offsets.len()).as_bytes());
    pdf.extend_from_slice(b"0000000000 65535 f \n");
    for off in offsets.iter().skip(1) {
        pdf.extend_from_slice(format!("{off:010} 00000 n \n").as_bytes());
    }
    pdf.extend_from_slice(
        format!(
            "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n",
            offsets.len()
        )
        .as_bytes(),
    );

    let mut file = std::fs::File::create(out_path)?;
    file.write_all(&pdf)?;
    file.flush()?;
    Ok(pdf.len() as u64)
}

pub fn write_png_or_jpeg_bytes(png_bytes: &[u8], out_path: &Path, as_jpeg: bool) -> AidwResult<u64> {
    if !as_jpeg {
        std::fs::write(out_path, png_bytes)?;
        return Ok(png_bytes.len() as u64);
    }
    let img = image::load_from_memory(png_bytes)?;
    let rgb = img.to_rgb8();
    let mut file = std::fs::File::create(out_path)?;
    let mut encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut file, 92);
    encoder.encode(&rgb, rgb.width(), rgb.height(), image::ExtendedColorType::Rgb8)?;
    let meta = std::fs::metadata(out_path)?;
    Ok(meta.len())
}

fn compute_scene_bounds(objects: &[CanvasObject]) -> (f64, f64, f64, f64) {
    if objects.is_empty() {
        return (0.0, 0.0, 1280.0, 720.0);
    }
    let mut min_x = f64::INFINITY;
    let mut min_y = f64::INFINITY;
    let mut max_x = f64::NEG_INFINITY;
    let mut max_y = f64::NEG_INFINITY;

    for o in objects.iter().filter(|o| o.visible) {
        min_x = min_x.min(o.x);
        min_y = min_y.min(o.y);
        max_x = max_x.max(o.x + o.width.max(20.0));
        max_y = max_y.max(o.y + o.height.max(20.0));
    }

    if !min_x.is_finite() {
        return (0.0, 0.0, 1280.0, 720.0);
    }
    let pad = 40.0;
    (
        min_x - pad,
        min_y - pad,
        (max_x - min_x + pad * 2.0).max(320.0),
        (max_y - min_y + pad * 2.0).max(240.0),
    )
}

fn escape_xml(input: &str) -> String {
    input
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

pub fn validate_non_empty_file(path: &Path) -> AidwResult<()> {
    if !path.exists() {
        return Err(AidwError::NotFound(path.display().to_string()));
    }
    Ok(())
}
