import json
from pathlib import Path
from typing import List, Dict, Optional, Any
from app.models.schemas import Complaint, UserProfile
from app.db.session import SessionLocal, engine, _ensure_payload_columns
from app.db.models import (
    Base,
    ComplaintModel,
    UserModel,
    TokenModel,
    CommentModel,
    AttachmentModel,
    AuditLogModel,
)

DATA_DIR = Path(__file__).parent.parent.parent / "data"
DB_FILE_PATH = DATA_DIR / "store.json"


def _dump_model(obj: Any) -> Dict[str, Any]:
    return obj.model_dump(mode="json") if hasattr(obj, "model_dump") else obj.dict()


def _enum_str(val: Any) -> str:
    return val.value if hasattr(val, "value") else str(val)


class DataStore:
    def __init__(self, persistence_file: Path = DB_FILE_PATH, enable_sql: Optional[bool] = None):
        self.persistence_file = Path(persistence_file)
        self.enable_sql = (self.persistence_file == DB_FILE_PATH) if enable_sql is None else enable_sql
        self.complaints: Dict[str, Complaint] = {}
        self.users: Dict[str, UserProfile] = {}
        self.user_passwords: Dict[str, str] = {}
        self.tokens: Dict[str, Dict[str, Any]] = {}
        self.comments: Dict[str, List[Dict[str, Any]]] = {}
        self.attachments: Dict[str, List[Dict[str, Any]]] = {}
        self.audit_logs: List[Dict[str, Any]] = []
        if self.enable_sql:
            try:
                Base.metadata.create_all(bind=engine)
                _ensure_payload_columns()
            except Exception as err:
                print(f"Warning: SQL schema setup skipped: {err}")
        self._load_from_disk()
        if self.enable_sql:
            self._load_from_sql()

    def _load_from_disk(self):
        """Loads serialized data collections from JSON file into memory on startup."""
        if not self.persistence_file.exists():
            return

        try:
            with open(self.persistence_file, "r", encoding="utf-8") as f:
                data = json.load(f)

                for cid, cdict in data.get("complaints", {}).items():
                    try:
                        self.complaints[cid] = Complaint.model_validate(cdict)
                    except Exception:
                        self.complaints[cid] = Complaint(**cdict)

                for uid, udict in data.get("users", {}).items():
                    try:
                        self.users[uid] = UserProfile.model_validate(udict)
                    except Exception:
                        self.users[uid] = UserProfile(**udict)

                self.user_passwords = data.get("user_passwords", {})
                self.tokens = data.get("tokens", {})
                self.comments = data.get("comments", {})
                self.attachments = data.get("attachments", {})
                self.audit_logs = data.get("audit_logs", [])

        except Exception as err:
            print(f"Warning: Failed to load data store from disk: {err}")

    def _load_from_sql(self):
        """Hydrates active records from SQLAlchemy (PostgreSQL/SQLite) into memory."""
        db = SessionLocal()
        try:
            for row in db.query(ComplaintModel).all():
                if row.payload and row.id not in self.complaints:
                    try:
                        self.complaints[row.id] = Complaint.model_validate(row.payload)
                    except Exception:
                        self.complaints[row.id] = Complaint(**row.payload)

            for row in db.query(UserModel).all():
                if row.payload and row.email not in self.users:
                    try:
                        self.users[row.email] = UserProfile.model_validate(row.payload)
                    except Exception:
                        self.users[row.email] = UserProfile(**row.payload)
                if row.hashed_password and row.email not in self.user_passwords:
                    self.user_passwords[row.email] = row.hashed_password

            for row in db.query(TokenModel).all():
                if row.token not in self.tokens:
                    self.tokens[row.token] = row.payload or {"email": row.email}

            for row in db.query(CommentModel).order_by(CommentModel.id.asc()).all():
                bucket = self.comments.setdefault(row.complaint_id, [])
                if row.payload not in bucket:
                    bucket.append(row.payload)

            for row in db.query(AttachmentModel).order_by(AttachmentModel.id.asc()).all():
                bucket = self.attachments.setdefault(row.complaint_id, [])
                if row.payload not in bucket:
                    bucket.append(row.payload)

            if not self.audit_logs:
                for row in db.query(AuditLogModel).order_by(AuditLogModel.id.asc()).all():
                    self.audit_logs.append(row.details or {
                        "complaint_id": row.complaint_id,
                        "actor": row.actor_email,
                        "action": row.action,
                        "timestamp": row.timestamp.isoformat() if row.timestamp else None,
                    })
        except Exception as err:
            print(f"Warning: Failed to load data store from SQL: {err}")
        finally:
            db.close()

    def _save_to_disk(self):
        """Persists all active data collections to disk synchronously."""
        try:
            self.persistence_file.parent.mkdir(parents=True, exist_ok=True)
            serialized = {
                "complaints": {cid: _dump_model(c) for cid, c in self.complaints.items()},
                "users": {uid: _dump_model(u) for uid, u in self.users.items()},
                "user_passwords": self.user_passwords,
                "tokens": self.tokens,
                "comments": self.comments,
                "attachments": self.attachments,
                "audit_logs": self.audit_logs,
            }
            with open(self.persistence_file, "w", encoding="utf-8") as f:
                json.dump(serialized, f, indent=2, default=str)
        except Exception as err:
            print(f"Warning: Failed to save data store to disk: {err}")

    def _upsert_complaint_sql(self, complaint: Complaint):
        if not self.enable_sql:
            return
        db = SessionLocal()
        try:
            payload = _dump_model(complaint)
            record = ComplaintModel(
                id=complaint.id,
                unique_tracking_number=complaint.tracking_number,
                title=complaint.title,
                description=complaint.description,
                category=_enum_str(complaint.category),
                priority=_enum_str(complaint.priority),
                status=_enum_str(complaint.status),
                latitude=complaint.location.lat,
                longitude=complaint.location.lng,
                location_name=complaint.location.address,
                image_url=complaint.image_url,
                audio_url=None,
                cluster_id=complaint.cluster_id,
                assigned_officer_id=complaint.officer_assigned,
                assigned_team=complaint.team_assigned,
                verification_result=_dump_model(complaint.verification_result) if complaint.verification_result else None,
                citizen_feedback=None,
                created_by_email=complaint.submitted_by_email or complaint.submitted_by or "citizen@civiclens.org",
                payload=payload,
            )
            db.merge(record)
            db.commit()
        except Exception as err:
            db.rollback()
            print(f"Warning: Failed to persist complaint to SQL: {err}")
        finally:
            db.close()

    # Complaint operations
    def get_all_complaints(self) -> List[Complaint]:
        return list(self.complaints.values())

    def get_complaint_by_id(self, complaint_id: str) -> Optional[Complaint]:
        return self.complaints.get(complaint_id)

    def add_complaint(self, complaint: Complaint) -> Complaint:
        self.complaints[complaint.id] = complaint
        self._upsert_complaint_sql(complaint)
        self._save_to_disk()
        return complaint

    def update_complaint(self, complaint: Complaint) -> Complaint:
        self.complaints[complaint.id] = complaint
        self._upsert_complaint_sql(complaint)
        self._save_to_disk()
        return complaint

    def delete_complaint(self, complaint_id: str) -> bool:
        if complaint_id in self.complaints:
            del self.complaints[complaint_id]
            if self.enable_sql:
                db = SessionLocal()
                try:
                    db.query(ComplaintModel).filter(ComplaintModel.id == complaint_id).delete()
                    db.commit()
                except Exception as err:
                    db.rollback()
                    print(f"Warning: Failed to delete complaint from SQL: {err}")
                finally:
                    db.close()
            self._save_to_disk()
            return True
        return False

    # User operations
    def add_user(self, user: UserProfile, hashed_password: str = "") -> UserProfile:
        self.users[user.email] = user
        if hashed_password:
            self.user_passwords[user.email] = hashed_password
        if self.enable_sql:
            db = SessionLocal()
            try:
                record = UserModel(
                    id=user.id,
                    full_name=user.name,
                    email=user.email,
                    role=_enum_str(user.role),
                    hashed_password=hashed_password or self.user_passwords.get(user.email),
                    karma_points=100,
                    payload=_dump_model(user),
                )
                db.merge(record)
                db.commit()
            except Exception as err:
                db.rollback()
                print(f"Warning: Failed to persist user to SQL: {err}")
            finally:
                db.close()
        self._save_to_disk()
        return user

    def get_user_by_email(self, email: str) -> Optional[UserProfile]:
        return self.users.get(email)

    def get_user_password(self, email: str) -> Optional[str]:
        return self.user_passwords.get(email)

    # Token operations
    def save_token(self, token: str, user_info: dict):
        self.tokens[token] = user_info
        if self.enable_sql:
            db = SessionLocal()
            try:
                db.merge(TokenModel(
                    token=token,
                    email=user_info.get("email", ""),
                    payload=user_info,
                ))
                db.commit()
            except Exception as err:
                db.rollback()
                print(f"Warning: Failed to persist token to SQL: {err}")
            finally:
                db.close()
        self._save_to_disk()

    def get_token(self, token: str) -> Optional[dict]:
        return self.tokens.get(token)

    # Comment & Attachment operations
    def add_comment(self, complaint_id: str, comment_entry: dict):
        if complaint_id not in self.comments:
            self.comments[complaint_id] = []
        self.comments[complaint_id].append(comment_entry)
        if self.enable_sql:
            db = SessionLocal()
            try:
                db.add(CommentModel(complaint_id=complaint_id, payload=comment_entry))
                db.commit()
            except Exception as err:
                db.rollback()
                print(f"Warning: Failed to persist comment to SQL: {err}")
            finally:
                db.close()
        self._save_to_disk()

    def get_comments(self, complaint_id: str) -> List[dict]:
        return self.comments.get(complaint_id, [])

    def add_attachment(self, complaint_id: str, attachment_entry: dict):
        if complaint_id not in self.attachments:
            self.attachments[complaint_id] = []
        self.attachments[complaint_id].append(attachment_entry)
        if self.enable_sql:
            db = SessionLocal()
            try:
                db.add(AttachmentModel(complaint_id=complaint_id, payload=attachment_entry))
                db.commit()
            except Exception as err:
                db.rollback()
                print(f"Warning: Failed to persist attachment to SQL: {err}")
            finally:
                db.close()
        self._save_to_disk()

    def get_attachments(self, complaint_id: str) -> List[dict]:
        return self.attachments.get(complaint_id, [])

    # Immutable Audit Log Operations (Bug 33 Fix)
    def add_audit_log(self, entry: dict):
        self.audit_logs.append(entry)
        if self.enable_sql:
            db = SessionLocal()
            try:
                db.add(AuditLogModel(
                    complaint_id=entry.get("complaint_id", "SYSTEM"),
                    actor_email=entry.get("actor", entry.get("actor_email", "system")),
                    action=entry.get("action", "EVENT"),
                    details=entry,
                ))
                db.commit()
            except Exception as err:
                db.rollback()
                print(f"Warning: Failed to persist audit log to SQL: {err}")
            finally:
                db.close()
        self._save_to_disk()

    def get_audit_logs(self, complaint_id: Optional[str] = None) -> List[dict]:
        if complaint_id:
            return [e for e in self.audit_logs if e.get("complaint_id") == complaint_id]
        return self.audit_logs

    def clear(self):
        self.complaints.clear()
        self.users.clear()
        self.user_passwords.clear()
        self.tokens.clear()
        self.comments.clear()
        self.attachments.clear()
        self.audit_logs.clear()
        if self.enable_sql:
            db = SessionLocal()
            try:
                db.query(ComplaintModel).delete()
                db.query(UserModel).delete()
                db.query(TokenModel).delete()
                db.query(CommentModel).delete()
                db.query(AttachmentModel).delete()
                db.query(AuditLogModel).delete()
                db.commit()
            except Exception as err:
                db.rollback()
                print(f"Warning: Failed to clear SQL records: {err}")
            finally:
                db.close()
        self._save_to_disk()


db_store = DataStore()
