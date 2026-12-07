use crate::core::geometry::distance_point_to_segment;
use crate::core::objects::Point2D;

/// Ramer-Douglas-Peucker simplification for flat [x0, y0, x1, y1, ...] stroke arrays.
pub fn simplify_stroke_points(flat: &[f64], epsilon: f64) -> Vec<f64> {
    if flat.len() <= 4 || epsilon <= 0.0 {
        return flat.to_vec();
    }
    let pts: Vec<Point2D> = flat
        .chunks_exact(2)
        .map(|c| Point2D { x: c[0], y: c[1] })
        .collect();
    let simplified = rdp_recursive(&pts, epsilon);
    let mut out = Vec::with_capacity(simplified.len() * 2);
    for p in simplified {
        out.push(p.x);
        out.push(p.y);
    }
    out
}

fn rdp_recursive(pts: &[Point2D], epsilon: f64) -> Vec<Point2D> {
    if pts.len() < 3 {
        return pts.to_vec();
    }
    let first = pts[0].clone();
    let last = pts[pts.len() - 1].clone();
    let mut max_dist = 0.0;
    let mut index = 0;

    for (i, pt) in pts.iter().enumerate().take(pts.len() - 1).skip(1) {
        let d = distance_point_to_segment(pt.clone(), first.clone(), last.clone());
        if d > max_dist {
            max_dist = d;
            index = i;
        }
    }

    if max_dist > epsilon {
        let mut left = rdp_recursive(&pts[..=index], epsilon);
        let right = rdp_recursive(&pts[index..], epsilon);
        left.pop();
        left.extend(right);
        left
    } else {
        vec![first, last]
    }
}

/// Chaikin's corner-cutting smoothing for completed strokes.
pub fn smooth_stroke_points(flat: &[f64], iterations: usize) -> Vec<f64> {
    if flat.len() <= 4 || iterations == 0 {
        return flat.to_vec();
    }
    let mut pts: Vec<Point2D> = flat
        .chunks_exact(2)
        .map(|c| Point2D { x: c[0], y: c[1] })
        .collect();

    for _ in 0..iterations.min(3) {
        if pts.len() < 3 {
            break;
        }
        let mut next = Vec::with_capacity(pts.len() * 2);
        next.push(pts[0].clone());
        for pair in pts.windows(2) {
            let p0 = &pair[0];
            let p1 = &pair[1];
            next.push(Point2D {
                x: 0.75 * p0.x + 0.25 * p1.x,
                y: 0.75 * p0.y + 0.25 * p1.y,
            });
            next.push(Point2D {
                x: 0.25 * p0.x + 0.75 * p1.x,
                y: 0.25 * p0.y + 0.75 * p1.y,
            });
        }
        next.push(pts[pts.len() - 1].clone());
        pts = next;
    }

    let mut out = Vec::with_capacity(pts.len() * 2);
    for p in pts {
        out.push(p.x);
        out.push(p.y);
    }
    out
}

/// Erase a circular region from a stroke, splitting into remaining sub-strokes when needed.
pub fn erase_stroke_region(
    origin_x: f64,
    origin_y: f64,
    relative_points: &[f64],
    eraser_x: f64,
    eraser_y: f64,
    radius: f64,
) -> Vec<Vec<f64>> {
    let mut segments: Vec<Vec<f64>> = Vec::new();
    let mut current: Vec<f64> = Vec::new();
    let r_sq = radius * radius;

    for chunk in relative_points.chunks_exact(2) {
        let abs_x = origin_x + chunk[0];
        let abs_y = origin_y + chunk[1];
        let dist_sq = (abs_x - eraser_x).powi(2) + (abs_y - eraser_y).powi(2);
        if dist_sq <= r_sq {
            if current.len() >= 4 {
                segments.push(current);
            }
            current = Vec::new();
        } else {
            current.push(abs_x);
            current.push(abs_y);
        }
    }
    if current.len() >= 4 {
        segments.push(current);
    }
    segments
}
