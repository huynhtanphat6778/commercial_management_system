import sqlite3
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

from app import create_app


class EmployeeAssignmentTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        root = Path(self.temp_dir.name)
        self.app = create_app({
            "TESTING": True,
            "SECRET_KEY": "test-secret",
            "DATABASE": str(root / "test.sqlite3"),
            "UPLOAD_FOLDER": str(root / "uploads"),
            "WTF_CSRF_ENABLED": False,
        })
        self.manager = self.app.test_client()
        self.employee = self.app.test_client()
        conn = sqlite3.connect(self.app.config["DATABASE"])
        try:
            self.manager_id = conn.execute(
                "SELECT id FROM users WHERE role='manager' LIMIT 1"
            ).fetchone()[0]
            self.employee_id = conn.execute(
                "SELECT id FROM users WHERE role='employee' LIMIT 1"
            ).fetchone()[0]
            customer_id = conn.execute(
                "SELECT id FROM users WHERE role='customer' LIMIT 1"
            ).fetchone()[0]
            yesterday = (date.today() - timedelta(days=1)).isoformat()
            cursor = conn.execute(
                "INSERT INTO orders(user_id,address,payment,status,total,created_at) "
                "VALUES(?, 'Địa chỉ thử', 'COD', 'pending', 100000, ?)",
                (customer_id, f"{yesterday}T10:00:00"),
            )
            self.order_id = cursor.lastrowid
            conn.commit()
        finally:
            conn.close()

        with self.manager.session_transaction() as session:
            session["user_id"] = self.manager_id
        with self.employee.session_transaction() as session:
            session["user_id"] = self.employee_id

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_assignment_today_uses_assignment_date_not_order_date(self):
        response = self.manager.post(
            f"/staff/orders/{self.order_id}/assign",
            data={"employee_id": str(self.employee_id)},
        )
        self.assertEqual(response.status_code, 302)

        conn = sqlite3.connect(self.app.config["DATABASE"])
        try:
            assigned_at = conn.execute(
                "SELECT assigned_at FROM orders WHERE id=?", (self.order_id,)
            ).fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(date.fromisoformat(assigned_at[:10]), date.today())

        dashboard = self.employee.get("/employee")
        self.assertEqual(dashboard.status_code, 200)
        self.assertIn(f"#{self.order_id}".encode(), dashboard.data)


if __name__ == "__main__":
    unittest.main()
