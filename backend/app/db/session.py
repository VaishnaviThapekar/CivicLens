import os
from sqlalchemy import create_engine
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

def init_db():
    """Initializes schema tables and seeds default user records if table is empty."""
    Base.metadata.create_all(bind=engine)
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
                    karma_points=100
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
