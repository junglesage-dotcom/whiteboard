#[cfg(test)]
mod unit_tests {
    use tempfile::TempDir;

    use crate::commands::canvas::{
        create_object_impl, delete_objects_impl, erase_at_point_impl, redo_impl, undo_impl,
        update_objects_impl, CreateObjectRequest, NewObjectInput, ObjectUpdateEntry,
        UpdateObjectsRequest,
    };
    use crate::core::canvas::{cull_objects_to_viewport, BoardBackground, CanvasTheme};
    use crate::core::documents::{
        export_board_svg, is_safe_archive_path, write_png_bytes_as_pdf,
    };
    use crate::core::drawing::{simplify_stroke_points, smooth_stroke_points};
    use crate::core::geometry::{snap_to_grid, BoundingBox};
    use crate::core::mathematics::{evaluate_expression, sample_function};
    use crate::core::objects::{
        ObjectPayload, ObjectStyle, ObjectType, ShapeKind, StrokeTool, UpdateObjectPatch,
    };
    use crate::core::storage::StorageEngine;
    use crate::state::AppState;

    #[test]
    fn storage_seed_workspace_project_board_and_reopen() {
        let tmp = TempDir::new().expect("temp dir");
        {
            let engine = StorageEngine::open(tmp.path()).expect("open db");
            let wss = engine.list_workspaces().expect("workspaces");
            assert_eq!(wss.len(), 1);
            let projs = engine.list_projects(&wss[0].id, false).expect("projects");
            assert_eq!(projs.len(), 1);
            let boards = engine.list_boards(&projs[0].id).expect("boards");
            assert_eq!(boards.len(), 1);
            assert_eq!(boards[0].background, BoardBackground::Grid);
        }
        // Reopen from disk
        let engine2 = StorageEngine::open(tmp.path()).expect("reopen db");
        let wss2 = engine2.list_workspaces().expect("workspaces");
        assert_eq!(wss2.len(), 1);
    }

    #[test]
    fn canvas_object_create_update_delete_undo_redo() {
        let tmp = TempDir::new().expect("temp dir");
        let state = AppState::initialize(tmp.path()).expect("init app state");

        let board_id = {
            let storage = state.storage.lock().unwrap();
            let ws = storage.list_workspaces().unwrap().remove(0);
            let proj = storage.list_projects(&ws.id, false).unwrap().remove(0);
            storage.list_boards(&proj.id).unwrap().remove(0).id
        };

        // 1. Create a rectangle
        let snap1 = create_object_impl(
            &state,
            CreateObjectRequest {
                board_id: board_id.clone(),
                object: NewObjectInput {
                    id: Some("rect-1".to_string()),
                    board_id: board_id.clone(),
                    page_id: None,
                    object_type: ObjectType::Shape,
                    x: 100.0,
                    y: 120.0,
                    width: 200.0,
                    height: 100.0,
                    rotation: 0.0,
                    z_index: 1,
                    visible: true,
                    locked: false,
                    group_id: None,
                    style: ObjectStyle::default(),
                    payload: ObjectPayload::Shape {
                        shape_kind: ShapeKind::Rectangle,
                        label: Some("Box".to_string()),
                        corner_radius: Some(8.0),
                        sides: None,
                    },
                },
                label: Some("Add rectangle".to_string()),
            },
        )
        .expect("create object");
        assert_eq!(snap1.objects.len(), 1);
        assert!(snap1.can_undo);

        // 2. Move it
        let snap2 = update_objects_impl(
            &state,
            UpdateObjectsRequest {
                board_id: board_id.clone(),
                updates: vec![ObjectUpdateEntry {
                    id: "rect-1".to_string(),
                    patch: UpdateObjectPatch {
                        x: Some(300.0),
                        y: Some(250.0),
                        ..Default::default()
                    },
                }],
                label: Some("Move rectangle".to_string()),
            },
        )
        .expect("update object");
        assert_eq!(snap2.objects[0].x, 300.0);

        // 3. Undo move
        let snap3 = undo_impl(&state, &board_id).expect("undo move");
        assert_eq!(snap3.objects[0].x, 100.0);
        assert!(snap3.can_redo);

        // 4. Redo move
        let snap4 = redo_impl(&state, &board_id).expect("redo move");
        assert_eq!(snap4.objects[0].x, 300.0);

        // 5. Delete and undo delete
        let snap5 = delete_objects_impl(&state, &board_id, vec!["rect-1".to_string()])
            .expect("delete");
        assert!(snap5.objects.is_empty());

        let snap6 = undo_impl(&state, &board_id).expect("undo delete");
        assert_eq!(snap6.objects.len(), 1);
    }

    #[test]
    fn stroke_processing_and_partial_erasing() {
        let tmp = TempDir::new().expect("temp dir");
        let state = AppState::initialize(tmp.path()).expect("init app state");

        let board_id = {
            let storage = state.storage.lock().unwrap();
            let ws = storage.list_workspaces().unwrap().remove(0);
            let proj = storage.list_projects(&ws.id, false).unwrap().remove(0);
            storage.list_boards(&proj.id).unwrap().remove(0).id
        };

        let pts = vec![0.0, 0.0, 50.0, 0.0, 100.0, 0.0, 150.0, 0.0, 200.0, 0.0];
        let snap = create_object_impl(
            &state,
            CreateObjectRequest {
                board_id: board_id.clone(),
                object: NewObjectInput {
                    id: Some("stroke-1".to_string()),
                    board_id: board_id.clone(),
                    page_id: None,
                    object_type: ObjectType::Stroke,
                    x: 10.0,
                    y: 20.0,
                    width: 200.0,
                    height: 1.0,
                    rotation: 0.0,
                    z_index: 1,
                    visible: true,
                    locked: false,
                    group_id: None,
                    style: ObjectStyle::default(),
                    payload: ObjectPayload::Stroke {
                        tool: StrokeTool::Pen,
                        points: pts,
                        pressures: None,
                        smoothing: 0.5,
                    },
                },
                label: None,
            },
        )
        .expect("create stroke");
        assert_eq!(snap.objects.len(), 1);

        // Erase near the left endpoint (10, 20)
        let erased = erase_at_point_impl(&state, &board_id, 10.0, 20.0, 12.0, true)
            .expect("erase");
        assert!(erased.can_undo);
    }

