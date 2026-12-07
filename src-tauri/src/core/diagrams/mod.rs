use crate::core::geometry::BoundingBox;
use crate::core::objects::Point2D;

pub fn compute_orthogonal_route(from: Point2D, to: Point2D) -> Vec<Point2D> {
    let mid_x = (from.x + to.x) / 2.0;
    vec![
        from.clone(),
        Point2D { x: mid_x, y: from.y },
        Point2D { x: mid_x, y: to.y },
        to,
    ]
}

pub fn anchor_point_towards(box_bounds: &BoundingBox, target: &Point2D) -> Point2D {
    let center = box_bounds.center();
    let dx = target.x - center.x;
    let dy = target.y - center.y;
    if dx.abs() > dy.abs() {
        Point2D {
            x: if dx >= 0.0 {
                box_bounds.x + box_bounds.width
            } else {
                box_bounds.x
            },
            y: center.y,
        }
    } else {
        Point2D {
            x: center.x,
            y: if dy >= 0.0 {
                box_bounds.y + box_bounds.height
            } else {
                box_bounds.y
            },
        }
    }
}
