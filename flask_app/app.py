"""Ứng dụng cửa hàng độc lập Flask/SQLite theo yêu cầu mở rộng."""
from __future__ import annotations

import csv
import calendar as calendar_module
import io
import os
import secrets
import sqlite3
import unicodedata
import re
import time
from urllib.parse import urlsplit
from io import BytesIO
from datetime import date, datetime, timedelta
from functools import wraps
from pathlib import Path
from dotenv import load_dotenv

from flask import (Blueprint, Flask, abort, flash, g, jsonify, make_response, redirect, render_template,
                   request, session, url_for, send_from_directory)
from flask_wtf.csrf import CSRFProtect, generate_csrf
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

def create_app(test_config=None):
    app = Flask(__name__, instance_relative_config=True)
    app.config.update(SECRET_KEY=os.getenv("SECRET_KEY", "dev-only-change-me"),
                      DATABASE=os.getenv("DATABASE_PATH", str(Path(app.instance_path) / "store.sqlite3")),
                      MAX_CONTENT_LENGTH=int(os.getenv("MAX_UPLOAD_MB", "5")) * 1024 * 1024,
                      SHIPPING_FEE=int(os.getenv("SHIPPING_FEE", "30000")),
                      BANK_NAME=os.getenv("BANK_NAME","Vietcombank"),BANK_ACCOUNT=os.getenv("BANK_ACCOUNT","0123456789"),
                      BANK_HOLDER=os.getenv("BANK_HOLDER","MOC STORE"),
                      FRONTEND_ORIGIN=os.getenv("FRONTEND_ORIGIN","http://127.0.0.1:5173"),
                      PERMANENT_SESSION_LIFETIME=timedelta(minutes=30), SESSION_REFRESH_EACH_REQUEST=True,
                      UPLOAD_FOLDER=str(Path(app.instance_path) / "uploads"))
    if test_config:
        app.config.update(test_config)
    auth_bp = Blueprint("auth", __name__)
    customer_bp = Blueprint("customer", __name__)
    employee_bp = Blueprint("employee", __name__)
    manager_bp = Blueprint("manager", __name__)
    Path(app.instance_path).mkdir(parents=True, exist_ok=True)
    Path(app.config["UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)
    CSRFProtect(app)

    def db():
        if "db" not in g:
            g.db = sqlite3.connect(app.config["DATABASE"])
            g.db.row_factory = sqlite3.Row
            g.db.execute("PRAGMA foreign_keys=ON")
        return g.db

    @app.teardown_appcontext
    def close_db(_error=None):
        conn = g.pop("db", None)
        if conn:
            conn.close()

    def init_db():
        conn = db()
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT NOT NULL DEFAULT '' COLLATE NOCASE, failed_login_attempts INTEGER NOT NULL DEFAULT 0, locked_until TEXT NOT NULL DEFAULT '', email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('customer','employee','manager')), is_active INTEGER NOT NULL DEFAULT 1,
          full_name TEXT NOT NULL, phone TEXT DEFAULT '', address TEXT DEFAULT '', annual_leave INTEGER NOT NULL DEFAULT 12,
          created_at TEXT NOT NULL DEFAULT (datetime('now')));
        CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL);
        CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT NOT NULL, sku TEXT UNIQUE NOT NULL,
          category_id INTEGER REFERENCES categories(id), price INTEGER NOT NULL CHECK(price>=0), cost INTEGER NOT NULL DEFAULT 0,
          stock INTEGER NOT NULL DEFAULT 0 CHECK(stock>=0), description TEXT DEFAULT '', image TEXT DEFAULT '',
          active INTEGER NOT NULL DEFAULT 1, deleted_at TEXT);
        CREATE TABLE IF NOT EXISTS cart_items(user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
          product_id INTEGER REFERENCES products(id), quantity INTEGER NOT NULL CHECK(quantity>0), PRIMARY KEY(user_id,product_id));
        CREATE TABLE IF NOT EXISTS coupons(code TEXT PRIMARY KEY, kind TEXT NOT NULL, amount INTEGER NOT NULL,
          expires TEXT, active INTEGER NOT NULL DEFAULT 1);
        CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), address TEXT NOT NULL,
          payment TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', total INTEGER NOT NULL,
          coupon TEXT DEFAULT '', note TEXT DEFAULT '', created_at TEXT NOT NULL,
          assigned_employee_id INTEGER REFERENCES users(id));
        CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY, order_id INTEGER REFERENCES orders(id),
          product_id INTEGER REFERENCES products(id), name TEXT NOT NULL, price INTEGER NOT NULL, quantity INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id),
          product_id INTEGER REFERENCES products(id), stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5), comment TEXT,
          UNIQUE(user_id,product_id));
        CREATE TABLE IF NOT EXISTS leave_requests(id INTEGER PRIMARY KEY, employee_id INTEGER REFERENCES users(id),
          kind TEXT NOT NULL, start_date TEXT NOT NULL, end_date TEXT NOT NULL, days INTEGER NOT NULL,
          reason TEXT NOT NULL, attachment TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'pending',
          reviewer_id INTEGER REFERENCES users(id), rejection_reason TEXT DEFAULT '', created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS leave_balances(user_id INTEGER REFERENCES users(id), year INTEGER NOT NULL,
          entitled INTEGER NOT NULL DEFAULT 12, used REAL NOT NULL DEFAULT 0, PRIMARY KEY(user_id,year));
        CREATE TABLE IF NOT EXISTS activity_logs(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id),
          action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT, before_value TEXT, after_value TEXT,
          created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, order_id INTEGER REFERENCES orders(id),
          kind TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', manager_note TEXT DEFAULT '');
        CREATE TABLE IF NOT EXISTS user_addresses(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          receiver_name TEXT NOT NULL,phone TEXT NOT NULL,address TEXT NOT NULL,is_default INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS order_status_history(id INTEGER PRIMARY KEY,order_id INTEGER NOT NULL REFERENCES orders(id),
          status TEXT NOT NULL,changed_by INTEGER REFERENCES users(id),changed_at TEXT NOT NULL,note TEXT DEFAULT '');
        CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY,order_id INTEGER NOT NULL REFERENCES orders(id),amount INTEGER NOT NULL,
          method TEXT NOT NULL,status TEXT NOT NULL,receipt TEXT DEFAULT '',confirmed_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          order_id INTEGER REFERENCES orders(id),title TEXT NOT NULL,body TEXT NOT NULL,read_at TEXT DEFAULT '',created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS suppliers(id INTEGER PRIMARY KEY,name TEXT NOT NULL,contact TEXT DEFAULT '',phone TEXT DEFAULT '',email TEXT DEFAULT '',address TEXT DEFAULT '');
        CREATE TABLE IF NOT EXISTS supplier_products(supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,PRIMARY KEY(supplier_id,product_id));
        CREATE TABLE IF NOT EXISTS stock_receipts(id INTEGER PRIMARY KEY,supplier_id INTEGER REFERENCES suppliers(id),status TEXT NOT NULL DEFAULT 'pending',
          note TEXT DEFAULT '',created_by INTEGER REFERENCES users(id),reviewed_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL,reviewed_at TEXT DEFAULT '');
        CREATE TABLE IF NOT EXISTS stock_receipt_items(id INTEGER PRIMARY KEY,receipt_id INTEGER NOT NULL REFERENCES stock_receipts(id) ON DELETE CASCADE,
          product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,quantity INTEGER NOT NULL CHECK(quantity>0),unit_cost INTEGER NOT NULL CHECK(unit_cost>=0));
        CREATE TABLE IF NOT EXISTS stock_adjustments(id INTEGER PRIMARY KEY,product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,delta INTEGER NOT NULL CHECK(delta<>0),
          reason TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',created_by INTEGER REFERENCES users(id),reviewed_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL,reviewed_at TEXT DEFAULT '');
        CREATE TABLE IF NOT EXISTS stock_movements(id INTEGER PRIMARY KEY,product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,kind TEXT NOT NULL,
          quantity INTEGER NOT NULL,reason TEXT NOT NULL,reference_type TEXT DEFAULT '',reference_id INTEGER,user_id INTEGER REFERENCES users(id),created_at TEXT NOT NULL);
        """)
        # Bổ sung cột an toàn cho database đã tạo từ bản trước.
        migrations={
          "users":{"username":"TEXT NOT NULL DEFAULT ''","role":"TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','employee','manager'))","is_active":"INTEGER NOT NULL DEFAULT 1","full_name":"TEXT NOT NULL DEFAULT ''","phone":"TEXT DEFAULT ''","address":"TEXT DEFAULT ''","annual_leave":"INTEGER NOT NULL DEFAULT 12","created_at":"TEXT NOT NULL DEFAULT (datetime('now'))","failed_login_attempts":"INTEGER NOT NULL DEFAULT 0","locked_until":"TEXT NOT NULL DEFAULT ''"},
          "products":{"low_stock_threshold":"INTEGER NOT NULL DEFAULT 5","created_at":"TEXT NOT NULL DEFAULT (datetime('now'))"},
          "orders":{"receiver_name":"TEXT NOT NULL DEFAULT ''","phone":"TEXT NOT NULL DEFAULT ''","customer_note":"TEXT NOT NULL DEFAULT ''","subtotal":"INTEGER NOT NULL DEFAULT 0","discount":"INTEGER NOT NULL DEFAULT 0","shipping_fee":"INTEGER NOT NULL DEFAULT 0","payment_status":"TEXT NOT NULL DEFAULT 'unpaid'","payment_method":"TEXT NOT NULL DEFAULT 'COD'","bank_reference":"TEXT NOT NULL DEFAULT ''","assigned_employee_id":"INTEGER REFERENCES users(id)","assigned_at":"TEXT NOT NULL DEFAULT ''"},
          "order_items":{"unit_cost":"INTEGER NOT NULL DEFAULT 0"},
          "coupons":{"max_uses":"INTEGER NOT NULL DEFAULT 0","used_count":"INTEGER NOT NULL DEFAULT 0"}}
        for table,columns in migrations.items():
            known={row[1] for row in conn.execute(f"PRAGMA table_info({table})")}
            for column,definition in columns.items():
                if column not in known: conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")
        for user in conn.execute("SELECT id,email FROM users WHERE username='' OR username IS NULL").fetchall():
            base=re.sub(r"[^a-zA-Z0-9_.-]", "", user["email"].split("@",1)[0]) or "user"
            candidate=base
            while conn.execute("SELECT 1 FROM users WHERE username=? COLLATE NOCASE AND id<>?",(candidate,user["id"])).fetchone(): candidate=f"{base}{user['id']}"
            conn.execute("UPDATE users SET username=? WHERE id=?",(candidate,user["id"]))
        conn.execute("CREATE TABLE IF NOT EXISTS password_reset_requests(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,status TEXT NOT NULL DEFAULT 'pending',created_at TEXT NOT NULL)")
        if not conn.execute("SELECT id FROM users WHERE role='manager' LIMIT 1").fetchone():
            email = os.getenv("MANAGER_EMAIL", "manager@example.com")
            password = os.getenv("MANAGER_PASSWORD", "Manager123!")
            conn.execute("INSERT OR IGNORE INTO users(email,password_hash,role,full_name) VALUES(?,?,?,?)",
                         (email, generate_password_hash(password), "manager", "Quản lý cửa hàng"))
        conn.execute("INSERT OR IGNORE INTO users(email,password_hash,role,full_name) VALUES(?,?,?,?)",
                     (os.getenv("EMPLOYEE_EMAIL","employee@example.com"),generate_password_hash(os.getenv("EMPLOYEE_PASSWORD","Employee123!")),"employee","Nhân viên mẫu"))
        conn.execute("INSERT OR IGNORE INTO users(email,password_hash,role,full_name) VALUES(?,?,?,?)",
                     (os.getenv("CUSTOMER_EMAIL","customer@example.com"),generate_password_hash(os.getenv("CUSTOMER_PASSWORD","Customer123!")),"customer","Khách hàng mẫu"))
        conn.execute("INSERT OR IGNORE INTO categories(name) VALUES('Thời trang')")
        for user in conn.execute("SELECT id,email FROM users WHERE username='' OR username IS NULL").fetchall():
            base=re.sub(r"[^a-zA-Z0-9_.-]", "", user["email"].split("@",1)[0]) or "user"
            candidate=base
            while conn.execute("SELECT 1 FROM users WHERE username=? COLLATE NOCASE AND id<>?",(candidate,user["id"])).fetchone(): candidate=f"{base}{user['id']}"
            conn.execute("UPDATE users SET username=? WHERE id=?",(candidate,user["id"]))
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username COLLATE NOCASE)")
        if conn.execute("SELECT COUNT(*) FROM products").fetchone()[0] == 0:
            cat = conn.execute("SELECT id FROM categories LIMIT 1").fetchone()[0]
            for sku, name, price, stock in [("AO-001", "Áo sơ mi Linen", 390000, 18),
                                            ("QUAN-001", "Quần ống rộng", 520000, 9),
                                            ("VAY-001", "Váy midi thanh lịch", 650000, 4)]:
                conn.execute("INSERT OR IGNORE INTO products(name,sku,category_id,price,cost,stock,description) VALUES(?,?,?,?,?,?,?)",
                             (name, sku, cat, price, price * 55 // 100, stock, "Thiết kế thoải mái, chất liệu cao cấp."))
        if conn.execute("SELECT COUNT(*) FROM stock_movements").fetchone()[0] == 0:
            for product in conn.execute("SELECT id,stock FROM products WHERE stock>0").fetchall():
                conn.execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,created_at) VALUES(?,?,?,?,?,?,?)",(product["id"],"initial",product["stock"],"Tồn đầu kỳ khi khởi tạo hệ thống","seed",product["id"],datetime.now().isoformat(timespec="seconds")))
        conn.commit()

    app.extensions["init_store_db"] = init_db

    @app.before_request
    def load_user():
        g.user = None
        if session.get("user_id"):
            last=session.get("last_activity"); now=time.time()
            if last and now-float(last)>1800:
                session.clear(); flash("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập để tiếp tục.","error")
                target=request.full_path[:-1] if request.full_path.endswith("?") else request.full_path
                return redirect(url_for("login",next=target))
            session["last_activity"]=now
            g.user = db().execute("SELECT * FROM users WHERE id=?", (session["user_id"],)).fetchone()
            if not g.user or not g.user["is_active"]:
                session.clear()
                g.user = None

    @app.after_request
    def prevent_private_page_cache(response):
        origin=request.headers.get("Origin","")
        if request.path.startswith("/api/") and origin==app.config["FRONTEND_ORIGIN"]:
            response.headers["Access-Control-Allow-Origin"]=origin
            response.headers["Access-Control-Allow-Credentials"]="true"
            response.headers["Access-Control-Allow-Headers"]="Content-Type, X-CSRFToken"
            response.headers["Access-Control-Allow-Methods"]="GET, POST, OPTIONS"
            response.headers["Vary"]="Origin"
        if getattr(g,"private_page",False) or g.user:
            response.headers["Cache-Control"]="no-store, no-cache, must-revalidate, private, max-age=0"
            response.headers["Pragma"]="no-cache"
            response.headers["Expires"]="0"
        return response


    @app.context_processor
    def globals_for_templates():
        current=getattr(g,"user",None)
        unread=db().execute("SELECT COUNT(*) FROM notifications WHERE user_id=? AND read_at=''",(current["id"],)).fetchone()[0] if current else 0
        status_names={"pending":"Chờ xác nhận","confirmed":"Đã xác nhận","preparing":"Đang chuẩn bị hàng","shipping":"Đang giao","completed":"Hoàn thành","cancelled":"Đã hủy","returned":"Đã hoàn trả","unpaid":"Chưa thanh toán","awaiting_transfer":"Chờ chuyển khoản","awaiting_confirmation":"Chờ xác nhận thanh toán","paid":"Đã thanh toán","refunded":"Đã hoàn tiền","approved":"Đã duyệt","rejected":"Từ chối","annual":"Phép năm","sick":"Nghỉ ốm","personal":"Việc riêng","unpaid_leave":"Không lương"}
        leave_status_names={"pending":"Chờ duyệt","approved":"Đã duyệt","rejected":"Từ chối"}
        return {"user": current, "unread_notifications": unread, "status_names": status_names, "leave_status_names":leave_status_names, "money": lambda n: f"{int(n):,} ₫".replace(',', '.')}

    def login_required(fn):
        @wraps(fn)
        def wrapped(*args, **kwargs):
            g.private_page=True
            if not g.user:
                flash("Vui lòng đăng nhập để tiếp tục.", "error")
                target=request.full_path[:-1] if request.full_path.endswith("?") else request.full_path
                if request.method!="GET" and request.referrer:
                    ref=urlsplit(request.referrer)
                    if not ref.netloc and ref.path.startswith("/"): target=ref.path+("?"+ref.query if ref.query else "")
                return redirect(url_for("login", next=target))
            return fn(*args, **kwargs)
        return wrapped

    def role_required(*roles):
        def decorate(fn):
            @wraps(fn)
            @login_required
            def wrapped(*args, **kwargs):
                if g.user["role"] not in roles:
                    return render_template("403.html"), 403
                return fn(*args, **kwargs)
            return wrapped
        return decorate

    def log(action, entity, entity_id=None, before=None, after=None):
        db().execute("INSERT INTO activity_logs(user_id,action,entity,entity_id,before_value,after_value,created_at) VALUES(?,?,?,?,?,?,?)",
                     (g.user["id"] if g.user else None, action, entity, str(entity_id or ""), str(before or ""), str(after or ""), datetime.now().isoformat(timespec="seconds")))

    def add_notification(user_id, order_id, title, body):
        db().execute("INSERT INTO notifications(user_id,order_id,title,body,created_at) VALUES(?,?,?,?,?)",
                     (user_id,order_id,title,body,datetime.now().isoformat(timespec="seconds")))

    def record_order_status(order_id, status, note=""):
        now=datetime.now().isoformat(timespec="seconds")
        previous=db().execute("SELECT status FROM orders WHERE id=?",(order_id,)).fetchone()
        db().execute("UPDATE orders SET status=?,note=? WHERE id=?",(status,note[:500],order_id))
        db().execute("INSERT INTO order_status_history(order_id,status,changed_by,changed_at,note) VALUES(?,?,?,?,?)",(order_id,status,g.user["id"],now,note[:500]))
        log("order-status","order",order_id,previous["status"] if previous else "",status)
        owner=db().execute("SELECT user_id FROM orders WHERE id=?",(order_id,)).fetchone()
        if owner:add_notification(owner["user_id"],order_id,"Cập nhật đơn hàng",f"Đơn #{order_id}: {status}.")

    def upload(field, extensions, private=False):
        file = request.files.get(field)
        if not file or not file.filename:
            return ""
        name = secure_filename(file.filename)
        ext = Path(name).suffix.lower()
        if ext not in extensions:
            raise ValueError("Định dạng tệp không được hỗ trợ.")
        safe = secrets.token_hex(16) + ext
        private_folder=("leave" if private is True else private if isinstance(private,str) else "")
        folder=Path(app.config["UPLOAD_FOLDER"])/private_folder
        folder.mkdir(parents=True,exist_ok=True)
        file.save(folder / safe)
        return (private_folder+"/" if private_folder else "")+safe

    def home_for(role):
        return {"customer": "shop", "employee": "employee_dashboard", "manager": "manager_dashboard"}[role]

    def safe_next(target):
        if not target or "\\" in target or any(ord(char)<32 for char in target): return None
        parsed=urlsplit(target)
        return target if not parsed.scheme and not parsed.netloc and parsed.path.startswith("/") and not parsed.path.startswith("//") else None

    def api_user_required(roles=()):
        if not g.user: return jsonify(message="Vui lòng đăng nhập để tiếp tục"),401
        if roles and g.user["role"] not in roles: return jsonify(message="Bạn không có quyền truy cập"),403
        return None

    @auth_bp.get("/api/auth/csrf")
    def api_csrf():
        return jsonify(csrfToken=generate_csrf())

    @auth_bp.post("/api/auth/login")
    def api_login():
        data=request.get_json(silent=True) or {}; username=str(data.get("username","")).strip()
        row=db().execute("SELECT * FROM users WHERE username=? COLLATE NOCASE OR email=? COLLATE NOCASE",(username,username.lower())).fetchone(); now=datetime.now()
        if row and not row["is_active"]: return jsonify(message="Tài khoản đã bị khóa, vui lòng liên hệ quản lý"),403
        if row and row["locked_until"] and row["locked_until"]>now.isoformat(timespec="seconds"):
            return jsonify(message="Sai tên đăng nhập hoặc mật khẩu"),401
        if not row or not check_password_hash(row["password_hash"],str(data.get("password",""))):
            if row:
                attempts=row["failed_login_attempts"]+1
                locked=(now+timedelta(minutes=10)).isoformat(timespec="seconds") if attempts>=5 else ""
                db().execute("UPDATE users SET failed_login_attempts=?,locked_until=? WHERE id=?",(attempts,locked,row["id"]));db().commit()
            return jsonify(message="Sai tên đăng nhập hoặc mật khẩu"),401
        db().execute("UPDATE users SET failed_login_attempts=0,locked_until='' WHERE id=?",(row["id"],));db().commit()
        session.clear();session.permanent=True
        session["user_id"]=row["id"];session["username"]=row["username"];session["role"]=row["role"];session["last_activity"]=time.time()
        return jsonify(user={"id":row["id"],"username":row["username"],"fullName":row["full_name"],"role":row["role"]})

    @auth_bp.post("/api/auth/register")
    def api_register():
        data=request.get_json(silent=True) or {}; username=str(data.get("username","")).strip()
        email=str(data.get("email","")).strip().lower(); password=str(data.get("password","")); confirm=str(data.get("confirmPassword",""))
        if len(username)<3: return jsonify(message="Tên đăng nhập cần ít nhất 3 ký tự"),400
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+",email): return jsonify(message="Email không đúng định dạng"),400
        if len(password)<6: return jsonify(message="Mật khẩu phải có ít nhất 6 ký tự"),400
        if password!=confirm: return jsonify(message="Hai mật khẩu không khớp"),400
        try:
            db().execute("INSERT INTO users(username,email,password_hash,role,full_name) VALUES(?,?,?,'customer',?)",(username,email,generate_password_hash(password),username))
            db().commit()
        except sqlite3.IntegrityError:
            existing=db().execute("SELECT username,email FROM users WHERE username=? COLLATE NOCASE OR email=? COLLATE NOCASE",(username,email)).fetchone()
            message="Tên đăng nhập đã tồn tại" if existing and existing["username"].lower()==username.lower() else "Email đã được sử dụng"
            return jsonify(message=message),409
        return jsonify(message="Đăng ký thành công"),201

    @auth_bp.get("/api/auth/me")
    def api_me():
        denied=api_user_required()
        if denied: return denied
        return jsonify(user={"id":g.user["id"],"username":g.user["username"],"fullName":g.user["full_name"],"role":g.user["role"]})

    @auth_bp.post("/api/auth/logout")
    def api_logout():
        session.clear()
        return jsonify(message="Bạn đã đăng xuất")

    @customer_bp.route("/api/customer/profile", methods=["GET","POST"])
    def api_profile():
        denied=api_user_required(("customer","employee","manager"))
        if denied: return denied
        if request.method=="POST":
            data=request.get_json(silent=True) or {}; name=str(data.get("fullName","")).strip()
            phone=str(data.get("phone","")).strip()[:30]; address=str(data.get("address","")).strip()[:500]
            if not name: return jsonify(message="Họ tên không được để trống"),400
            db().execute("UPDATE users SET full_name=?,phone=?,address=? WHERE id=?",(name,phone,address,g.user["id"]));db().commit()
        user=db().execute("SELECT username,email,full_name,phone,address,role FROM users WHERE id=?",(g.user["id"],)).fetchone()
        return jsonify(profile={"id":g.user["id"],"username":user["username"],"email":user["email"],"fullName":user["full_name"],"phone":user["phone"],"address":user["address"],"role":user["role"]})

    @customer_bp.get("/api/customer/orders")
    def api_orders():
        denied=api_user_required(("customer",))
        if denied: return denied
        rows=db().execute("SELECT * FROM orders WHERE user_id=? ORDER BY id DESC",(g.user["id"],)).fetchall(); result=[]
        for order in rows:
            items=db().execute("SELECT name,quantity FROM order_items WHERE order_id=?",(order["id"],)).fetchall()
            result.append({"id":order["id"],"status":order["status"],"paymentStatus":order["payment_status"],"paymentMethod":order["payment_method"],"total":order["total"],"createdAt":order["created_at"],"items":[dict(item) for item in items]})
        return jsonify(orders=result)

    def api_product(row):
        product_id = str(row["id"])
        image_url = url_for("uploaded_file", filename=row["image"]) if row["image"] else ""
        return {
            "id": product_id, "name": row["name"], "category": row["category"] or "Thời trang",
            "gender": "Unisex", "price": row["price"], "description": row["description"] or "",
            "artworkColor": "#C8B29B", "imageUrl": image_url, "sku": row["sku"],
            "variants": [{"id": product_id, "color": "Mặc định", "size": "Một cỡ",
                          "sku": row["sku"], "inStock": row["stock"] > 0}],
        }

    def api_cart(user_id):
        rows = db().execute("SELECT c.product_id,c.quantity,p.name,p.sku,p.price,p.image FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=? AND p.deleted_at IS NULL ORDER BY c.rowid", (user_id,)).fetchall()
        items = []
        for row in rows:
            image_url = url_for("uploaded_file", filename=row["image"]) if row["image"] else ""
            items.append({"id": str(row["product_id"]), "productId": str(row["product_id"]),
                          "productName": row["name"], "color": "Mặc định", "size": "Một cỡ",
                          "sku": row["sku"], "unitPrice": row["price"], "quantity": row["quantity"],
                          "lineTotal": row["price"] * row["quantity"], "imageUrl": image_url})
        subtotal = sum(item["lineTotal"] for item in items)
        shipping_fee = app.config["SHIPPING_FEE"] if subtotal else 0
        return {"items": items, "subtotal": subtotal, "shippingFee": shipping_fee,
                "total": subtotal + shipping_fee}

    @app.get("/api/catalog/filters")
    def api_catalog_filters():
        categories = [row[0] for row in db().execute("SELECT DISTINCT c.name FROM categories c JOIN products p ON p.category_id=c.id WHERE p.active=1 AND p.deleted_at IS NULL ORDER BY c.name")]
        prices = db().execute("SELECT COALESCE(MIN(price),0),COALESCE(MAX(price),0) FROM products WHERE active=1 AND deleted_at IS NULL").fetchone()
        return jsonify(categories=["Tất cả", *categories], genders=["Tất cả", "Nam", "Nữ", "Unisex"],
                       sizes=["Một cỡ"], colors=["Mặc định"],
                       priceRange={"min": prices[0], "max": prices[1]})

    @app.get("/api/catalog/products")
    def api_catalog_products():
        sql = "SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.active=1 AND p.deleted_at IS NULL"
        args = []
        query = request.args.get("query", "").strip()
        category = request.args.get("category", "").strip()
        if query:
            sql += " AND (p.name LIKE ? OR p.sku LIKE ?)"; args.extend([f"%{query}%", f"%{query}%"])
        if category and category != "Tất cả":
            sql += " AND c.name=?"; args.append(category)
        for key, operator in (("priceMin", ">="), ("priceMax", "<=")):
            raw = request.args.get(key, "")
            if raw:
                try: value = int(raw)
                except ValueError: return jsonify(message="Khoảng giá không hợp lệ"), 400
                sql += f" AND p.price{operator}?"; args.append(value)
        products = db().execute(sql + " ORDER BY p.id DESC", args).fetchall()
        return jsonify(products=[api_product(product) for product in products])

    @app.get("/api/catalog/products/<int:product_id>")
    def api_catalog_product(product_id):
        product = db().execute("SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=? AND p.active=1 AND p.deleted_at IS NULL", (product_id,)).fetchone()
        if not product: return jsonify(message="Không tìm thấy sản phẩm"), 404
        return jsonify(product=api_product(product))

    @customer_bp.get("/api/customer/cart")
    def api_get_cart():
        denied = api_user_required(("customer",))
        if denied: return denied
        return jsonify(cart=api_cart(g.user["id"]))

    @customer_bp.post("/api/customer/cart/items")
    def api_add_cart_item():
        denied = api_user_required(("customer",))
        if denied: return denied
        data = request.get_json(silent=True) or {}
        try: product_id, quantity = int(data.get("productId", 0)), int(data.get("quantity", 1))
        except (TypeError, ValueError): return jsonify(message="Sản phẩm hoặc số lượng không hợp lệ"), 400
        product = db().execute("SELECT stock FROM products WHERE id=? AND active=1 AND deleted_at IS NULL", (product_id,)).fetchone()
        if not product or quantity < 1: return jsonify(message="Sản phẩm không còn bán hoặc số lượng không hợp lệ"), 400
        current = db().execute("SELECT quantity FROM cart_items WHERE user_id=? AND product_id=?", (g.user["id"], product_id)).fetchone()
        if (current["quantity"] if current else 0) + quantity > product["stock"]:
            return jsonify(message="Số lượng vượt quá tồn kho"), 409
        db().execute("INSERT INTO cart_items(user_id,product_id,quantity) VALUES(?,?,?) ON CONFLICT(user_id,product_id) DO UPDATE SET quantity=quantity+excluded.quantity", (g.user["id"], product_id, quantity))
        db().commit()
        return jsonify(cart=api_cart(g.user["id"]))

    @customer_bp.post("/api/customer/cart/items/<int:product_id>")
    def api_update_cart_item(product_id):
        denied = api_user_required(("customer",))
        if denied: return denied
        data = request.get_json(silent=True) or {}
        try: quantity = int(data.get("quantity", 0))
        except (TypeError, ValueError): return jsonify(message="Số lượng không hợp lệ"), 400
        if quantity <= 0:
            db().execute("DELETE FROM cart_items WHERE user_id=? AND product_id=?", (g.user["id"], product_id))
        else:
            product = db().execute("SELECT stock FROM products WHERE id=? AND active=1 AND deleted_at IS NULL", (product_id,)).fetchone()
            if not product or quantity > product["stock"]: return jsonify(message="Số lượng vượt quá tồn kho"), 409
            db().execute("UPDATE cart_items SET quantity=? WHERE user_id=? AND product_id=?", (quantity, g.user["id"], product_id))
        db().commit()
        return jsonify(cart=api_cart(g.user["id"]))

    @customer_bp.post("/api/customer/checkout")
    def api_checkout():
        denied = api_user_required(("customer",))
        if denied: return denied
        data = request.get_json(silent=True) or {}
        receiver = str(data.get("name", "")).strip()[:120]
        phone = str(data.get("phone", "")).strip()[:30]
        address = str(data.get("address", "")).strip()[:500]
        payment = data.get("paymentMethod")
        payment = "BANK" if payment == "ONLINE" else payment
        if not receiver or not phone or not address: return jsonify(message="Nhập họ tên, số điện thoại và địa chỉ giao hàng"), 400
        if payment not in ("COD", "BANK"): return jsonify(message="Phương thức thanh toán không hợp lệ"), 400
        conn = db(); conn.execute("BEGIN IMMEDIATE")
        items = conn.execute("SELECT c.quantity,p.* FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=?", (g.user["id"],)).fetchall()
        if not items or any(item["quantity"] > item["stock"] or not item["active"] or item["deleted_at"] for item in items):
            conn.rollback(); return jsonify(message="Giỏ hàng trống hoặc sản phẩm vừa hết hàng"), 409
        subtotal = sum(item["price"] * item["quantity"] for item in items)
        shipping_fee = app.config["SHIPPING_FEE"]; total = subtotal + shipping_fee
        now = datetime.now().isoformat(timespec="seconds")
        payment_status = "unpaid"
        cur = conn.execute("INSERT INTO orders(user_id,address,payment,status,total,created_at,receiver_name,phone,subtotal,shipping_fee,payment_status,payment_method) VALUES(?,?,?,'pending',?,?,?,?,?,?,?,?)",
                           (g.user["id"], address, payment, total, now, receiver, phone, subtotal, shipping_fee, payment_status, payment))
        order_id = cur.lastrowid
        conn.execute("INSERT INTO order_status_history(order_id,status,changed_by,changed_at,note) VALUES(?,?,?,?,?)", (order_id, "pending", g.user["id"], now, "Đơn hàng được tạo từ cửa hàng"))
        conn.execute("INSERT INTO payments(order_id,amount,method,status,created_at) VALUES(?,?,?,?,?)", (order_id, total, payment, payment_status, now))
        for item in items:
            changed = conn.execute("UPDATE products SET stock=stock-? WHERE id=? AND stock>=? AND active=1 AND deleted_at IS NULL", (item["quantity"], item["id"], item["quantity"]))
            if changed.rowcount != 1:
                conn.rollback(); return jsonify(message="Tồn kho vừa thay đổi, vui lòng kiểm tra lại giỏ hàng"), 409
            conn.execute("INSERT INTO order_items(order_id,product_id,name,price,quantity,unit_cost) VALUES(?,?,?,?,?,?)", (order_id, item["id"], item["name"], item["price"], item["quantity"], item["cost"]))
            conn.execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,user_id,created_at) VALUES(?,?,?,?,?,?,?,?)", (item["id"], "sale", -item["quantity"], "Đặt hàng trên web", "order", order_id, g.user["id"], now))
        conn.execute("DELETE FROM cart_items WHERE user_id=?", (g.user["id"],))
        add_notification(g.user["id"], order_id, "Đơn hàng đã tiếp nhận", f"Đơn #{order_id} đang chờ xác nhận.")
        conn.commit()
        return jsonify(order={"id": str(order_id), "code": f"MO-{order_id:06d}", "placedAt": now,
                              "status": "PENDING", "paymentMethod": "ONLINE" if payment == "BANK" else "COD",
                              "paymentStatus": "Chưa thanh toán", "total": total, "expiresAt": None,
                              "itemSummary": " · ".join(f"{item['name']} × {item['quantity']}" for item in items),
                              "shippingStatus": "Chờ xác nhận"}), 201


    @app.get("/")
    def index():
        if g.user:
            return redirect(url_for(home_for(g.user["role"])))
        return redirect(url_for("shop"))

    @app.get("/uploads/<path:filename>")
    def uploaded_file(filename):
        # Tên file đã được tạo ngẫu nhiên; không cho phép liệt kê thư mục.
        if filename.startswith(("leave/","payments/")):
            abort(404)
        return send_from_directory(app.config["UPLOAD_FOLDER"], filename)

    @app.get("/leave-files/<int:leave_id>")
    @role_required("employee", "manager")
    def leave_file(leave_id):
        row=db().execute("SELECT employee_id,attachment FROM leave_requests WHERE id=?",(leave_id,)).fetchone()
        if not row or not row["attachment"]: abort(404)
        if g.user["role"]!="manager" and row["employee_id"]!=g.user["id"]: abort(404)
        return send_from_directory(Path(app.config["UPLOAD_FOLDER"])/"leave", Path(row["attachment"]).name, as_attachment=True)

    @app.get("/payment-files/<int:payment_id>")
    @role_required("employee", "manager")
    def payment_file(payment_id):
        row=db().execute("SELECT receipt FROM payments WHERE id=?",(payment_id,)).fetchone()
        if not row or not row["receipt"]:abort(404)
        return send_from_directory(Path(app.config["UPLOAD_FOLDER"])/"payments",Path(row["receipt"]).name,as_attachment=True)

    @auth_bp.route("/register", methods=["GET", "POST"])
    def register():
        if g.user: return redirect(url_for(home_for(g.user["role"])))
        if request.method == "POST":
            username=request.form.get("username","").strip(); email=request.form.get("email","").strip().lower()
            password=request.form.get("password",""); confirm=request.form.get("confirm_password","")
            if len(username)<3: flash("Tên đăng nhập cần ít nhất 3 ký tự.","error")
            elif not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+",email): flash("Email không đúng định dạng.","error")
            elif len(password)<6: flash("Mật khẩu phải có ít nhất 6 ký tự.","error")
            elif password!=confirm: flash("Hai mật khẩu không khớp.","error")
            else:
                try:
                    db().execute("INSERT INTO users(username,email,password_hash,role,full_name) VALUES(?,?,?,'customer',?)",(username,email,generate_password_hash(password),username))
                    db().commit(); flash("Đăng ký thành công","success")
                    target=safe_next(request.form.get("next"))
                    return redirect(url_for("login",next=target) if target else url_for("login"))
                except sqlite3.IntegrityError:
                    exists=db().execute("SELECT username,email FROM users WHERE username=? COLLATE NOCASE OR email=? COLLATE NOCASE",(username,email)).fetchone()
                    flash("Tên đăng nhập đã tồn tại." if exists and exists["username"].lower()==username.lower() else "Email đã được sử dụng.","error")
        return render_template("auth/auth.html",title="Tạo tài khoản",register=True)

    @auth_bp.route("/login", methods=["GET", "POST"])
    def login():
        if g.user: return redirect(url_for(home_for(g.user["role"])))
        target=safe_next(request.args.get("next") or request.form.get("next"))
        if request.method == "POST":
            username=request.form.get("username","").strip()
            row=db().execute("SELECT * FROM users WHERE username=? COLLATE NOCASE",(username,)).fetchone()
            now=datetime.now()
            if row and not row["is_active"]: flash("Tài khoản đã bị khóa, vui lòng liên hệ quản lý","error")
            elif row and row["locked_until"] and row["locked_until"]>now.isoformat(timespec="seconds"): flash("Sai tên đăng nhập hoặc mật khẩu","error")
            elif row and check_password_hash(row["password_hash"],request.form.get("password","")):
                db().execute("UPDATE users SET failed_login_attempts=0,locked_until='' WHERE id=?",(row["id"],));db().commit()
                session.clear();session.permanent=True
                session["user_id"]=row["id"];session["username"]=row["username"];session["role"]=row["role"];session["last_activity"]=time.time()
                return redirect(target or url_for(home_for(row["role"])))
            else:
                if row:
                    attempts=row["failed_login_attempts"]+1
                    locked=(now+timedelta(minutes=10)).isoformat(timespec="seconds") if attempts>=5 else ""
                    db().execute("UPDATE users SET failed_login_attempts=?,locked_until=? WHERE id=?",(attempts,locked,row["id"]));db().commit()
                flash("Sai tên đăng nhập hoặc mật khẩu","error")
        return render_template("auth/auth.html",title="Đăng nhập",register=False,next=target or "")

    @auth_bp.post("/logout")
    def logout():
        session.clear()
        flash("Bạn đã đăng xuất","success")
        return redirect(url_for("login"))

    @auth_bp.route("/forgot-password", methods=["GET", "POST"])
    def forgot_password():
        if request.method == "POST":
            email=request.form.get("email","").strip().lower()
            account=db().execute("SELECT id FROM users WHERE email=? COLLATE NOCASE AND role='customer'",(email,)).fetchone()
            if account and not db().execute("SELECT id FROM password_reset_requests WHERE user_id=? AND status='pending'",(account["id"],)).fetchone():
                db().execute("INSERT INTO password_reset_requests(user_id,created_at) VALUES(?,?)",(account["id"],datetime.now().isoformat(timespec="seconds")));db().commit()
            flash("Nếu email thuộc tài khoản khách hàng, yêu cầu sẽ được gửi tới quản lý.","success")
        return render_template("auth/forgot_password.html")

    @auth_bp.get("/403")
    def forbidden():
        return render_template("403.html"), 403

    @customer_bp.get("/shop")
    def shop():
        sql = "SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.deleted_at IS NULL AND p.active=1"
        args = []
        if request.args.get("q"):
            sql += " AND p.name LIKE ?"; args.append("%" + request.args["q"].strip() + "%")
        if request.args.get("category", "").isdigit():
            sql += " AND p.category_id=?"; args.append(int(request.args["category"]))
        if request.args.get("min", "").isdigit():
            sql += " AND p.price>=?"; args.append(int(request.args["min"]))
        if request.args.get("max", "").isdigit():
            sql += " AND p.price<=?"; args.append(int(request.args["max"]))
        products = db().execute(sql + " ORDER BY p.id DESC", args).fetchall()
        return render_template("customer/shop.html", products=products, categories=db().execute("SELECT * FROM categories ORDER BY name").fetchall())

    @customer_bp.get("/product/<int:product_id>")
    def product(product_id):
        p = db().execute("SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=? AND p.deleted_at IS NULL", (product_id,)).fetchone()
        if not p: abort(404)
        reviews = db().execute("SELECT r.*,u.full_name FROM reviews r JOIN users u ON u.id=r.user_id WHERE r.product_id=?", (product_id,)).fetchall()
        return render_template("customer/product.html", product=p, reviews=reviews)

    @customer_bp.post("/cart/add/<int:product_id>")
    @role_required("customer")
    def cart_add(product_id):
        p = db().execute("SELECT * FROM products WHERE id=? AND active=1 AND deleted_at IS NULL", (product_id,)).fetchone()
        try: q = int(request.form.get("quantity", 1))
        except ValueError: q = 0
        if not p or q < 1 or q > p["stock"]: flash("Sản phẩm không đủ tồn kho.", "error")
        else:
            db().execute("INSERT INTO cart_items(user_id,product_id,quantity) VALUES(?,?,?) ON CONFLICT(user_id,product_id) DO UPDATE SET quantity=MIN(quantity+excluded.quantity,?)",
                         (g.user["id"], product_id, q, p["stock"]))
            db().commit(); flash("Đã thêm vào giỏ hàng.", "success")
        if request.form.get("buy_now") and p and q >= 1 and q <= p["stock"]:
            return redirect(url_for("checkout"))
        return redirect(request.referrer or url_for("shop"))

    @customer_bp.route("/cart", methods=["GET", "POST"])
    @role_required("customer")
    def cart():
        if request.method == "POST":
            pid = int(request.form.get("product_id", 0)); action = request.form.get("action")
            if action == "apply_coupon":
                code=request.form.get("coupon","").strip().upper()
                coupon=db().execute("SELECT 1 FROM coupons WHERE code=? AND active=1 AND (expires IS NULL OR expires>=?) AND (max_uses=0 OR used_count<max_uses)",(code,date.today().isoformat())).fetchone()
                if coupon: session["coupon_code"]=code;flash("Mã giảm giá đã áp dụng.","success")
                else: session.pop("coupon_code",None);flash("Mã giảm giá không hợp lệ.","error")
                return redirect(url_for("cart"))
            elif action == "remove":
                db().execute("DELETE FROM cart_items WHERE user_id=? AND product_id=?", (g.user["id"], pid));session.pop("coupon_code",None)
            else:
                try: q = int(request.form.get("quantity", 1))
                except ValueError: q = 0
                stock = db().execute("SELECT stock FROM products WHERE id=?", (pid,)).fetchone()
                if stock and 1 <= q <= stock["stock"]: db().execute("UPDATE cart_items SET quantity=? WHERE user_id=? AND product_id=?", (q,g.user["id"],pid))
                else: flash("Số lượng không hợp lệ.", "error")
            db().commit(); return redirect(url_for("cart"))
        items = db().execute("SELECT c.quantity,p.* FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=?", (g.user["id"],)).fetchall()
        subtotal=sum(i["price"]*i["quantity"] for i in items);code=session.get("coupon_code","")
        coupon=db().execute("SELECT * FROM coupons WHERE code=? AND active=1 AND (expires IS NULL OR expires>=?) AND (max_uses=0 OR used_count<max_uses)",(code,date.today().isoformat())).fetchone() if code else None
        discount=min(subtotal,subtotal*coupon["amount"]//100 if coupon and coupon["kind"]=="percent" else coupon["amount"] if coupon else 0)
        return render_template("customer/cart.html", items=items, cart_total=subtotal-discount, discount=discount, coupon_code=code)

    @customer_bp.route("/checkout", methods=["GET", "POST"])
    @role_required("customer")
    def checkout():
        conn = db()
        items = conn.execute("SELECT c.quantity,p.* FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=?", (g.user["id"],)).fetchall()
        addresses=conn.execute("SELECT * FROM user_addresses WHERE user_id=? ORDER BY is_default DESC,id DESC",(g.user["id"],)).fetchall()
        if request.method == "POST":
            receiver=request.form.get("receiver_name",g.user["full_name"]).strip()[:120]
            phone=request.form.get("phone",g.user["phone"]).strip()[:30]
            address = request.form.get("address", "").strip()[:500]; payment = request.form.get("payment", "")
            note=request.form.get("note","").strip()[:500]
            address_id=request.form.get("address_id","")
            if address_id.isdigit():
                saved=conn.execute("SELECT * FROM user_addresses WHERE id=? AND user_id=?",(int(address_id),g.user["id"])).fetchone()
                if saved: receiver,phone,address=saved["receiver_name"],saved["phone"],saved["address"]
            if not receiver or not phone or not address: flash("Nhập tên người nhận, số điện thoại và địa chỉ giao hàng.","error")
            elif not items or payment not in ("COD", "BANK", "WALLET"): flash("Kiểm tra giỏ hàng và phương thức thanh toán.", "error")
            elif any(i["quantity"] > i["stock"] or not i["active"] or i["deleted_at"] for i in items): flash("Một sản phẩm vừa hết hàng hoặc ngừng bán, vui lòng cập nhật giỏ.", "error")
            else:
                subtotal = sum(i["price"]*i["quantity"] for i in items); code = request.form.get("coupon", session.get("coupon_code", "")).strip().upper(); discount = 0
                if code:
                    c = conn.execute("SELECT * FROM coupons WHERE code=? AND active=1 AND (expires IS NULL OR expires>=?) AND (max_uses=0 OR used_count<max_uses)", (code,date.today().isoformat())).fetchone()
                    if c: discount = min(subtotal, subtotal*c["amount"]//100 if c["kind"]=="percent" else c["amount"])
                    else:
                        flash("Mã giảm giá không hợp lệ.", "error")
                        return redirect(url_for("checkout"))
                shipping_fee=app.config["SHIPPING_FEE"];total=subtotal-discount+shipping_fee
                conn.execute("BEGIN IMMEDIATE")
                pay_status={"COD":"unpaid","BANK":"unpaid","WALLET":"paid"}[payment]
                cur = conn.execute("INSERT INTO orders(user_id,address,payment,status,total,coupon,created_at,receiver_name,phone,subtotal,discount,shipping_fee,payment_status,payment_method,customer_note) VALUES(?,?,?,'pending',?,?,?,?,?,?,?,?,?,?,?)",
                                    (g.user["id"],address,payment,total,code,datetime.now().isoformat(timespec="seconds"),receiver,phone,subtotal,discount,shipping_fee,pay_status,payment,note))
                oid = cur.lastrowid
                reference=f"MOC{oid:06d}"
                conn.execute("UPDATE orders SET bank_reference=? WHERE id=?",(reference,oid))
                conn.execute("INSERT INTO order_status_history(order_id,status,changed_by,changed_at,note) VALUES(?,?,?,?,?)",(oid,"pending",g.user["id"],datetime.now().isoformat(timespec="seconds"),"Đơn hàng được tạo"))
                conn.execute("INSERT INTO payments(order_id,amount,method,status,created_at) VALUES(?,?,?,?,?)",(oid,total,payment,"paid" if payment=="WALLET" else "unpaid",datetime.now().isoformat(timespec="seconds")))
                if code:
                    used=conn.execute("UPDATE coupons SET used_count=used_count+1 WHERE code=? AND (max_uses=0 OR used_count<max_uses)",(code,))
                    if not used.rowcount:conn.rollback();flash("Mã giảm giá vừa hết lượt sử dụng.","error");return redirect(url_for("cart"))
                for i in items:
                    updated = conn.execute("UPDATE products SET stock=stock-? WHERE id=? AND stock>=?", (i["quantity"],i["id"],i["quantity"]))
                    if updated.rowcount != 1: conn.rollback(); flash("Tồn kho thay đổi, vui lòng thử lại.","error"); return redirect(url_for("cart"))
                    conn.execute("INSERT INTO order_items(order_id,product_id,name,price,quantity,unit_cost) VALUES(?,?,?,?,?,?)", (oid,i["id"],i["name"],i["price"],i["quantity"],i["cost"]))
                    conn.execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,user_id,created_at) VALUES(?,?,?,?,?,?,?,?)",(i["id"],"sale",-i["quantity"],"Đặt hàng", "order",oid,g.user["id"],datetime.now().isoformat(timespec="seconds")))
                conn.execute("INSERT INTO notifications(user_id,order_id,title,body,created_at) VALUES(?,?,?,?,?)",(g.user["id"],oid,"Đơn hàng đã tiếp nhận",f"Đơn #{oid} đang chờ xác nhận.",datetime.now().isoformat(timespec="seconds")))
                conn.execute("DELETE FROM cart_items WHERE user_id=?", (g.user["id"],)); conn.commit();session.pop("coupon_code",None)
                flash("Đặt hàng thành công.", "success"); return redirect(url_for("track_order",oid=oid))
        subtotal=sum(i["price"]*i["quantity"] for i in items);fee=app.config["SHIPPING_FEE"];code=session.get("coupon_code","")
        c=conn.execute("SELECT * FROM coupons WHERE code=? AND active=1 AND (expires IS NULL OR expires>=?)",(code,date.today().isoformat())).fetchone() if code else None
        discount=min(subtotal,subtotal*c["amount"]//100 if c and c["kind"]=="percent" else c["amount"] if c else 0)
        return render_template("customer/checkout.html", items=items,addresses=addresses,subtotal=subtotal,discount=discount,shipping_fee=fee,total=subtotal-discount+fee)

    @customer_bp.get("/orders")
    @role_required("customer")
    def orders():
        status=request.args.get("status","")
        if status:rows=db().execute("SELECT * FROM orders WHERE user_id=? AND status=? ORDER BY id DESC",(g.user["id"],status)).fetchall()
        else:rows = db().execute("SELECT * FROM orders WHERE user_id=? ORDER BY id DESC", (g.user["id"],)).fetchall()
        return render_template("customer/orders.html", orders=rows)

    @customer_bp.get("/orders/<int:oid>")
    @role_required("customer")
    def track_order(oid):
        conn=db();order=conn.execute("SELECT * FROM orders WHERE id=? AND user_id=?",(oid,g.user["id"])).fetchone()
        if not order:abort(404)
        history=conn.execute("SELECT h.*,u.full_name FROM order_status_history h LEFT JOIN users u ON u.id=h.changed_by WHERE h.order_id=? ORDER BY h.id",(oid,)).fetchall()
        items=conn.execute("SELECT * FROM order_items WHERE order_id=?",(oid,)).fetchall();payment=conn.execute("SELECT * FROM payments WHERE order_id=? ORDER BY id DESC LIMIT 1",(oid,)).fetchone()
        return render_template("customer/order_detail.html",order=order,history=history,items=items,payment=payment)

    @customer_bp.get("/orders/<int:oid>/invoice.pdf")
    @role_required("customer","employee","manager")
    def invoice_pdf(oid):
        conn=db();order=conn.execute("SELECT o.*,u.email FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=?",(oid,)).fetchone()
        if not order or (g.user["role"]=="customer" and order["user_id"]!=g.user["id"]):abort(404)
        items=conn.execute("SELECT * FROM order_items WHERE order_id=?",(oid,)).fetchall()
        from reportlab.lib.pagesizes import A4
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        from reportlab.pdfgen import canvas
        output=BytesIO();pdf=canvas.Canvas(output,pagesize=A4);width,height=A4
        font="Helvetica"
        for candidate in ("C:/Windows/Fonts/arial.ttf","/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
            if Path(candidate).exists():
                pdfmetrics.registerFont(TTFont("InvoiceFont",candidate));font="InvoiceFont";break
        def pdf_text(value):
            text=str(value)
            if font=="Helvetica":text=unicodedata.normalize("NFKD",text.replace("đ","d").replace("Đ","D")).encode("ascii","ignore").decode()
            return text
        pdf.setFont(font,18);pdf.drawString(48,height-55,"MOC STORE - HOA DON")
        pdf.setFont(font,10);y=height-92
        for line in (f"Ma don: #{oid}",f"Ngay dat: {order['created_at']}",f"Khach hang: {order['receiver_name'] or order['email']}",f"Dien thoai: {order['phone']}",f"Dia chi: {order['address']}",f"Trang thai: {order['status']} · Thanh toan: {order['payment_status']}"):
            pdf.drawString(48,y,pdf_text(line)[:110]);y-=18
        y-=12
        for item in items:
            if y<100:pdf.showPage();pdf.setFont(font,10);y=height-60
            pdf.drawString(48,y,pdf_text(f"{item['name'][:45]}  x{item['quantity']}  {item['price']*item['quantity']:,} VND"));y-=18
        y-=12
        for label,value in (("Tam tinh",order["subtotal"]),("Giam gia",order["discount"]),("Phi van chuyen",order["shipping_fee"]),("Tong thanh toan",order["total"])):
            pdf.drawString(48,y,pdf_text(f"{label}: {value:,} VND"));y-=18
        pdf.showPage();pdf.save();response=make_response(output.getvalue());response.headers["Content-Type"]="application/pdf";response.headers["Content-Disposition"]=f"attachment; filename=invoice-{oid}.pdf";return response

    @employee_bp.get("/staff/orders/<int:oid>/packing-slip")
    @role_required("employee","manager")
    def packing_slip(oid):
        order=db().execute("SELECT o.*,u.full_name customer FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=?",(oid,)).fetchone()
        if not order:abort(404)
        return render_template("employee/packing_slip.html",order=order,items=db().execute("SELECT * FROM order_items WHERE order_id=?",(oid,)).fetchall())

    @customer_bp.post("/orders/<int:oid>/transfer")
    @role_required("customer")
    def submit_transfer(oid):
        conn=db();order=conn.execute("SELECT * FROM orders WHERE id=? AND user_id=?",(oid,g.user["id"])).fetchone()
        if not order or order["payment_method"]!="BANK" or order["payment_status"] not in ("unpaid","awaiting_transfer"):
            abort(400)
        receipt=upload("receipt",{".pdf",".png",".jpg",".jpeg"},private="payments")
        if not receipt:flash("Vui lòng đính kèm biên lai chuyển khoản.","error")
        else:
            conn.execute("UPDATE payments SET receipt=?,status='awaiting_confirmation' WHERE order_id=? AND method='BANK'",(receipt,oid))
            conn.execute("UPDATE orders SET payment_status='awaiting_confirmation' WHERE id=?",(oid,))
            add_notification(g.user["id"],oid,"Đã gửi biên lai",f"Biên lai đơn #{oid} đang chờ nhân viên xác nhận.")
            conn.commit();flash("Đã gửi biên lai, đơn đang chờ xác nhận thanh toán.","success")
        return redirect(url_for("track_order",oid=oid))

    @customer_bp.get("/notifications")
    @role_required("customer")
    def notifications():
        return render_template("customer/notifications.html",notifications=db().execute("SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100",(g.user["id"],)).fetchall())

    @customer_bp.post("/notifications/<int:nid>/read")
    @role_required("customer")
    def mark_notification(nid):
        db().execute("UPDATE notifications SET read_at=? WHERE id=? AND user_id=?",(datetime.now().isoformat(timespec="seconds"),nid,g.user["id"]));db().commit()
        return redirect(url_for("notifications"))

    @customer_bp.post("/orders/<int:oid>/action")
    @role_required("customer")
    def order_action(oid):
        conn=db();conn.execute("BEGIN IMMEDIATE");order = conn.execute("SELECT * FROM orders WHERE id=? AND user_id=?", (oid,g.user["id"])).fetchone()
        if not order: abort(404)
        kind=request.form.get("kind"); reason=request.form.get("reason", "").strip()
        if kind=="cancel" and order["status"]=="pending":
            record_order_status(oid,"cancelled","Khách hàng hủy đơn")
            if order["payment_status"]=="paid":db().execute("UPDATE orders SET payment_status='refunded' WHERE id=?",(oid,));db().execute("UPDATE payments SET status='refunded' WHERE order_id=?",(oid,))
            for i in db().execute("SELECT product_id,quantity FROM order_items WHERE order_id=?",(oid,)):
                db().execute("UPDATE products SET stock=stock+? WHERE id=?",(i["quantity"],i["product_id"]))
                db().execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,user_id,created_at) VALUES(?,?,?,?,?,?,?,?)",(i["product_id"],"cancel",i["quantity"],"Hoàn tồn do hủy đơn","order",oid,g.user["id"],datetime.now().isoformat(timespec="seconds")))
        elif kind=="cancel" and order["status"] in ("confirmed","preparing","shipping") and reason:
            db().execute("INSERT INTO requests(order_id,kind,reason) VALUES(?,?,?)",(oid,kind,reason))
        elif kind=="return" and order["status"]=="completed" and reason:
            db().execute("INSERT INTO requests(order_id,kind,reason) VALUES(?,?,?)",(oid,kind,reason))
        else: flash("Không thể gửi yêu cầu ở trạng thái đơn này hoặc cần nhập lý do.","error")
        conn.commit(); return redirect(url_for("track_order",oid=oid))

    @customer_bp.post("/product/<int:pid>/review")
    @role_required("customer")
    def review(pid):
        bought = db().execute("SELECT 1 FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.user_id=? AND i.product_id=? AND o.status='completed'",(g.user["id"],pid)).fetchone()
        try: stars=int(request.form.get("stars",0))
        except ValueError: stars=0
        comment=request.form.get("comment","").strip()[:2000]
        if not bought or stars not in range(1,6): flash("Chỉ khách đã nhận hàng mới có thể đánh giá.","error")
        else:
            db().execute("INSERT INTO reviews(user_id,product_id,stars,comment) VALUES(?,?,?,?) ON CONFLICT(user_id,product_id) DO UPDATE SET stars=excluded.stars,comment=excluded.comment",(g.user["id"],pid,stars,comment));db().commit()
        return redirect(url_for("product",product_id=pid))

    @app.route("/profile", methods=["GET","POST"])
    @role_required("customer","employee","manager")
    def profile():
        if request.method=="POST":
            action=request.form.get("action", "profile")
            if action=="add_address":
                receiver=request.form.get("receiver_name","").strip()[:120];phone=request.form.get("phone","").strip()[:30];address=request.form.get("address","").strip()[:500]
                if not receiver or not phone or not address: flash("Điền đủ tên người nhận, điện thoại và địa chỉ.","error")
                else:
                    conn=db()
                    if request.form.get("is_default"):conn.execute("UPDATE user_addresses SET is_default=0 WHERE user_id=?",(g.user["id"],))
                    conn.execute("INSERT INTO user_addresses(user_id,receiver_name,phone,address,is_default) VALUES(?,?,?,?,?)",(g.user["id"],receiver,phone,address,int(bool(request.form.get("is_default")))));conn.commit()
                return redirect(url_for("profile"))
            elif action=="default_address":
                conn=db();conn.execute("UPDATE user_addresses SET is_default=0 WHERE user_id=?",(g.user["id"],));conn.execute("UPDATE user_addresses SET is_default=1 WHERE id=? AND user_id=?",(request.form.get("address_id"),g.user["id"]));conn.commit();return redirect(url_for("profile"))
            elif action=="delete_address":
                db().execute("DELETE FROM user_addresses WHERE id=? AND user_id=?",(request.form.get("address_id"),g.user["id"]));db().commit();return redirect(url_for("profile"))
            elif request.form.get("new_password"):
                if len(request.form["new_password"])<8:
                    flash("Mật khẩu tối thiểu 8 ký tự.","error");return redirect(url_for("profile"))
                db().execute("UPDATE users SET password_hash=? WHERE id=?",(generate_password_hash(request.form["new_password"]),g.user["id"]))
            else:
                name=request.form.get("full_name","").strip()
                if not name: flash("Họ tên không được để trống.","error");return redirect(url_for("profile"))
                db().execute("UPDATE users SET full_name=?,phone=?,address=? WHERE id=?",(name,request.form.get("phone","").strip()[:30],request.form.get("address","").strip()[:500],g.user["id"]))
            db().commit(); flash("Đã cập nhật hồ sơ.","success"); return redirect(url_for("profile"))
        return render_template("customer/profile.html",addresses=db().execute("SELECT * FROM user_addresses WHERE user_id=? ORDER BY is_default DESC,id DESC",(g.user["id"],)).fetchall())

    @employee_bp.get("/employee")
    @role_required("employee","manager")
    def employee_dashboard():
        today = date.today().isoformat()
        assigned_today = db().execute("SELECT o.*,u.full_name customer FROM orders o JOIN users u ON u.id=o.user_id WHERE o.assigned_employee_id=? AND substr(COALESCE(NULLIF(o.assigned_at,''),o.created_at),1,10)=? ORDER BY o.id DESC", (g.user["id"], today)).fetchall()
        return render_template("employee/dashboard.html", low=db().execute("SELECT * FROM products WHERE stock<low_stock_threshold AND deleted_at IS NULL").fetchall(), leave=db().execute("SELECT * FROM leave_requests WHERE employee_id=? ORDER BY id DESC",(g.user["id"],)).fetchall(), balance=db().execute("SELECT * FROM leave_balances WHERE user_id=? AND year=?",(g.user["id"],date.today().year)).fetchone(), assigned_today=assigned_today)

    @employee_bp.get("/staff/orders")
    @role_required("employee","manager")
    def staff_orders():
        status=request.args.get("status",""); pay_status=request.args.get("payment_status",""); month=request.args.get("month","")
        sql="SELECT o.*,u.full_name customer FROM orders o JOIN users u ON u.id=o.user_id WHERE 1=1"; args=[]
        if status: sql+=" AND o.status=?";args.append(status)
        if pay_status: sql+=" AND o.payment_status=?";args.append(pay_status)
        if month: sql+=" AND substr(o.created_at,1,10)=?";args.append(month)
        pending_requests = db().execute("SELECT r.*,o.user_id,u.full_name FROM requests r JOIN orders o ON o.id=r.order_id JOIN users u ON u.id=o.user_id WHERE r.status='pending' ORDER BY r.id DESC").fetchall() if g.user["role"] == "manager" else []
        receipts=db().execute("SELECT p.*,o.id order_number,u.full_name FROM payments p JOIN orders o ON o.id=p.order_id JOIN users u ON u.id=o.user_id WHERE p.method='BANK' AND p.status='awaiting_confirmation' ORDER BY p.id DESC").fetchall()
        return render_template("employee/orders.html",orders=db().execute(sql+" ORDER BY o.id DESC",args).fetchall(), pending_requests=pending_requests,receipts=receipts,employees=db().execute("SELECT id,full_name FROM users WHERE role='employee' AND is_active=1 ORDER BY full_name").fetchall())

    @employee_bp.post("/staff/orders/<int:oid>/assign")
    @role_required("employee","manager")
    def assign_order(oid):
        order = db().execute("SELECT id,assigned_employee_id FROM orders WHERE id=?", (oid,)).fetchone()
        if not order: abort(404)
        employee_id = g.user["id"]
        if g.user["role"] == "manager":
            raw = request.form.get("employee_id", "")
            if raw:
                try: employee_id = int(raw)
                except ValueError: abort(400)
                if not db().execute("SELECT 1 FROM users WHERE id=? AND role='employee' AND is_active=1", (employee_id,)).fetchone(): abort(400)
            else: employee_id = None
        assigned_at = datetime.now().isoformat(timespec="seconds") if employee_id else ""
        db().execute("UPDATE orders SET assigned_employee_id=?,assigned_at=? WHERE id=?", (employee_id, assigned_at, oid))
        log("assign", "order", oid, order["assigned_employee_id"], employee_id)
        db().commit()
        return redirect(request.referrer or url_for("staff_orders"))

    @employee_bp.route("/staff/products", methods=["GET", "POST"])
    @role_required("employee","manager")
    def staff_products():
        conn = db()
        if request.method == "POST":
            action = request.form.get("action", "")
            try:
                if action == "create":
                    name = request.form.get("name", "").strip()[:200]
                    sku = request.form.get("sku", "").strip()[:80]
                    category_id = int(request.form.get("category_id", 0))
                    stock = int(request.form.get("stock", 0))
                    threshold = max(0, int(request.form.get("low_stock_threshold", 5)))
                    description = request.form.get("description", "").strip()[:4000]
                    category = conn.execute("SELECT 1 FROM categories WHERE id=?", (category_id,)).fetchone()
                    if not name or not sku or not category or stock < 0: raise ValueError
                    image = upload("image", {".png", ".jpg", ".jpeg", ".webp"})
                    cur = conn.execute("INSERT INTO products(name,sku,category_id,price,cost,stock,description,image,active,low_stock_threshold) VALUES(?,?,?,0,0,?,?,?,0,?)", (name, sku, category_id, stock, description, image, threshold))
                    product_id = cur.lastrowid
                    if stock:
                        conn.execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,user_id,created_at) VALUES(?,?,?,?,?,?,?,?)", (product_id, "initial", stock, "Tồn đầu khi nhân viên tạo sản phẩm", "product", product_id, g.user["id"], datetime.now().isoformat(timespec="seconds")))
                    log("create", "product", product_id, None, {"name": name, "sku": sku})
                    flash("Đã tạo sản phẩm ở trạng thái ẩn. Quản lý cần đặt giá và mở bán.", "success")
                elif action == "update":
                    product_id = int(request.form["id"])
                    old = conn.execute("SELECT * FROM products WHERE id=? AND deleted_at IS NULL", (product_id,)).fetchone()
                    if not old: abort(404)
                    name = request.form.get("name", "").strip()[:200]
                    sku = request.form.get("sku", "").strip()[:80]
                    stock = int(request.form.get("stock", old["stock"]))
                    threshold = max(0, int(request.form.get("low_stock_threshold", old["low_stock_threshold"])))
                    description = request.form.get("description", "").strip()[:4000]
                    if not name or not sku or stock < 0: raise ValueError
                    image = upload("image", {".png", ".jpg", ".jpeg", ".webp"}) or old["image"]
                    active = int(request.form.get("active", "0"))
                    if active not in (0, 1) or (active and old["price"] <= 0): raise ValueError
                    conn.execute("UPDATE products SET name=?,sku=?,description=?,image=?,active=?,low_stock_threshold=? WHERE id=?", (name, sku, description, image, active, threshold, product_id))
                    delta = stock - old["stock"]
                    if delta:
                        conn.execute("UPDATE products SET stock=? WHERE id=?", (stock, product_id))
                        conn.execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,user_id,created_at) VALUES(?,?,?,?,?,?,?,?)", (product_id, "adjustment", delta, request.form.get("stock_reason", "Cập nhật từ quản lý sản phẩm").strip()[:300], "product", product_id, g.user["id"], datetime.now().isoformat(timespec="seconds")))
                    log("update", "product", product_id, dict(old), {"name": name, "sku": sku, "stock": stock, "active": active})
                elif action == "hide":
                    product_id = int(request.form["id"])
                    old = conn.execute("SELECT * FROM products WHERE id=?", (product_id,)).fetchone()
                    if old:
                        conn.execute("UPDATE products SET active=0 WHERE id=?", (product_id,))
                        log("hide", "product", product_id, dict(old), {"active": 0})
                else: abort(400)
                conn.commit()
            except (ValueError, sqlite3.IntegrityError):
                conn.rollback(); flash("Dữ liệu không hợp lệ hoặc SKU đã tồn tại.", "error")
            return redirect(url_for("staff_products"))
        products = conn.execute("SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.deleted_at IS NULL ORDER BY p.id DESC").fetchall()
        return render_template("employee/products.html", products=products, categories=conn.execute("SELECT * FROM categories ORDER BY name").fetchall())

    @employee_bp.post("/staff/orders/<int:oid>")
    @role_required("employee","manager")
    def set_order(oid):
        status=request.form.get("status")
        if status not in ("confirmed","preparing","shipping","completed"): abort(400)
        conn=db();conn.execute("BEGIN IMMEDIATE");old = conn.execute("SELECT status,payment_method,payment_status FROM orders WHERE id=?", (oid,)).fetchone()
        allowed = {"pending": {"confirmed"}, "confirmed": {"preparing"}, "preparing": {"shipping"}, "shipping": {"completed"}}
        if old and status in allowed.get(old["status"], set()):
            if old["payment_method"]=="BANK" and old["payment_status"]!="paid":
                flash("Cần xác nhận chuyển khoản trước khi xử lý đơn.","error")
            else:
                record_order_status(oid,status,request.form.get("note",""))
                if status=="completed" and old["payment_method"]=="COD":
                    conn.execute("UPDATE orders SET payment_status='paid' WHERE id=?",(oid,));conn.execute("UPDATE payments SET status='paid',confirmed_by=? WHERE order_id=?",(g.user["id"],oid))
                conn.commit()
        else: flash("Trạng thái đơn không thể chuyển theo bước này.","error");conn.rollback()
        return redirect(url_for("staff_orders"))

    @employee_bp.post("/staff/payments/<int:payment_id>/confirm")
    @role_required("employee","manager")
    def confirm_payment(payment_id):
        conn=db();conn.execute("BEGIN IMMEDIATE");payment=conn.execute("SELECT * FROM payments WHERE id=? AND method='BANK' AND status='awaiting_confirmation'",(payment_id,)).fetchone()
        if payment:
            conn.execute("UPDATE payments SET status='paid',confirmed_by=? WHERE id=?",(g.user["id"],payment_id))
            conn.execute("UPDATE orders SET payment_status='paid' WHERE id=?",(payment["order_id"],))
            log("payment-confirmed","payment",payment_id,"awaiting_confirmation","paid")
            add_notification(conn.execute("SELECT user_id FROM orders WHERE id=?",(payment["order_id"],)).fetchone()[0],payment["order_id"],"Đã xác nhận thanh toán",f"Đơn #{payment['order_id']} đã được xác nhận đã thanh toán.")
            conn.commit();flash("Đã xác nhận chuyển khoản.","success")
        else:conn.rollback()
        return redirect(url_for("staff_orders"))

    @employee_bp.post("/staff/stock/<int:pid>")
    @role_required("employee","manager")
    def restock(pid):
        try: amount=int(request.form.get("quantity",0))
        except ValueError: amount=0
        reason=request.form.get("reason","").strip()
        if 1<=amount<=100000 and reason:
            db().execute("INSERT INTO stock_adjustments(product_id,delta,reason,created_by,created_at) VALUES(?,?,?,?,?)",(pid,amount,reason,g.user["id"],datetime.now().isoformat(timespec="seconds")));db().commit();flash("Phiếu tăng tồn đã gửi quản lý duyệt.","success")
        else:flash("Nhập số lượng và lý do điều chỉnh kho.","error")
        return redirect(url_for("employee_dashboard"))

    @employee_bp.route("/staff/inventory",methods=["GET","POST"])
    @role_required("employee","manager")
    def inventory():
        conn=db()
        if request.method=="POST":
            action=request.form.get("action")
            try:
                if action=="receipt":
                    supplier=int(request.form.get("supplier_id",0));items=[]
                    for pid,qty,cost in zip(request.form.getlist("product_id"),request.form.getlist("quantity"),request.form.getlist("unit_cost")):
                        if pid and qty and int(qty)>0:items.append((int(pid),int(qty),int(cost or 0)))
                    if not items:raise ValueError("Chọn ít nhất một sản phẩm và số lượng nhập.")
                    cur=conn.execute("INSERT INTO stock_receipts(supplier_id,note,created_by,created_at) VALUES(?,?,?,?)",(supplier or None,request.form.get("note","").strip(),g.user["id"],datetime.now().isoformat(timespec="seconds")))
                    for pid,qty,cost in items:conn.execute("INSERT INTO stock_receipt_items(receipt_id,product_id,quantity,unit_cost) VALUES(?,?,?,?)",(cur.lastrowid,pid,qty,cost))
                    conn.commit();flash("Phiếu nhập đã gửi chờ duyệt.","success")
                elif action=="adjust":
                    pid=int(request.form.get("product_id",0));delta=int(request.form.get("delta",0));reason=request.form.get("reason","").strip()
                    if not delta or not reason:raise ValueError("Điều chỉnh cần số lượng khác 0 và có lý do.")
                    conn.execute("INSERT INTO stock_adjustments(product_id,delta,reason,created_by,created_at) VALUES(?,?,?,?,?)",(pid,delta,reason,g.user["id"],datetime.now().isoformat(timespec="seconds")));conn.commit();flash("Phiếu điều chỉnh đã gửi quản lý duyệt.","success")
            except (ValueError,sqlite3.IntegrityError) as err:conn.rollback();flash(str(err) or "Phiếu kho không hợp lệ.","error")
            return redirect(url_for("inventory"))
        products=conn.execute("SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.deleted_at IS NULL ORDER BY p.name").fetchall()
        movement_product=request.args.get("product_id","")
        if movement_product.isdigit():movements=conn.execute("SELECT m.*,p.name,p.sku FROM stock_movements m JOIN products p ON p.id=m.product_id WHERE p.id=? ORDER BY m.id DESC",(int(movement_product),)).fetchall()
        else:movements=conn.execute("SELECT m.*,p.name,p.sku FROM stock_movements m JOIN products p ON p.id=m.product_id ORDER BY m.id DESC LIMIT 100").fetchall()
        suppliers=conn.execute("SELECT * FROM suppliers ORDER BY name").fetchall()
        receipts=conn.execute("SELECT r.*,s.name supplier,u.full_name,(SELECT group_concat(p.name||' × '||ri.quantity,', ') FROM stock_receipt_items ri JOIN products p ON p.id=ri.product_id WHERE ri.receipt_id=r.id) items FROM stock_receipts r LEFT JOIN suppliers s ON s.id=r.supplier_id LEFT JOIN users u ON u.id=r.created_by ORDER BY r.id DESC LIMIT 100").fetchall()
        adjustments=conn.execute("SELECT a.*,p.name,u.full_name FROM stock_adjustments a JOIN products p ON p.id=a.product_id LEFT JOIN users u ON u.id=a.created_by ORDER BY a.id DESC LIMIT 100").fetchall()
        total_units=conn.execute("SELECT COALESCE(SUM(stock),0) FROM products WHERE deleted_at IS NULL").fetchone()[0]
        inventory_value=conn.execute("SELECT COALESCE(SUM(stock*cost),0) FROM products WHERE deleted_at IS NULL").fetchone()[0]
        suggestions=conn.execute("SELECT p.id,p.name,p.stock,COALESCE(SUM(-m.quantity),0) sold FROM products p LEFT JOIN stock_movements m ON m.product_id=p.id AND m.kind='sale' AND substr(m.created_at,1,10)>=? WHERE p.deleted_at IS NULL GROUP BY p.id ORDER BY sold DESC",((datetime.now().date()-__import__('datetime').timedelta(days=30)).isoformat(),)).fetchall()
        low_count=conn.execute("SELECT COUNT(*) FROM products WHERE deleted_at IS NULL AND stock<low_stock_threshold").fetchone()[0]
        aging=conn.execute("SELECT p.name,p.sku,p.stock,MAX(m.created_at) last_sale FROM products p LEFT JOIN stock_movements m ON m.product_id=p.id AND m.kind='sale' WHERE p.stock>0 AND p.deleted_at IS NULL GROUP BY p.id HAVING last_sale IS NULL OR substr(last_sale,1,10)<? ORDER BY last_sale LIMIT 100",((date.today()-__import__('datetime').timedelta(days=90)).isoformat(),)).fetchall()
        return render_template("employee/inventory.html",products=products,movements=movements,suppliers=suppliers,receipts=receipts,adjustments=adjustments,total_units=total_units,inventory_value=inventory_value,suggestions=suggestions,low_count=low_count,aging=aging)

    @manager_bp.route("/manager/suppliers",methods=["GET","POST"])
    @role_required("manager")
    def suppliers_page():
        conn=db()
        if request.method=="POST":
            name=request.form.get("name","").strip()
            if name:
                cur=conn.execute("INSERT INTO suppliers(name,contact,phone,email,address) VALUES(?,?,?,?,?)",(name,request.form.get("contact","").strip(),request.form.get("phone","").strip(),request.form.get("email","").strip(),request.form.get("address","").strip()))
                for pid in request.form.getlist("product_ids"):
                    if pid.isdigit():conn.execute("INSERT OR IGNORE INTO supplier_products(supplier_id,product_id) VALUES(?,?)",(cur.lastrowid,int(pid)))
                conn.commit()
            return redirect(url_for("suppliers_page"))
        rows=conn.execute("SELECT s.*,COUNT(DISTINCT r.id) receipts,(SELECT group_concat(p.name,', ') FROM supplier_products sp JOIN products p ON p.id=sp.product_id WHERE sp.supplier_id=s.id) products FROM suppliers s LEFT JOIN stock_receipts r ON r.supplier_id=s.id GROUP BY s.id ORDER BY s.name").fetchall()
        return render_template("manager/suppliers.html",suppliers=rows,products=conn.execute("SELECT id,name,sku FROM products WHERE deleted_at IS NULL ORDER BY name").fetchall())

    @manager_bp.post("/manager/stock/receipts/<int:receipt_id>")
    @role_required("manager")
    def review_receipt(receipt_id):
        conn=db();conn.execute("BEGIN IMMEDIATE");receipt=conn.execute("SELECT * FROM stock_receipts WHERE id=? AND status='pending'",(receipt_id,)).fetchone();decision=request.form.get("decision")
        if receipt and decision in ("approved","rejected"):
            if decision=="approved":
                for item in conn.execute("SELECT * FROM stock_receipt_items WHERE receipt_id=?",(receipt_id,)).fetchall():
                    conn.execute("UPDATE products SET stock=stock+?,cost=? WHERE id=?",(item["quantity"],item["unit_cost"],item["product_id"]))
                    conn.execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,user_id,created_at) VALUES(?,?,?,?,?,?,?,?)",(item["product_id"],"receipt",item["quantity"],"Phiếu nhập được duyệt","receipt",receipt_id,g.user["id"],datetime.now().isoformat(timespec="seconds")))
            conn.execute("UPDATE stock_receipts SET status=?,reviewed_by=?,reviewed_at=? WHERE id=?",(decision,g.user["id"],datetime.now().isoformat(timespec="seconds"),receipt_id));log("stock-receipt-"+decision,"stock_receipt",receipt_id,"pending",decision);conn.commit()
        else:conn.rollback()
        return redirect(url_for("inventory"))

    @manager_bp.post("/manager/stock/adjustments/<int:adjustment_id>")
    @role_required("manager")
    def review_adjustment(adjustment_id):
        conn=db();conn.execute("BEGIN IMMEDIATE");adjustment=conn.execute("SELECT * FROM stock_adjustments WHERE id=? AND status='pending'",(adjustment_id,)).fetchone();decision=request.form.get("decision")
        if adjustment and decision in ("approved","rejected"):
            if decision=="approved":
                changed=conn.execute("UPDATE products SET stock=stock+? WHERE id=? AND stock+?>=0",(adjustment["delta"],adjustment["product_id"],adjustment["delta"]))
                if not changed.rowcount:conn.rollback();flash("Tồn kho không thể âm, phiếu chưa được duyệt.","error");return redirect(url_for("inventory"))
                conn.execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,user_id,created_at) VALUES(?,?,?,?,?,?,?,?)",(adjustment["product_id"],"adjustment",adjustment["delta"],adjustment["reason"],"adjustment",adjustment_id,g.user["id"],datetime.now().isoformat(timespec="seconds")))
            conn.execute("UPDATE stock_adjustments SET status=?,reviewed_by=?,reviewed_at=? WHERE id=?",(decision,g.user["id"],datetime.now().isoformat(timespec="seconds"),adjustment_id));log("stock-adjustment-"+decision,"stock_adjustment",adjustment_id,"pending",decision);conn.commit()
        else:conn.rollback()
        return redirect(url_for("inventory"))

    @manager_bp.get("/manager/inventory-report.csv")
    @role_required("manager")
    def inventory_report():
        start=request.args.get("start",date.today().replace(day=1).isoformat());end=request.args.get("end",date.today().isoformat());conn=db()
        out=io.StringIO();writer=csv.writer(out);writer.writerow(["SKU","Sản phẩm","Tồn đầu","Nhập","Xuất","Tồn cuối"])
        products=conn.execute("SELECT id,sku,name,stock FROM products WHERE deleted_at IS NULL").fetchall()
        for p in products:
            since_start=conn.execute("SELECT COALESCE(SUM(quantity),0) FROM stock_movements WHERE product_id=? AND substr(created_at,1,10)>=?",(p["id"],start)).fetchone()[0]
            before=p["stock"]-since_start
            incoming=conn.execute("SELECT COALESCE(SUM(quantity),0) FROM stock_movements WHERE product_id=? AND quantity>0 AND substr(created_at,1,10) BETWEEN ? AND ?",(p["id"],start,end)).fetchone()[0]
            outgoing=conn.execute("SELECT COALESCE(SUM(-quantity),0) FROM stock_movements WHERE product_id=? AND quantity<0 AND substr(created_at,1,10) BETWEEN ? AND ?",(p["id"],start,end)).fetchone()[0]
            writer.writerow([p["sku"],p["name"],before,incoming,outgoing,before+incoming-outgoing])
        resp=make_response('\ufeff'+out.getvalue());resp.headers["Content-Type"]="text/csv; charset=utf-8";resp.headers["Content-Disposition"]="attachment; filename=inventory.csv";return resp

    @employee_bp.get("/staff/customers")
    @role_required("employee","manager")
    def customers():
        users=db().execute("SELECT * FROM users WHERE role='customer' ORDER BY full_name").fetchall()
        return render_template("employee/customers.html",users=users)

    @employee_bp.get("/staff/customer/<int:uid>")
    @role_required("employee","manager")
    def customer_history(uid):
        customer=db().execute("SELECT * FROM users WHERE id=? AND role='customer'",(uid,)).fetchone()
        if not customer:abort(404)
        return render_template("customer/orders.html",orders=db().execute("SELECT * FROM orders WHERE user_id=? ORDER BY id DESC",(uid,)).fetchall(), customer=customer)

    @employee_bp.route("/staff/leave",methods=["GET","POST"])
    @role_required("employee","manager")
    def leave():
        conn=db(); year=date.today().year
        conn.execute("INSERT OR IGNORE INTO leave_balances(user_id,year,entitled) VALUES(?,?,?)",(g.user["id"],year,g.user["annual_leave"]))
        if request.method=="POST":
            start=request.form.get("start_date",""); end=request.form.get("end_date",""); kind=request.form.get("kind",""); reason=request.form.get("reason","").strip()
            try:
                if kind not in ("annual","sick","personal","unpaid") or not reason: raise ValueError("Vui lòng chọn loại nghỉ và ghi lý do hợp lệ.")
                s=date.fromisoformat(start);e=date.fromisoformat(end);days=(e-s).days+1
                if e<s or days>366: raise ValueError
                overlap=conn.execute("SELECT 1 FROM leave_requests WHERE employee_id=? AND status IN ('pending','approved') AND start_date<=? AND end_date>=?",(g.user["id"],end,start)).fetchone()
                balance=conn.execute("SELECT * FROM leave_balances WHERE user_id=? AND year=?",(g.user["id"],year)).fetchone()
                if overlap: raise ValueError("Khoảng ngày trùng với đơn nghỉ còn hiệu lực.")
                if kind=="annual" and days>balance["entitled"]-balance["used"]: raise ValueError("Số ngày phép năm còn lại không đủ.")
                attachment=upload("attachment",{".pdf",".png",".jpg",".jpeg"},private=True)
                conn.execute("INSERT INTO leave_requests(employee_id,kind,start_date,end_date,days,reason,attachment,created_at) VALUES(?,?,?,?,?,?,?,?)",(g.user["id"],kind,start,end,days,reason,attachment,datetime.now().isoformat(timespec="seconds")));conn.commit();flash("Đã gửi đơn nghỉ.","success")
            except (ValueError, TypeError) as err: flash(str(err) or "Ngày nghỉ không hợp lệ.","error")
            return redirect(url_for("leave"))
        balance=conn.execute("SELECT * FROM leave_balances WHERE user_id=? AND year=?",(g.user["id"],year)).fetchone()
        requests=conn.execute("SELECT * FROM leave_requests WHERE employee_id=? ORDER BY id DESC",(g.user["id"],)).fetchall()
        calendar=conn.execute("SELECT u.full_name,l.start_date,l.end_date FROM leave_requests l JOIN users u ON u.id=l.employee_id WHERE l.status='approved' AND substr(l.start_date,1,4)=?",(str(year),)).fetchall()
        return render_template("employee/leave.html",balance=balance,requests=requests,calendar=calendar)

    @employee_bp.post("/staff/leave/<int:lid>/edit")
    @role_required("employee","manager")
    def edit_leave(lid):
        row=db().execute("SELECT * FROM leave_requests WHERE id=? AND employee_id=? AND status='pending'",(lid,g.user["id"])).fetchone()
        if row:
            try:
                s=request.form.get("start_date","");e=request.form.get("end_date","");start=date.fromisoformat(s);end=date.fromisoformat(e);days=(end-start).days+1
                if days<1 or days>366 or not request.form.get("reason","").strip(): raise ValueError("Ngày nghỉ hoặc lý do không hợp lệ.")
                overlap=db().execute("SELECT 1 FROM leave_requests WHERE employee_id=? AND id<>? AND status IN ('pending','approved') AND start_date<=? AND end_date>=?",(g.user["id"],lid,e,s)).fetchone()
                bal=db().execute("SELECT * FROM leave_balances WHERE user_id=? AND year=?",(g.user["id"],start.year)).fetchone()
                if overlap: raise ValueError("Khoảng ngày trùng với đơn nghỉ còn hiệu lực.")
                if row["kind"]=="annual" and (not bal or days>bal["entitled"]-bal["used"]): raise ValueError("Số phép còn lại không đủ.")
                db().execute("UPDATE leave_requests SET start_date=?,end_date=?,days=?,reason=? WHERE id=?",(s,e,days,request.form.get("reason","").strip(),lid));db().commit()
            except ValueError as err: flash(str(err) or "Ngày nghỉ không hợp lệ.","error")
        return redirect(url_for("leave"))

    @employee_bp.post("/staff/leave/<int:lid>/cancel")
    @role_required("employee","manager")
    def cancel_leave(lid):
        db().execute("DELETE FROM leave_requests WHERE id=? AND employee_id=? AND status='pending'",(lid,g.user["id"]));db().commit();return redirect(url_for("leave"))

    @manager_bp.get("/manager")
    @role_required("manager")
    def manager_dashboard():
        conn=db()
        today=date.today();start_raw=request.args.get("start",today.replace(day=1).isoformat());end_raw=request.args.get("end",today.isoformat())
        try:start_date=date.fromisoformat(start_raw);end_date=date.fromisoformat(end_raw)
        except ValueError:start_date=today.replace(day=1);end_date=today
        if end_date<start_date:start_date,end_date=end_date,start_date
        start_raw=start_date.isoformat();end_raw=end_date.isoformat();days=(end_date-start_date).days+1
        previous_end=start_date.fromordinal(start_date.toordinal()-1);previous_start=previous_end.fromordinal(previous_end.toordinal()-days+1)
        period=request.args.get("period","day")
        grouping={"day":"substr(o.created_at,1,10)","week":"strftime('%Y-W%W',o.created_at)","month":"substr(o.created_at,1,7)"}.get(period,"substr(o.created_at,1,10)")
        revenue=conn.execute(f"SELECT {grouping} label,SUM(o.total) total FROM orders o WHERE o.status='completed' AND o.payment_status='paid' AND substr(o.created_at,1,10) BETWEEN ? AND ? GROUP BY label ORDER BY label",(start_raw,end_raw)).fetchall()
        monthly_revenue=conn.execute("SELECT substr(created_at,1,7) month,SUM(total) total FROM orders WHERE status='completed' AND payment_status='paid' GROUP BY month ORDER BY month DESC LIMIT 12").fetchall()
        statuses=conn.execute("SELECT status,COUNT(*) count FROM orders WHERE substr(created_at,1,10) BETWEEN ? AND ? GROUP BY status",(start_raw,end_raw)).fetchall()
        category_sales=conn.execute("SELECT COALESCE(c.name,'Chưa phân loại') label,SUM(i.price*i.quantity) total FROM orders o JOIN order_items i ON i.order_id=o.id LEFT JOIN products p ON p.id=i.product_id LEFT JOIN categories c ON c.id=p.category_id WHERE o.status='completed' AND o.payment_status='paid' AND substr(o.created_at,1,10) BETWEEN ? AND ? GROUP BY c.name ORDER BY total DESC",(start_raw,end_raw)).fetchall()
        payment_mix=conn.execute("SELECT payment_method label,COUNT(*) total FROM orders WHERE status='completed' AND payment_status='paid' AND substr(created_at,1,10) BETWEEN ? AND ? GROUP BY payment_method",(start_raw,end_raw)).fetchall()
        top_quantity=conn.execute("SELECT i.name,SUM(i.quantity) qty,SUM(i.price*i.quantity) sales FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.status='completed' AND o.payment_status='paid' AND substr(o.created_at,1,10) BETWEEN ? AND ? GROUP BY i.product_id,i.name ORDER BY qty DESC LIMIT 5",(start_raw,end_raw)).fetchall()
        top_sales=conn.execute("SELECT i.name,SUM(i.quantity) qty,SUM(i.price*i.quantity) sales FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.status='completed' AND o.payment_status='paid' AND substr(o.created_at,1,10) BETWEEN ? AND ? GROUP BY i.product_id,i.name ORDER BY sales DESC LIMIT 5",(start_raw,end_raw)).fetchall()
        top_customers=conn.execute("SELECT u.full_name,SUM(o.total) total,COUNT(o.id) orders FROM orders o JOIN users u ON u.id=o.user_id WHERE o.status='completed' AND o.payment_status='paid' AND substr(o.created_at,1,10) BETWEEN ? AND ? GROUP BY u.id,u.full_name ORDER BY total DESC LIMIT 10",(start_raw,end_raw)).fetchall()
        summary=conn.execute("SELECT COALESCE(SUM(total),0) revenue,COUNT(*) orders,COALESCE(AVG(total),0) average FROM orders WHERE status='completed' AND payment_status='paid' AND substr(created_at,1,10) BETWEEN ? AND ?",(start_raw,end_raw)).fetchone()
        gross=conn.execute("SELECT COALESCE(SUM(gross-discount),0) FROM (SELECT o.id,o.discount,SUM((i.price-i.unit_cost)*i.quantity) gross FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.status='completed' AND o.payment_status='paid' AND substr(o.created_at,1,10) BETWEEN ? AND ? GROUP BY o.id,o.discount)",(start_raw,end_raw)).fetchone()[0]
        prior=conn.execute("SELECT COALESCE(SUM(total),0) FROM orders WHERE status='completed' AND payment_status='paid' AND substr(created_at,1,10) BETWEEN ? AND ?",(previous_start.isoformat(),previous_end.isoformat())).fetchone()[0]
        growth=round((summary["revenue"]-prior)*100/prior,1) if prior else 0
        debt=conn.execute("SELECT COALESCE(SUM(total),0) FROM orders WHERE payment_status IN ('unpaid','awaiting_transfer','awaiting_confirmation') AND status NOT IN ('cancelled','returned')").fetchone()[0]
        cod_debt=conn.execute("SELECT COALESCE(SUM(total),0) FROM orders WHERE payment_method='COD' AND payment_status='unpaid' AND status NOT IN ('cancelled','returned')").fetchone()[0]
        customers_new=conn.execute("SELECT COUNT(*) FROM users WHERE role='customer' AND substr(created_at,1,7)=?",(date.today().strftime('%Y-%m'),)).fetchone()[0]
        leave_today=conn.execute("SELECT COUNT(DISTINCT employee_id) FROM leave_requests WHERE status='approved' AND start_date<=? AND end_date>=?",(today.isoformat(),today.isoformat())).fetchone()[0]
        return render_template("manager/dashboard.html",revenue=revenue,monthly_revenue=monthly_revenue,statuses=statuses,category_sales=category_sales,payment_mix=payment_mix,top_quantity=top_quantity,top_sales=top_sales,top_customers=top_customers,summary=summary,gross=gross,growth=growth,debt=debt,cod_debt=cod_debt,new_customers=customers_new,leave_today=leave_today,start=start_raw,end=end_raw,period=period,previous_revenue=prior)

    @manager_bp.route("/manager/products",methods=["GET","POST"])
    @role_required("manager")
    def manage_products():
        conn=db()
        if request.method=="POST":
            action=request.form.get("action")
            try:
                if action=="create":
                    before=None; name=request.form.get("name","").strip();sku=request.form.get("sku","").strip();price=int(request.form.get("price",0));cost=int(request.form.get("cost",0));stock=int(request.form.get("stock",0));cat=int(request.form.get("category_id",0));threshold=max(0,int(request.form.get("low_stock_threshold",5)))
                    if not name or not sku or min(price,cost,stock)<0:raise ValueError
                    image=upload("image",{".png",".jpg",".jpeg",".webp"})
                    cur=conn.execute("INSERT INTO products(name,sku,category_id,price,cost,stock,description,image,low_stock_threshold) VALUES(?,?,?,?,?,?,?,?,?)",(name,sku,cat,price,cost,stock,request.form.get("description","").strip(),image,threshold));pid=cur.lastrowid
                    if stock:conn.execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,user_id,created_at) VALUES(?,?,?,?,?,?,?,?)",(pid,"initial",stock,"Tồn kho khởi tạo","product",pid,g.user["id"],datetime.now().isoformat(timespec="seconds")))
                    log("create","product",pid,before,request.form.to_dict())
                elif action=="update":
                    pid=int(request.form["id"]);old=conn.execute("SELECT * FROM products WHERE id=?",(pid,)).fetchone()
                    if not old:abort(404)
                    image=upload("image",{".png",".jpg",".jpeg",".webp"}) or old["image"]
                    conn.execute("UPDATE products SET name=?,sku=?,category_id=?,price=?,cost=?,description=?,image=?,active=?,low_stock_threshold=? WHERE id=?",(request.form.get("name","").strip(),request.form.get("sku","").strip(),int(request.form.get("category_id",0)),int(request.form.get("price",0)),int(request.form.get("cost",0)),request.form.get("description","").strip(),image,int(request.form.get("active",0)),max(0,int(request.form.get("low_stock_threshold",5))),pid));log("update","product",pid,dict(old),request.form.to_dict())
                elif action in ("delete","bulk_delete"):
                    ids=[int(request.form["id"])] if action=="delete" else [int(x) for x in request.form.getlist("ids")]
                    for pid in ids:
                        p=conn.execute("SELECT * FROM products WHERE id=?",(pid,)).fetchone()
                        if not p:continue
                        sold=conn.execute("SELECT 1 FROM order_items WHERE product_id=? LIMIT 1",(pid,)).fetchone()
                        conn.execute("DELETE FROM cart_items WHERE product_id=?", (pid,))
                        if sold: conn.execute("UPDATE products SET deleted_at=? WHERE id=?",(datetime.now().isoformat(),pid))
                        else:
                            conn.execute("DELETE FROM stock_movements WHERE product_id=?",(pid,))
                            conn.execute("DELETE FROM stock_adjustments WHERE product_id=?",(pid,))
                            conn.execute("DELETE FROM stock_receipt_items WHERE product_id=?",(pid,))
                            conn.execute("DELETE FROM supplier_products WHERE product_id=?",(pid,))
                            conn.execute("DELETE FROM products WHERE id=?",(pid,))
                        log("delete","product",pid,dict(p),"soft-delete" if sold else "hard-delete")
                elif action=="restore":
                    pid=int(request.form["id"]);conn.execute("UPDATE products SET deleted_at=NULL WHERE id=?",(pid,));log("restore","product",pid)
                elif action=="bulk_price":
                    percent=float(request.form.get("percent",0));cat=int(request.form.get("category_id",0))
                    if not -90<=percent<=500:raise ValueError
                    conn.execute("UPDATE products SET price=CAST(ROUND(price*(1+?/100.0),0) AS INTEGER) WHERE category_id=? AND deleted_at IS NULL",(percent,cat));log("bulk-price","category",cat,None,percent)
                conn.commit();flash("Đã lưu thay đổi.","success")
            except (ValueError,sqlite3.IntegrityError):conn.rollback();flash("Dữ liệu không hợp lệ hoặc SKU đã tồn tại.","error")
            return redirect(url_for("manage_products"))
        return render_template("manager/products.html",products=conn.execute("SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.deleted_at IS NULL ORDER BY p.id DESC").fetchall(),categories=conn.execute("SELECT * FROM categories ORDER BY name").fetchall(),trash=conn.execute("SELECT * FROM products WHERE deleted_at IS NOT NULL").fetchall())

    @manager_bp.route("/manager/categories",methods=["GET","POST"])
    @role_required("manager")
    def categories():
        conn=db()
        if request.method=="POST":
            action=request.form.get("action");name=request.form.get("name","").strip()
            try:
                if action=="create" and name:conn.execute("INSERT INTO categories(name) VALUES(?)",(name,))
                elif action=="rename":conn.execute("UPDATE categories SET name=? WHERE id=?",(name,int(request.form["id"])))
                elif action=="delete":
                    cid=int(request.form["id"])
                    if conn.execute("SELECT 1 FROM products WHERE category_id=? LIMIT 1",(cid,)).fetchone():flash("Danh mục còn sản phẩm.","error")
                    else:conn.execute("DELETE FROM categories WHERE id=?",(cid,))
                conn.commit()
            except sqlite3.IntegrityError:conn.rollback();flash("Tên danh mục đã tồn tại.","error")
            return redirect(url_for("categories"))
        return render_template("manager/categories.html",categories=conn.execute("SELECT * FROM categories").fetchall())

    @manager_bp.route("/manager/coupons",methods=["GET","POST"])
    @role_required("manager")
    def coupons():
        conn=db()
        if request.method=="POST":
            try:
                if request.form.get("action")=="toggle":
                    conn.execute("UPDATE coupons SET active=1-active WHERE code=?",(request.form.get("code",""),));conn.commit();return redirect(url_for("coupons"))
                amount=int(request.form.get("amount",0));kind=request.form.get("kind")
                if kind not in ("percent","fixed") or amount<1 or (kind=="percent" and amount>100):raise ValueError
                max_uses=max(0,int(request.form.get("max_uses",0)))
                conn.execute("INSERT INTO coupons(code,kind,amount,expires,max_uses) VALUES(?,?,?,?,?)",(request.form.get("code","").strip().upper(),kind,amount,request.form.get("expires") or None,max_uses));conn.commit();flash("Đã tạo mã giảm giá.","success")
            except (ValueError,sqlite3.IntegrityError):conn.rollback();flash("Mã hoặc giá trị không hợp lệ.","error")
            return redirect(url_for("coupons"))
        return render_template("manager/coupons.html",coupons=conn.execute("SELECT * FROM coupons ORDER BY code").fetchall())

    @manager_bp.route("/manager/leave",methods=["GET","POST"])
    @role_required("manager")
    def manage_leave():
        conn=db()
        if request.method=="POST":
            lid=int(request.form.get("id",0));decision=request.form.get("decision");reason=request.form.get("reason","").strip()
            row=conn.execute("SELECT * FROM leave_requests WHERE id=? AND status='pending'",(lid,)).fetchone()
            if row and decision in ("approved","rejected") and (decision!="rejected" or reason):
                if decision=="approved" and row["kind"]=="annual":
                    year=date.fromisoformat(row["start_date"]).year
                    entitlement=conn.execute("SELECT annual_leave FROM users WHERE id=?",(row["employee_id"],)).fetchone()[0]
                    conn.execute("INSERT OR IGNORE INTO leave_balances(user_id,year,entitled) VALUES(?,?,?)",(row["employee_id"],year,entitlement))
                    bal=conn.execute("SELECT * FROM leave_balances WHERE user_id=? AND year=?",(row["employee_id"],year)).fetchone()
                    if row["days"]>bal["entitled"]-bal["used"]:flash("Số dư phép không đủ để duyệt.","error");return redirect(url_for("manage_leave"))
                    conn.execute("UPDATE leave_balances SET used=used+? WHERE user_id=? AND year=?",(row["days"],row["employee_id"],year))
                conflict=conn.execute("SELECT COUNT(DISTINCT employee_id) FROM leave_requests WHERE status='approved' AND id<>? AND start_date<=? AND end_date>=?",(lid,row["end_date"],row["start_date"])).fetchone()[0]
                if decision=="approved" and conflict: flash(f"Cảnh báo: {conflict} nhân viên khác đã nghỉ trùng ngày.","warning")
                log("leave-"+decision,"leave_request",lid,"pending",decision)
                conn.execute("UPDATE leave_requests SET status=?,reviewer_id=?,rejection_reason=? WHERE id=?",(decision,g.user["id"],reason if decision=="rejected" else "",lid));conn.commit()
            return redirect(url_for("manage_leave"))
        status=request.args.get("status","");employee=request.args.get("employee","");month=request.args.get("month","")
        sql="SELECT l.*,u.full_name FROM leave_requests l JOIN users u ON u.id=l.employee_id WHERE 1=1";args=[]
        if status:sql+=" AND l.status=?";args.append(status)
        if employee.isdigit():sql+=" AND l.employee_id=?";args.append(int(employee))
        if month:sql+=" AND substr(l.start_date,1,7)=?";args.append(month)
        selected=request.args.get("calendar",date.today().strftime("%Y-%m"))
        try: year,month_number=map(int,selected.split("-"));first=date(year,month_number,1)
        except ValueError: first=date.today().replace(day=1);selected=first.strftime("%Y-%m")
        last=date(first.year,first.month,calendar_module.monthrange(first.year,first.month)[1])
        timeoff=conn.execute("SELECT u.full_name,l.start_date,l.end_date FROM leave_requests l JOIN users u ON u.id=l.employee_id WHERE l.status='approved' AND l.start_date<=? AND l.end_date>=?",(last.isoformat(),first.isoformat())).fetchall()
        day_map={d:[] for d in range(1,last.day+1)}
        for item in timeoff:
            start_day=max(first,date.fromisoformat(item["start_date"])).day;end_day=min(last,date.fromisoformat(item["end_date"])).day
            for day_number in range(start_day,end_day+1):day_map[day_number].append(item["full_name"])
        weeks=calendar_module.monthcalendar(first.year,first.month)
        return render_template("manager/leave.html",requests=conn.execute(sql+" ORDER BY l.id DESC",args).fetchall(),employees=conn.execute("SELECT id,full_name FROM users WHERE role='employee'").fetchall(),selected=selected,weeks=weeks,day_map=day_map)

    @manager_bp.route("/manager/users",methods=["GET","POST"])
    @role_required("manager")
    def users():
        conn=db()
        if request.method=="POST":
            action=request.form.get("action")
            try:
                if action=="create":
                    role=request.form.get("role");password=request.form.get("password","")
                    if role not in ("employee","manager") or len(password)<8:raise ValueError
                    username=request.form.get("username","").strip()
                    if len(username)<3: raise ValueError
                    cur=conn.execute("INSERT INTO users(username,email,password_hash,role,full_name) VALUES(?,?,?,?,?)",(username,request.form.get("email","").strip().lower(),generate_password_hash(password),role,request.form.get("full_name","").strip()))
                    log("create","user",cur.lastrowid,None,{"role":role,"email":request.form.get("email","").strip().lower()})
                elif action=="update":
                    uid=int(request.form["id"]);role=request.form.get("role")
                    previous=conn.execute("SELECT role,is_active,annual_leave FROM users WHERE id=?",(uid,)).fetchone()
                    if role not in ("customer","employee","manager"):raise ValueError
                    if uid==g.user["id"] and role!="manager":flash("Không thể hạ vai trò của tài khoản đang đăng nhập.","error");return redirect(url_for("users"))
                    annual=max(0,int(request.form.get("annual_leave",12)))
                    spent=conn.execute("SELECT used FROM leave_balances WHERE user_id=? AND year=?",(uid,date.today().year)).fetchone()
                    if spent and annual < spent["used"]: raise ValueError
                    conn.execute("UPDATE users SET role=?,is_active=?,annual_leave=? WHERE id=?",(role,int(request.form.get("is_active",0)),annual,uid))
                    conn.execute("UPDATE leave_balances SET entitled=? WHERE user_id=? AND year=?",(annual,uid,date.today().year))
                    if request.form.get("new_password"):
                        if len(request.form["new_password"]) < 8: raise ValueError
                        conn.execute("UPDATE users SET password_hash=? WHERE id=?",(generate_password_hash(request.form["new_password"]),uid))
                        conn.execute("UPDATE users SET failed_login_attempts=0,locked_until='' WHERE id=?",(uid,))
                        conn.execute("UPDATE password_reset_requests SET status='completed' WHERE user_id=? AND status='pending'",(uid,))
                    log("update","user",uid,dict(previous) if previous else None,{"role":role,"is_active":int(request.form.get("is_active",0)),"annual_leave":annual,"password_reset":bool(request.form.get("new_password"))})
                conn.commit();flash("Đã cập nhật tài khoản.","success")
            except (ValueError,sqlite3.IntegrityError):conn.rollback();flash("Không thể lưu tài khoản. Kiểm tra thông tin và mật khẩu.","error")
            return redirect(url_for("users"))
        return render_template("manager/users.html",users=conn.execute("SELECT * FROM users ORDER BY role,full_name").fetchall(),reset_requests=conn.execute("SELECT r.id,r.created_at,u.username,u.email FROM password_reset_requests r JOIN users u ON u.id=r.user_id WHERE r.status='pending' ORDER BY r.id").fetchall())

    @manager_bp.get("/manager/logs")
    @role_required("manager")
    def logs():return render_template("manager/logs.html",logs=db().execute("SELECT l.*,u.full_name FROM activity_logs l LEFT JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 300").fetchall())

    @manager_bp.post("/manager/requests/<int:rid>")
    @role_required("manager")
    def decide_request(rid):
        status=request.form.get("status")
        conn=db();conn.execute("BEGIN IMMEDIATE");req=conn.execute("SELECT r.*,o.status order_status FROM requests r JOIN orders o ON o.id=r.order_id WHERE r.id=? AND r.status='pending'",(rid,)).fetchone()
        if req and status in ("approved","rejected"):
            conn.execute("UPDATE requests SET status=?,manager_note=? WHERE id=?",(status,request.form.get("note","").strip(),rid))
            if status=="approved" and req["kind"]=="cancel" and req["order_status"]=="pending":
                record_order_status(req["order_id"],"cancelled","Quản lý duyệt yêu cầu hủy")
                conn.execute("UPDATE orders SET payment_status='refunded' WHERE id=? AND payment_status='paid'",(req["order_id"],));conn.execute("UPDATE payments SET status='refunded',confirmed_by=? WHERE order_id=? AND status='paid'",(g.user["id"],req["order_id"]))
                for item in conn.execute("SELECT product_id,quantity FROM order_items WHERE order_id=?",(req["order_id"],)):
                    conn.execute("UPDATE products SET stock=stock+? WHERE id=?",(item["quantity"],item["product_id"]))
                    conn.execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,user_id,created_at) VALUES(?,?,?,?,?,?,?,?)",(item["product_id"],"cancel",item["quantity"],"Duyệt hủy đơn","order",req["order_id"],g.user["id"],datetime.now().isoformat(timespec="seconds")))
            elif status=="approved" and req["kind"]=="cancel" and req["order_status"] in ("confirmed","preparing","shipping"):
                record_order_status(req["order_id"],"cancelled","Quản lý duyệt yêu cầu hủy")
                conn.execute("UPDATE orders SET payment_status='refunded' WHERE id=? AND payment_status='paid'",(req["order_id"],));conn.execute("UPDATE payments SET status='refunded',confirmed_by=? WHERE order_id=? AND status='paid'",(g.user["id"],req["order_id"]))
                for item in conn.execute("SELECT product_id,quantity FROM order_items WHERE order_id=?",(req["order_id"],)):
                    conn.execute("UPDATE products SET stock=stock+? WHERE id=?",(item["quantity"],item["product_id"]))
                    conn.execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,user_id,created_at) VALUES(?,?,?,?,?,?,?,?)",(item["product_id"],"cancel",item["quantity"],"Duyệt hủy đơn","order",req["order_id"],g.user["id"],datetime.now().isoformat(timespec="seconds")))
            elif status=="approved" and req["kind"]=="return":
                record_order_status(req["order_id"],"returned","Quản lý duyệt hoàn trả")
                conn.execute("UPDATE orders SET payment_status='refunded' WHERE id=?",(req["order_id"],))
                conn.execute("UPDATE payments SET status='refunded',confirmed_by=? WHERE order_id=?",(g.user["id"],req["order_id"]))
                for item in conn.execute("SELECT product_id,quantity FROM order_items WHERE order_id=?",(req["order_id"],)):
                    conn.execute("UPDATE products SET stock=stock+? WHERE id=?",(item["quantity"],item["product_id"]))
                    conn.execute("INSERT INTO stock_movements(product_id,kind,quantity,reason,reference_type,reference_id,user_id,created_at) VALUES(?,?,?,?,?,?,?,?)",(item["product_id"],"return",item["quantity"],"Duyệt hoàn trả","order",req["order_id"],g.user["id"],datetime.now().isoformat(timespec="seconds")))
            conn.commit()
        else:conn.rollback()
        return redirect(url_for("staff_orders"))

    @manager_bp.get("/manager/export/<kind>.csv")
    @role_required("manager")
    def export(kind):
        conn=db();out=io.StringIO();writer=csv.writer(out)
        if kind=="orders":writer.writerow(["Mã đơn","Khách hàng","Ngày","Trạng thái đơn","Trạng thái thanh toán","Phương thức","Tạm tính","Giảm giá","Phí ship","Tổng tiền"]);rows=conn.execute("SELECT o.id,u.full_name,o.created_at,o.status,o.payment_status,o.payment_method,o.subtotal,o.discount,o.shipping_fee,o.total FROM orders o JOIN users u ON u.id=o.user_id")
        elif kind=="leave":writer.writerow(["Nhân viên","Loại nghỉ","Từ ngày","Đến ngày","Số ngày","Trạng thái"]);rows=conn.execute("SELECT u.full_name,l.kind,l.start_date,l.end_date,l.days,l.status FROM leave_requests l JOIN users u ON u.id=l.employee_id")
        elif kind=="revenue":
            start=request.args.get("start","0001-01-01");end=request.args.get("end",date.today().isoformat());writer.writerow(["Ngày","Doanh thu đã thanh toán"]);rows=conn.execute("SELECT substr(created_at,1,10),SUM(total) FROM orders WHERE status='completed' AND payment_status='paid' AND substr(created_at,1,10) BETWEEN ? AND ? GROUP BY substr(created_at,1,10)",(start,end))
        elif kind=="payments":writer.writerow(["Đơn","Ngày","Phương thức","Trạng thái","Số tiền","Biên lai","Người xác nhận"]);rows=conn.execute("SELECT p.order_id,p.created_at,p.method,p.status,p.amount,CASE WHEN p.receipt='' THEN '' ELSE 'Có tệp' END,u.full_name FROM payments p LEFT JOIN users u ON u.id=p.confirmed_by")
        else:abort(404)
        writer.writerows(rows);resp=make_response('\ufeff'+out.getvalue());resp.headers["Content-Type"]="text/csv; charset=utf-8";resp.headers["Content-Disposition"]=f"attachment; filename={kind}.csv";return resp

    # Các route được nhóm theo blueprint; alias giữ URL endpoint đơn giản cho template.
    for blueprint in (auth_bp, customer_bp, employee_bp, manager_bp):
        app.register_blueprint(blueprint)
    for rule in list(app.url_map.iter_rules()):
        if "." in rule.endpoint and rule.endpoint.split(".", 1)[0] in {"auth", "customer", "employee", "manager"}:
            alias=rule.endpoint.split(".",1)[1]
            if alias not in app.view_functions:
                app.add_url_rule(rule.rule, endpoint=alias, view_func=app.view_functions[rule.endpoint],
                                 methods=rule.methods-{"HEAD","OPTIONS"}, defaults=rule.defaults)

    # Khởi tạo schema/mẫu khi chạy lần đầu.
    with app.app_context():
        init_db()
    return app


app = create_app()
if __name__ == "__main__":
    app.run(debug=os.getenv("FLASK_DEBUG", "0") == "1")
