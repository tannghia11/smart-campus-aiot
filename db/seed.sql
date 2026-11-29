-- =====================================================================
--  SMART CAMPUS AIoT  -  Du lieu mau (Seed data)
--  mysql -u root -p < db/seed.sql
-- =====================================================================

USE campus_iot;

-- ---------------------------------------------------------------------
-- 1. TAI KHOAN DANG NHAP (JWT)
--    Mat khau mac dinh cua admin/staff/student mau: admin123
-- ---------------------------------------------------------------------
INSERT INTO auth_accounts (email, password_hash, full_name, role, status) VALUES
('admin@campus.edu.vn', '$2b$12$dDgDZ1SgKv2dUKW0ymaCR.toHc6Y9aZkdL0cg.dFf/jZpsngKqU7W', 'Quan tri vien Campus', 'admin', 'active'),
('staff@campus.edu.vn', '$2b$12$dDgDZ1SgKv2dUKW0ymaCR.toHc6Y9aZkdL0cg.dFf/jZpsngKqU7W', 'Nhan vien Campus', 'staff', 'active'),
('student@campus.edu.vn', '$2b$12$dDgDZ1SgKv2dUKW0ymaCR.toHc6Y9aZkdL0cg.dFf/jZpsngKqU7W', 'Sinh vien mau', 'student', 'active')
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), role = VALUES(role), status = VALUES(status);

-- ---------------------------------------------------------------------
-- 2. NGUOI DUNG (Sinh vien / Giang vien / Nhan vien / Khach)
--    RFID UID 8 ky tu hex, Bien so theo format 51A-12345
--    finger_id: ID template van tay R305 (enroll tren node qua Serial,
--               chay: "e <id>" trong Serial Monitor cua classroom_a101)
-- ---------------------------------------------------------------------
INSERT INTO users (user_code, full_name, user_type, rfid_uid, finger_id, plate_number, balance, phone, email, department, face_image, status) VALUES
('SV2001001', 'Nguyen Van An',    'student', 'A1B2C3D4', 1, '51A-12345', 250000.00, '0901000001', 'an.nguyen@sv.edu.vn',    'Cong nghe thong tin', '/faces/sv2001001.jpg', 'active'),
('SV2001002', 'Tran Thi Binh',    'student', 'B2C3D4E5', 2, '51A-12346', 185000.00, '0901000002', 'binh.tran@sv.edu.vn',     'Ky thuat phan mem',   '/faces/sv2001002.jpg', 'active'),
('SV2001003', 'Le Van Cuong',     'student', 'C3D4E5F6', 3, '51B-22345', 320000.00, '0901000003', 'cuong.le@sv.edu.vn',      'Dien tu vien thong', '/faces/sv2001003.jpg', 'active'),
('SV2001004', 'Pham Thi Dung',    'student', 'D4E5F6A7', 4, '51B-22346',  95000.00, '0901000004', 'dung.pham@sv.edu.vn',     'Cong nghe thong tin', '/faces/sv2001004.jpg', 'active'),
('SV2001005', 'Hoang Van Em',     'student', 'E5F6A7B8', 5, '51B-22347', 410000.00, '0901000005', 'em.hoang@sv.edu.vn',      'Tu dong hoa',        '/faces/sv2001005.jpg', 'active'),
('SV2001006', 'Do Van Giang',     'student', 'F6A7B8C9', NULL, '51C-32345', 15000.00, '0901000006', 'giang.do@sv.edu.vn',    'Khoa hoc may tinh',   '/faces/sv2001006.jpg', 'active'),
('GV1002001', 'Bui Thi Lan',      'teacher', 'A7B8C9D0', 6, '30H-11223', 480000.00, '0902000001', 'lan.bui@gv.edu.vn',       'Khoa hoc may tinh',   '/faces/gv1002001.jpg', 'active'),
('GV1002002', 'Vu Van Mai',       'teacher', 'B8C9D0E1', 7, '30H-11224', 455000.00, '0902000002', 'mai.vu@gv.edu.vn',        'Toan - Tin hoc',      '/faces/gv1002002.jpg', 'active'),
('NV1003001', 'Nguyen Van Nam',   'staff',   'C9D0E1F2', 8, '51D-42345', 620000.00, '0903000001', 'nam.nguyen@uni.edu.vn',   'Van phong khoa',      '/faces/nv1003001.jpg', 'active'),
('NV1003002', 'Tran Thi Oanh',    'staff',   'D0E1F2A3', NULL, NULL,       300000.00, '0903000002', 'oanh.tran@uni.edu.vn',   'Phong IT',           '/faces/nv1003002.jpg', 'active'),
('KH1004001', 'Khach vang lai',   'visitor', 'E1F2A3B4', NULL, '51X-99999', 50000.00, '0904000001', 'khach01@gmail.com',      'Khach',              NULL, 'active'),
('KH1004002', 'Khach vang lai 2', 'visitor', 'F2A3B4C5', NULL, '51X-99998', 50000.00, '0904000002', 'khach02@gmail.com',      'Khach',              NULL, 'blocked')
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), department = VALUES(department), face_image = VALUES(face_image);

