import os
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker
from app.db.models import Base, UserModel

# Supports PostgreSQL, MySQL, SQLite via DATABASE_URL environment variable
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./civiclens.db")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def _ensure_payload_columns():
    """Adds payload JSON columns to existing tables when upgrading pre-existing databases."""
    try:
        inspector = inspect(engine)
        for table_name in ("users", "complaints"):
            if inspector.has_table(table_name):
                cols = {c["name"] for c in inspector.get_columns(table_name)}
                if "payload" not in cols:
                    col_type = "JSONB" if DATABASE_URL.startswith("postgresql") else "JSON"
                    with engine.begin() as conn:
                        conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN payload {col_type}"))
    except Exception as err:
        print(f"Schema migration notice: {err}")

def init_db():
    """Initializes schema tables and seeds default user records if table is empty."""
    Base.metadata.create_all(bind=engine)
    _ensure_payload_columns()
    db = SessionLocal()
    try:
        if db.query(UserModel).count() == 0:
            from app.routes.auth import USERS_DB
            for email, udata in USERS_DB.items():
                user_record = UserModel(
                    id=udata.get("user_id"),
                    full_name=udata.get("full_name"),
                    email=email,
                    role=udata.get("role", "Citizen"),
                    hashed_password=udata.get("password_hash"),
                    karma_points=100,
                    payload={
                        "id": udata.get("user_id"),
                        "name": udata.get("full_name"),
                        "email": email,
                        "phone": udata.get("phone"),
                        "role": udata.get("role", "Citizen"),
                    },
                )
                db.add(user_record)
            db.commit()
    except Exception as err:
        db.rollback()
        print(f"Database seeder notice: {err}")
    finally:
        db.close()

def get_db():
    """FastAPI Dependency for database session management."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
