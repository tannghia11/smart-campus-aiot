-- =====================================================================
--  SMART CAMPUS AIoT  -  Co so du lieu (MySQL / MariaDB)
--  De tai: He sinh thai Smart Campus AIoT su dung mang ESP32 phan tan
--
--  Cach dung:
--    mysql -u root -p < db/schema.sql
-- =====================================================================

CREATE DATABASE IF NOT EXISTS campus_iot
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE campus_iot;

-- Tai khoan dang nhap JWT (admin / staff / student)
CREATE TABLE IF NOT EXISTS auth_accounts (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    email         VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name     VARCHAR(120) NOT NULL,
    role          VARCHAR(16)  NOT NULL DEFAULT 'student',
    status        VARCHAR(16)  NOT NULL DEFAULT 'active',
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_auth_role (role),
    INDEX idx_auth_status (status),
    CONSTRAINT ck_auth_role CHECK (role IN ('admin','staff','student')),
    CONSTRAINT ck_auth_status CHECK (status IN ('active','blocked'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Nguoi dung: sinh vien / giang vien / nhan vien / khach
CREATE TABLE IF NOT EXISTS users (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    user_code     VARCHAR(32)  NOT NULL UNIQUE,
    full_name     VARCHAR(120) NOT NULL,
    user_type     VARCHAR(20)  NOT NULL DEFAULT 'student',
    rfid_uid      VARCHAR(32)  UNIQUE,
    finger_id     INT          UNIQUE,
    plate_number  VARCHAR(16)  UNIQUE,
    balance       DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    phone         VARCHAR(20),
    email         VARCHAR(120),
    department    VARCHAR(100),
    face_image    VARCHAR(255),
    status        VARCHAR(16)  NOT NULL DEFAULT 'active',
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_type (user_type),
    INDEX idx_users_rfid (rfid_uid),
    INDEX idx_users_finger (finger_id),
    INDEX idx_users_plate (plate_number),
    INDEX idx_users_department (department),
    CONSTRAINT ck_users_type CHECK (user_type IN ('student','teacher','staff','visitor'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Lich su xe ra vao nha xe
CREATE TABLE IF NOT EXISTS parking_logs (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    user_id          INT NULL,
    node_id          VARCHAR(32)     NOT NULL DEFAULT 'parking-01',
    rfid_uid         VARCHAR(32),
    plate_number     VARCHAR(16),
    user_type        VARCHAR(20),
    event            VARCHAR(10)     NOT NULL,
    event_time       DATETIME        NOT NULL,
    entry_time       DATETIME        NULL,
    exit_time        DATETIME        NULL,
    duration_minutes INT             NULL,
    fee              DECIMAL(12,2)   NOT NULL DEFAULT 0.00,
    barrier_status   VARCHAR(10)     NOT NULL DEFAULT 'open',
    auth_result      VARCHAR(10)     NOT NULL DEFAULT 'granted',
    match_type       VARCHAR(20)     NOT NULL DEFAULT 'rfid_only',
    face_recognized  VARCHAR(64)     NULL,
    image_path       VARCHAR(255),
    note             VARCHAR(255),
    created_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_parking_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_parking_event (event),
    INDEX idx_parking_time (event_time),
    INDEX idx_parking_plate_event (plate_number, event),
    INDEX idx_parking_auth (auth_result)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Lich su do chieu cao va ket qua kiem tra dieu kien vao ho boi
CREATE TABLE IF NOT EXISTS swimming_pool_logs (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    node_id          VARCHAR(32)    NOT NULL DEFAULT 'pool-01',
    user_id          INT NULL,
    height_cm        DECIMAL(5,2)   NOT NULL,
    pool_type        VARCHAR(10)    NOT NULL,
    min_required_cm  DECIMAL(5,2)   NOT NULL,
    access_result    VARCHAR(16)    NOT NULL,
    gate_status      VARCHAR(10)    NOT NULL DEFAULT 'closed',
    note             VARCHAR(255),
    recorded_at      DATETIME       NOT NULL,
    created_at       DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pool_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_pool_node_time (node_id, recorded_at),
    INDEX idx_pool_result (access_result),
    INDEX idx_pool_type (pool_type),
    CONSTRAINT ck_pool_type CHECK (pool_type IN ('small','large')),
    CONSTRAINT ck_pool_result CHECK (access_result IN ('granted','denied_height')),
    CONSTRAINT ck_pool_gate CHECK (gate_status IN ('open','closed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Lich su cam bien nguoi va van phun tam trang
CREATE TABLE IF NOT EXISTS shower_system_logs (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    node_id         VARCHAR(32)   NOT NULL DEFAULT 'pool-01',
    person_detected TINYINT(1)    NOT NULL DEFAULT 0,
    sprayer_state   VARCHAR(6)    NOT NULL DEFAULT 'off',
    trigger_mode    VARCHAR(10)   NOT NULL DEFAULT 'auto',
    recorded_at     DATETIME      NOT NULL,
    created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_shower_node_time (node_id, recorded_at),
    INDEX idx_shower_state (sprayer_state),
    CONSTRAINT ck_shower_state CHECK (sprayer_state IN ('on','off')),
    CONSTRAINT ck_shower_trigger CHECK (trigger_mode IN ('auto','manual'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Du lieu moi truong va trang thai bom
CREATE TABLE IF NOT EXISTS garden_logs (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    node_id         VARCHAR(32)   NOT NULL DEFAULT 'garden-01',
    soil_moisture   DECIMAL(6,2)  NULL,
    temperature     DECIMAL(6,2)  NULL,
    humidity        DECIMAL(6,2)  NULL,
    light_intensity DECIMAL(8,2)  NULL,
    water_level     DECIMAL(6,2)  NULL,
    pump_mode       VARCHAR(12)   NULL,
    pump_state      VARCHAR(6)    NOT NULL DEFAULT 'off',
    recorded_at     DATETIME      NOT NULL,
    created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_garden_node_time (node_id, recorded_at),
    INDEX idx_garden_pump (pump_state)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Canh bao (Alert Center)
CREATE TABLE IF NOT EXISTS alerts (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    node_id         VARCHAR(32) NULL,
    subsystem       VARCHAR(20) NOT NULL,
    level           VARCHAR(10) NOT NULL DEFAULT 'info',
    code            VARCHAR(50) NOT NULL,
    message         TEXT        NOT NULL,
    payload         JSON        NULL,
    acknowledged    TINYINT(1)  NOT NULL DEFAULT 0,
    acknowledged_at DATETIME    NULL,
    acknowledged_by VARCHAR(64) NULL,
    created_at      DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_alerts_subsystem (subsystem),
    INDEX idx_alerts_level (level),
    INDEX idx_alerts_ack (acknowledged),
    INDEX idx_alerts_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================================
--  BANG MO RONG (ho tro giam sat + mo rong he thong)
-- =====================================================================

-- Registry thiet bi + trang thai online/offline
CREATE TABLE IF NOT EXISTS nodes (
    node_id        VARCHAR(32)  NOT NULL PRIMARY KEY,
    name           VARCHAR(80)  NOT NULL,
    role           VARCHAR(20)  NOT NULL DEFAULT 'expansion',
    location       VARCHAR(80)  NULL,
    firmware       VARCHAR(32)  NULL,
    ip_address     VARCHAR(45)  NULL,
    mac_address    VARCHAR(23)  NULL,
    rssi           INT          NULL,
    status         VARCHAR(10)  NOT NULL DEFAULT 'offline',
    uptime_seconds INT          NULL,
    free_heap      INT          NULL,
    last_seen      DATETIME     NULL,
    created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_nodes_role (role),
    INDEX idx_nodes_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Trang thai hien tai cua phong hoc (OLED + Dashboard)
CREATE TABLE IF NOT EXISTS classroom_states (
    room_id    VARCHAR(16)  NOT NULL PRIMARY KEY,
    node_id    VARCHAR(32)  NOT NULL DEFAULT 'classroom_a101',
    room_name  VARCHAR(80)  NULL,
    status     VARCHAR(20)  NOT NULL DEFAULT 'WAITING',
    subject    VARCHAR(80)  NULL,
    teacher    VARCHAR(80)  NULL,
    students   VARCHAR(20)  NULL,
    temp       DECIMAL(5,2) NULL,
    humidity   DECIMAL(5,2) NULL,
    light_state VARCHAR(6)  NOT NULL DEFAULT 'off',
    fan_state  VARCHAR(6)   NOT NULL DEFAULT 'off',
    device_mode VARCHAR(10) NOT NULL DEFAULT 'auto',
    air_quality DECIMAL(6,2) NULL,
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_classroom_node (node_id),
    INDEX idx_classroom_status (status),
    INDEX idx_classroom_light (light_state),
    INDEX idx_classroom_fan (fan_state)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Lich su quet van tay R305 tai phong hoc (diem danh / ra vao)
CREATE TABLE IF NOT EXISTS classroom_access_logs (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    room_id    VARCHAR(16) NOT NULL,
    node_id    VARCHAR(32) NOT NULL DEFAULT 'classroom_a101',
    finger_id  INT         NULL,
    user_id    INT         NULL,
    result     VARCHAR(10) NOT NULL DEFAULT 'denied',
    confidence INT         NULL,
    created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_classroom_access_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_classroom_access_room_time (room_id, created_at),
    INDEX idx_classroom_access_finger (finger_id),
    INDEX idx_classroom_access_result (result)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Cau hinh dieu khien tuoi cho tung zone
CREATE TABLE IF NOT EXISTS garden_nodes (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    node_id         VARCHAR(32)    NOT NULL UNIQUE,
    zone_name       VARCHAR(80)    NOT NULL DEFAULT 'Khu vuon',
    mode            VARCHAR(10)    NOT NULL DEFAULT 'auto',
    pump_state      VARCHAR(6)     NOT NULL DEFAULT 'off',
    soil_threshold  DECIMAL(6,2)   NOT NULL DEFAULT 30.00,
    last_watered_at DATETIME       NULL,
    updated_at      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_garden_node FOREIGN KEY (node_id) REFERENCES nodes(node_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Cau hinh nguong co the chinh tu Dashboard
CREATE TABLE IF NOT EXISTS system_settings (
    setting_key   VARCHAR(64)  NOT NULL PRIMARY KEY,
    setting_value VARCHAR(64)  NOT NULL,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Nhat ky lenh Master gui xuong node
CREATE TABLE IF NOT EXISTS control_commands (
    id        INT AUTO_INCREMENT PRIMARY KEY,
    node_id   VARCHAR(32)   NOT NULL,
    command   VARCHAR(40)   NOT NULL,
    payload   JSON         NULL,
    source    VARCHAR(20)   NOT NULL DEFAULT 'dashboard',
    result    VARCHAR(10)   NOT NULL DEFAULT 'sent',
    issued_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cmd_node (node_id),
    INDEX idx_cmd_issued (issued_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================================
--  VIEW TIEN ICH ( dung cho Dashboard + bao cao)
-- =====================================================================

-- Xe dang o trong bai (co entry, chua co exit)
CREATE OR REPLACE VIEW v_parking_occupied AS
SELECT p.id, p.plate_number, p.rfid_uid, p.user_type, p.entry_time,
       u.full_name, u.user_code, u.department, u.phone,
       TIMESTAMPDIFF(MINUTE, p.entry_time, NOW()) AS minutes_parked
FROM parking_logs p
LEFT JOIN users u ON u.id = p.user_id
WHERE p.event = 'entry' AND p.exit_time IS NULL;

-- Trang thai moi nhat cua tung khu vuon
CREATE OR REPLACE VIEW v_garden_latest AS
SELECT g.*
FROM garden_logs g
JOIN (
    SELECT node_id, MAX(recorded_at) AS max_time
    FROM garden_logs
    GROUP BY node_id
) t ON g.node_id = t.node_id AND g.recorded_at = t.max_time;