-- ---------------------------------------------------------------------
-- 3. THIET BI (Master tu dong dang ky them node khi nhan tin dang ky)
-- ---------------------------------------------------------------------
INSERT INTO nodes (node_id, name, role, location, firmware, ip_address, status) VALUES
('master',      'Smart Campus Master',    'master',   'Phong IT',       '1.0.0',  '192.168.1.100', 'online'),
('parking-01',  'Smart Parking Node',     'parking',  'Cong nha xe',    '1.0.0',  '192.168.1.11',  'offline'),
('parking-02',  'Smart Parking Node 2',   'parking',  'Cong nha xe phu','1.0.0',  '192.168.1.16',  'offline'),
('pool-01',     'Smart Swimming Pool Node','pool',    'Ho boi',         '1.0.0',  '192.168.1.12',  'offline'),
('garden-01',   'Smart Garden Node',      'garden',   'Vuon truong',    '1.0.0',  '192.168.1.13',  'offline'),
('garden-02',   'Smart Garden Node 2',    'garden',   'Vuon sau truong','1.0.0',  '192.168.1.14',  'offline'),
('classroom_a101','Classroom A101 Node', 'expansion','Phong hoc A101', '2.1.0',  '192.168.1.15',  'offline'),
('expansion-01','Future Expansion Node',  'expansion','Khu thi nghiem','0.1.0',  '192.168.1.20',  'offline')
ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role), location = VALUES(location);

-- ---------------------------------------------------------------------
-- 4. CAU HINH TUOI TUONG
-- ---------------------------------------------------------------------
INSERT INTO garden_nodes (node_id, zone_name, mode, soil_threshold) VALUES
('garden-01', 'Vuon truong',  'auto', 30.00),
('garden-02', 'Vuon sau truong', 'auto', 32.00)
ON DUPLICATE KEY UPDATE zone_name = VALUES(zone_name);

-- ---------------------------------------------------------------------
-- 5. NGUONG HE THONG (co the chinh tu API /api/settings)
-- ---------------------------------------------------------------------
INSERT INTO system_settings (setting_key, setting_value) VALUES
('pool_small_min_cm', '120'),
('pool_large_min_cm', '160'),
('pool_small_min_m', '1.2'),
('pool_large_min_m', '1.6'),
('garden_soil_min', '30'),
('garden_soil_max', '60')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);

-- ---------------------------------------------------------------------
-- 6. LICH SU HO BOI (so phut truoc thoi diem chay lenh)
-- ---------------------------------------------------------------------
INSERT INTO swimming_pool_logs
    (node_id, user_id, height_cm, pool_type, min_required_cm, access_result, gate_status, note, recorded_at)
SELECT
    'pool-01', t.user_id, t.height_cm, t.pool_type, t.min_required_cm,
    t.access_result, t.gate_status, t.note, NOW() - INTERVAL t.offset_min MINUTE
FROM (
    SELECT 1 AS idx, 1 AS user_id, 168.50 AS height_cm, 'small' AS pool_type, 120.00 AS min_required_cm, 'granted' AS access_result, 'open' AS gate_status, 'Dat nguong ho nho' AS note, 3 AS offset_min UNION ALL
    SELECT 2, 2, 155.00, 'small', 120.00, 'granted', 'open', 'Dat nguong ho nho', 12 UNION ALL
    SELECT 3, 3, 172.00, 'large', 160.00, 'granted', 'open', 'Dat nguong ho lon', 21 UNION ALL
    SELECT 4, 4, 132.50, 'large', 160.00, 'denied_height', 'closed', 'Thap hon 160 cm', 35 UNION ALL
    SELECT 5, 5, 181.00, 'large', 160.00, 'granted', 'open', 'Dat nguong ho lon', 48 UNION ALL
    SELECT 6, 6, 118.00, 'small', 120.00, 'denied_height', 'closed', 'Thap hon 120 cm', 62 UNION ALL
    SELECT 7, 1, 176.00, 'small', 120.00, 'granted', 'open', 'Dat nguong ho nho', 85 UNION ALL
    SELECT 8, 7, 159.00, 'large', 160.00, 'denied_height', 'closed', 'Thap hon 160 cm', 110 UNION ALL
    SELECT 9, 8, 165.50, 'large', 160.00, 'granted', 'open', 'Dat nguong ho lon', 145 UNION ALL
    SELECT 10, 9, 125.00, 'small', 120.00, 'granted', 'open', 'Dat nguong ho nho', 190
) AS t;

-- ---------------------------------------------------------------------
-- 7. LICH SU CAM BIEN TAM TRANG
-- ---------------------------------------------------------------------
INSERT INTO shower_system_logs
    (node_id, person_detected, sprayer_state, trigger_mode, recorded_at)
SELECT
    'pool-01', t.person_detected, t.sprayer_state, t.trigger_mode,
    NOW() - INTERVAL t.offset_min MINUTE
