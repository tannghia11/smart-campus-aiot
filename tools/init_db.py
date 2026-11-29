"""Khoi tao co so du lieu MySQL: tao database, import schema.sql va seed.sql.

Chay:
    python tools/init_db.py              # tao DB + schema + du lieu mau
    python tools/init_db.py --schema     # chi tao DB + schema
    python tools/init_db.py --drop       # XOA HET database roi tao lai
    python tools/init_db.py --env-file .env.cloud   # dung env cloud (local)
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

import pymysql
from dotenv import dotenv_values
from pymysql.cursors import Cursor

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from backend.config import get_settings  # noqa: E402


def run_script(conn, sql_text: str, label: str) -> int:
    """Chay script SQL theo tung cau lenh; tra ve so cau lenh that bai."""
    cleaned_lines = []
    for line in sql_text.splitlines():
        stripped = line.strip()
        if stripped.startswith("--") or stripped.startswith("#"):
            continue
        cleaned_lines.append(line)
    script = "\n".join(cleaned_lines)

    count = 0
    failures = 0
    for stmt in script.split(";"):
        stmt = stmt.strip()
        if not stmt:
            continue
        try:
            with conn.cursor() as cur:
                cur.execute(stmt)
            count += 1
        except Exception as exc:
            failures += 1
            print(f"  [LOI] {label}: {exc}")
            print(f"         cau lenh: {stmt[:130]}...")
    print(f"  [OK] {label}: {count}/{count + failures} cau lenh")
    return failures


def main() -> int:
    parser = argparse.ArgumentParser(description="Khoi tao co so du lieu Smart Campus")
    parser.add_argument("--schema", action="store_true", help="Chi tao schema, khong nap du lieu mau")
    parser.add_argument("--drop", action="store_true", help="Xoa database truoc khi tao lai")
    parser.add_argument("--seed-only", action="store_true", help="Chi nap du lieu mau")
    parser.add_argument(
        "--env-file",
        type=Path,
        help="Doc env tu file khac, vi du .env.cloud (khong ghi de .env local)",
    )
    args = parser.parse_args()

    if args.env_file:
        if not args.env_file.is_file():
            print(f"\n[LOI] Khong tim thay env file: {args.env_file}\n")
            return 1
        for key, value in dotenv_values(args.env_file).items():
            if key and value is not None:
                os.environ[key] = value
        print(f"  Env file: {args.env_file}")

    s = get_settings()
    ssl_args = {"ssl": {"ssl_mode": "REQUIRED"}} if s.db_ssl else {}
    print("=" * 62)
    print("  SMART CAMPUS AIoT - Khoi tao co so du lieu")
    print(f"  MySQL  : {s.db_host}:{s.db_port}")
    print(f"  Database: {s.db_name}")
    print(f"  User   : {s.db_user}")
    print("=" * 62)

    try:
        conn = pymysql.connect(
            host=s.db_host,
            port=s.db_port,
            user=s.db_user,
            password=s.db_password,
            charset="utf8mb4",
            autocommit=True,
            cursorclass=Cursor,
            **ssl_args,
        )
    except pymysql.err.OperationalError as exc:
        print(f"\n[LOI] Khong ket noi duoc MySQL: {exc}\n")
        print("Huong dan:")
        print("  1. Cai MySQL/MariaDB va khoi dong service")
        print("  2. Tao user co quyen:")
        print(f"     CREATE USER '{s.db_user}'@'localhost' IDENTIFIED BY '{s.db_password}';")
        print(f"     GRANT ALL PRIVILEGES ON *.* TO '{s.db_user}'@'localhost';")
        print("     FLUSH PRIVILEGES;")
        print("  3. Hoac chay voi user root: sua DB_USER/DB_PASSWORD trong .env")
        return 1

    failures = 0
    with conn:
        if not args.seed_only:
            if args.drop:
                print(f"\n[DROP] Xoa database {s.db_name}...")
                with conn.cursor() as cur:
                    cur.execute(f"DROP DATABASE IF EXISTS `{s.db_name}`")
            print("\n[1/2] Nap schema.sql ...")
            failures += run_script(
                conn, (BASE_DIR / "db" / "schema.sql").read_text(encoding="utf-8"), "schema"
            )

        if not args.schema:
            print("\n[2/2] Nap seed.sql ...")
            failures += run_script(
                conn, (BASE_DIR / "db" / "seed.sql").read_text(encoding="utf-8"), "seed"
            )

    print("\nKet qua:")
    with pymysql.connect(
        host=s.db_host, port=s.db_port, user=s.db_user,
        password=s.db_password, database=s.db_name, charset="utf8mb4",
        **ssl_args,
    ) as c2, c2.cursor() as cur:
        cur.execute("SHOW TABLES")
        tables = [r[0] for r in cur.fetchall()]
        print(f"  {len(tables)} bang: {', '.join(tables)}")
        for t in (
            "auth_accounts", "users", "parking_logs", "swimming_pool_logs",
            "shower_system_logs", "garden_logs", "alerts", "nodes",
            "system_settings", "classroom_access_logs",
        ):
            if t in tables:
                cur.execute(f"SELECT COUNT(*) FROM `{t}`")
                print(f"    - {t:<24} {cur.fetchone()[0]:>6} dong")
        if "auth_accounts" in tables:
            cur.execute(
                "SELECT email, role FROM auth_accounts WHERE email = 'admin@campus.edu.vn'"
            )
            admin = cur.fetchone()
            if admin:
                print(f"  Admin mac dinh: {admin[0]} ({admin[1]}) / admin123")

    if failures:
        print(f"\n[LOI] {failures} cau lenh SQL that bai. Xem log o tren truoc khi chay backend.")
        return 1

    print("\nHoan tat! Bay ban chay:  python run.py\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