    #[test]
    fn recovery_snapshot_and_aidw_archive_roundtrip() {
        let tmp = TempDir::new().expect("temp dir");
        let engine = StorageEngine::open(tmp.path()).expect("open db");
        let ws = engine.list_workspaces().unwrap().remove(0);
        let (proj, board) = engine
            .create_project(&ws.id, "Physics Lecture", "Kinematics", &["physics".into()])
            .expect("create proj");
        let _ = engine
            .create_board(&proj.id, "Graphs", BoardBackground::Dotted, CanvasTheme::Dark)
            .expect("create board 2");

        // Create recovery snapshot
        let rec_info = engine.create_recovery_snapshot(&proj.id).expect("snapshot");
        assert!(rec_info.has_recovery);
        assert_eq!(rec_info.snapshot_count, 1);

        // Delete board 1 objects & restore
        engine.replace_board_objects(&board.id, &[]).expect("clear");
        let restored = engine.restore_latest_recovery(&proj.id).expect("restore");
        assert_eq!(restored.id, proj.id);

        // Export & import .aidw zip
        let archive_path = tmp.path().join("physics.aidw");
        let bytes_written = engine
            .export_project_aidw(&proj.id, &archive_path)
            .expect("export aidw");
        assert!(bytes_written > 0);

        let imported = engine
            .import_project_aidw(&ws.id, &archive_path)
            .expect("import aidw");
        assert!(imported.name.contains("Physics Lecture"));
        let imported_boards = engine.list_boards(&imported.id).expect("boards");
        assert_eq!(imported_boards.len(), 2);
    }

    #[test]
    fn math_evaluator_and_geometry_helpers() {
        let res = evaluate_expression("2 + 3 * 4 - sqrt(16)", None).expect("eval");
        assert!((res - 10.0).abs() < 1e-9);

        let trig = evaluate_expression("sin(pi / 2) + cos(0)", None).expect("trig");
        assert!((trig - 2.0).abs() < 1e-9);

        let samples = sample_function("x^2", -2.0, 2.0, 5).expect("sample");
        assert_eq!(samples.len(), 5);
        assert!((samples[0].1 - 4.0).abs() < 1e-9);

        assert_eq!(snap_to_grid(23.0, 20.0), 20.0);
        assert!(!is_safe_archive_path("../evil.txt"));
        assert!(is_safe_archive_path("assets/img.png"));

        let smoothed = smooth_stroke_points(&[0.0, 0.0, 10.0, 10.0, 20.0, 0.0], 1);
        assert!(smoothed.len() >= 6);
        let simplified = simplify_stroke_points(&[0.0, 0.0, 5.0, 0.1, 10.0, 0.0], 0.5);
        assert_eq!(simplified.len(), 4);
    }

    #[test]
    fn svg_and_pdf_export_and_viewport_culling() {
        let tmp = TempDir::new().expect("temp dir");
        let obj = crate::core::objects::CanvasObject {
            id: "o1".to_string(),
            board_id: "b1".to_string(),
            page_id: None,
            object_type: ObjectType::Text,
            x: 50.0,
            y: 50.0,
            width: 200.0,
            height: 40.0,
            rotation: 0.0,
            z_index: 1,
            visible: true,
            locked: false,
            group_id: None,
            style: ObjectStyle::default(),
            payload: ObjectPayload::Text {
                content: "Hello AIDW".to_string(),
                list_type: None,
                underline: None,
                link: None,
            },
            created_at: "2026-01-01T00:00:00Z".to_string(),
            updated_at: "2026-01-01T00:00:00Z".to_string(),
        };

        let svg = export_board_svg("Demo", "#ffffff", std::slice::from_ref(&obj));
        assert!(svg.contains("<svg"));
        assert!(svg.contains("Hello AIDW"));

        let culled_in = cull_objects_to_viewport(
            std::slice::from_ref(&obj),
            &BoundingBox {
                x: 0.0,
                y: 0.0,
                width: 400.0,
                height: 400.0,
            },
            0.0,
        );
        assert_eq!(culled_in.len(), 1);

        let culled_out = cull_objects_to_viewport(
            std::slice::from_ref(&obj),
            &BoundingBox {
                x: 1000.0,
                y: 1000.0,
                width: 400.0,
                height: 400.0,
            },
            0.0,
        );
        assert_eq!(culled_out.len(), 0);

        // Create tiny 2x2 PNG and convert to PDF
        let img = image::RgbaImage::from_pixel(2, 2, image::Rgba([37, 99, 235, 255]));
        let mut png_bytes = Vec::new();
        {
            let mut cursor = std::io::Cursor::new(&mut png_bytes);
            image::DynamicImage::ImageRgba8(img)
                .write_to(&mut cursor, image::ImageFormat::Png)
                .expect("write png");
        }
        let pdf_path = tmp.path().join("board.pdf");
        let pdf_len = write_png_bytes_as_pdf(&png_bytes, &pdf_path).expect("write pdf");
        assert!(pdf_len > 100);
        let pdf_data = std::fs::read(&pdf_path).expect("read pdf");
        assert!(pdf_data.starts_with(b"%PDF-1.4"));
    }
}