FROM (
    SELECT 1 AS idx, 1 AS person_detected, 'on' AS sprayer_state, 'auto' AS trigger_mode, 2 AS offset_min UNION ALL
    SELECT 2, 1, 'on', 'auto', 9 UNION ALL
    SELECT 3, 0, 'off', 'auto', 18 UNION ALL
    SELECT 4, 0, 'off', 'manual', 27 UNION ALL
    SELECT 5, 1, 'on', 'auto', 41 UNION ALL
    SELECT 6, 1, 'on', 'manual', 56 UNION ALL
    SELECT 7, 0, 'off', 'auto', 78 UNION ALL
    SELECT 8, 1, 'on', 'auto', 96
) AS t;

-- ---------------------------------------------------------------------
-- 8. DU LIEU MOI TRUONG (24 gio gan nhat, moi 15 phut)
-- ---------------------------------------------------------------------
INSERT INTO garden_logs
    (node_id, soil_moisture, temperature, humidity, light_intensity, water_level, pump_mode, pump_state, recorded_at)
SELECT
    t.node_id,
    ROUND(t.soil + (RAND() - 0.5) * 3, 2),
    ROUND(t.temp  + (RAND() - 0.5) * 1.5, 2),
    ROUND(t.hum   + (RAND() - 0.5) * 4, 2),
    ROUND(t.lux   * (0.7 + RAND() * 0.6), 0),
    ROUND(t.water - (t.step * 0.35) + (RAND() - 0.5), 2),
    'auto',
    IF(t.step % 8 < 2, 'on', 'off'),
    NOW() - INTERVAL t.step * 15 MINUTE
FROM (
    SELECT 'garden-01' AS node_id, 42.0 AS soil, 29.5 AS temp, 71.0 AS hum,
           18000.0 AS lux, 92.0 AS water, n AS step
    FROM (
        SELECT (a.n + b.n * 10 + c.n * 100) AS n
        FROM
            (SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
             UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) a,
            (SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
             UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) b,
            (SELECT 0 AS n UNION ALL SELECT 1) c
    ) seq
) AS t;

INSERT INTO alerts (node_id, subsystem, level, code, message, payload, acknowledged)
VALUES
('garden-02', 'garden', 'warning', 'GARDEN_LOW_WATER',
 'Vuon sau truong: muc nuoc 22% - can bo sung nuoc',
 JSON_OBJECT('node_id', 'garden-02', 'water_level', 22), 0),
('pool-01', 'pool', 'warning', 'POOL_DENIED_HEIGHT',
 'Ho boi: nguoi dung 159 cm khong du dieu kien ho lon (160 cm)',
 JSON_OBJECT('node_id', 'pool-01', 'height_cm', 159, 'pool_type', 'large'), 0);

-- ---------------------------------------------------------------------
-- 9. SMART CLASSROOM - Trang thai ban dau phong hoc A101
-- ---------------------------------------------------------------------
INSERT INTO classroom_states (room_id, node_id, room_name, status, subject, teacher, students, temp, humidity, light_state, fan_state, device_mode, air_quality)
VALUES ('A101', 'classroom_a101', 'Phong hoc A101', 'WAITING', NULL, NULL, NULL, 28.50, 65.00, 'off', 'off', 'auto', 42.00)
ON DUPLICATE KEY UPDATE room_name = VALUES(room_name), node_id = VALUES(node_id);

INSERT INTO classroom_access_logs (room_id, node_id, finger_id, user_id, result, confidence, created_at)
SELECT 'A101', 'classroom_a101', u.finger_id, u.id, 'granted', 180, NOW() - INTERVAL t.offset_min MINUTE
FROM (
    SELECT 'GV1002001' AS code, 30 AS offset_min
    UNION ALL SELECT 'SV2001001', 25
    UNION ALL SELECT 'SV2001002', 22
    UNION ALL SELECT 'SV2001003', 18
    UNION ALL SELECT 'SV2001004', 12
    UNION ALL SELECT 'SV2001005', 8
) t JOIN users u ON u.user_code = t.code
WHERE NOT EXISTS (SELECT 1 FROM classroom_access_logs WHERE room_id = 'A101');

-- Xac nhan du lieu da nap
SELECT 'users' AS bang, COUNT(*) AS so_dong FROM users
UNION ALL SELECT 'auth_accounts', COUNT(*) FROM auth_accounts
UNION ALL SELECT 'parking_logs', COUNT(*) FROM parking_logs
UNION ALL SELECT 'swimming_pool_logs', COUNT(*) FROM swimming_pool_logs
UNION ALL SELECT 'shower_system_logs', COUNT(*) FROM shower_system_logs
UNION ALL SELECT 'garden_logs', COUNT(*) FROM garden_logs
UNION ALL SELECT 'alerts', COUNT(*) FROM alerts
UNION ALL SELECT 'nodes', COUNT(*) FROM nodes
UNION ALL SELECT 'system_settings', COUNT(*) FROM system_settings
UNION ALL SELECT 'classroom_access_logs', COUNT(*) FROM classroom_access_logs;
